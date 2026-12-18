import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getAccessToken } from '../../api/client'

const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

/**
 * Student SSE: ACCESS_CHANGED / SESSION_REVOKED with reconnect backoff.
 * @param {{
 *   onAccessChanged?: (courseId: number|string) => void,
 *   onSessionRevoked?: () => void,
 *   onProgressUpdated?: (courseId: number|string, progress?: object) => void,
 *   onModuleUnlocked?: (courseId: number|string, moduleId: number|string) => void,
 *   enabled?: boolean,
 * }} options
 */
export function useStudentEvents({
  onAccessChanged,
  onSessionRevoked,
  onProgressUpdated,
  onModuleUnlocked,
  enabled = true,
} = {}) {
  const client = useQueryClient()
  const handlers = useRef({ onAccessChanged, onSessionRevoked, onProgressUpdated, onModuleUnlocked })
  handlers.current = { onAccessChanged, onSessionRevoked, onProgressUpdated, onModuleUnlocked }

  useEffect(() => {
    if (!enabled) return undefined
    const token = getAccessToken()
    if (!token) return undefined

    let closed = false
    let buffer = ''
    let attempt = 0
    let timer
    const controller = { current: null }

    const connect = async () => {
      if (closed) return
      controller.current = new AbortController()
      try {
        const response = await fetch(`${API_BASE}/student/events`, {
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${getAccessToken() || token}`,
          },
          signal: controller.current.signal,
        })
        if (!response.ok || !response.body) {
          throw new Error('sse failed')
        }
        attempt = 0
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        while (!closed) {
          const { done, value } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const chunks = buffer.split('\n\n')
          buffer = chunks.pop() ?? ''
          for (const chunk of chunks) {
            if (!chunk.includes('event:student') && !chunk.includes('event: student')) continue
            const dataLine = chunk.split('\n').find((line) => line.startsWith('data:'))
            if (!dataLine) continue
            try {
              const payload = JSON.parse(dataLine.slice(5).trim())
              if (payload.type === 'ACCESS_CHANGED') {
                client.invalidateQueries({ queryKey: ['my-courses'] })
                client.invalidateQueries({ queryKey: ['course-tree'] })
                client.invalidateQueries({ queryKey: ['module-path'] })
                handlers.current.onAccessChanged?.(payload.courseId)
              }
              if (payload.type === 'SESSION_REVOKED') {
                handlers.current.onSessionRevoked?.()
              }
              if (payload.type === 'PROGRESS' || payload.type === 'PROGRESS_UPDATED') {
                client.invalidateQueries({ queryKey: ['course-progress'] })
                client.invalidateQueries({ queryKey: ['my-courses'] })
                client.invalidateQueries({ queryKey: ['module-path'] })
                client.invalidateQueries({ queryKey: ['course-tree'] })
                handlers.current.onProgressUpdated?.(payload.courseId, payload.progress)
              }
              if (payload.type === 'MODULE_UNLOCKED') {
                client.invalidateQueries({ queryKey: ['course-progress'] })
                client.invalidateQueries({ queryKey: ['module-path'] })
                client.invalidateQueries({ queryKey: ['course-tree'] })
                client.invalidateQueries({ queryKey: ['student-course-quizzes'] })
                handlers.current.onModuleUnlocked?.(payload.courseId, payload.moduleId)
              }
            } catch {
              // ignore malformed
            }
          }
        }
      } catch {
        // reconnect below
      }
      if (closed) return
      const delay = Math.min(30_000, 1000 * 2 ** attempt)
      attempt += 1
      timer = setTimeout(connect, delay)
    }

    connect()
    return () => {
      closed = true
      clearTimeout(timer)
      controller.current?.abort()
    }
  }, [client, enabled])
}
