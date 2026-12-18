import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { useToast } from '../components/Toast'

function mergeRanges(left, right) {
  const pairs = []
  const collect = (list) => {
    for (const pair of list ?? []) {
      if (!pair || pair.length < 2) continue
      const start = Math.max(0, Math.floor(Number(pair[0])))
      const end = Math.max(start, Math.floor(Number(pair[1])))
      if (end > start) pairs.push([start, end])
    }
  }
  collect(left)
  collect(right)
  if (!pairs.length) return []
  pairs.sort((a, b) => a[0] - b[0])
  const out = []
  let current = pairs[0]
  for (let i = 1; i < pairs.length; i += 1) {
    const next = pairs[i]
    if (next[0] <= current[1]) current[1] = Math.max(current[1], next[1])
    else {
      out.push(current)
      current = next
    }
  }
  out.push(current)
  return out
}

function rangeFromProgress(seconds, duration) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  const d = Math.floor(Number(duration) || 0)
  const end = d > 0 ? Math.min(d, s + 1) : s + 1
  if (end <= s) return []
  return [[s, end]]
}

/**
 * @param {{ moduleId: number|string, courseId?: number|string, enabled?: boolean, onScrolledToEnd?: () => void }} options
 */
export function useLessonProgress({ moduleId, courseId, enabled = true, onScrolledToEnd } = {}) {
  const client = useQueryClient()
  const toast = useToast()
  const rangesRef = useRef([])
  const durationRef = useRef(0)
  const lastVideoAtRef = useRef(0)
  const readingDeltaRef = useRef(0)
  const scrolledEndRef = useRef(false)
  const lastActivityRef = useRef(0)
  const completeRef = useRef(false)
  const flushRef = useRef(async () => {})

  const noteActivity = useCallback(() => {
    lastActivityRef.current = typeof performance !== 'undefined' ? performance.now() : 0
  }, [])

  const applyResponse = useCallback(
    (data) => {
      if (!data) return
      if (data.lesson?.complete) completeRef.current = true
      if (courseId != null) {
        client.setQueryData(['course-progress', courseId], (prev) => {
          if (!prev) return prev
          const lessons = (prev.lessons ?? []).map((row) =>
            Number(row.moduleId) === Number(moduleId) ? { ...row, ...data.lesson } : row
          )
          return { ...prev, course: { ...prev.course, ...data.course }, lessons }
        })
      }
      client.invalidateQueries({ queryKey: ['course-progress'] })
      client.invalidateQueries({ queryKey: ['my-courses'] })
    },
    [client, moduleId, courseId]
  )

  flushRef.current = async (opts = {}) => {
    if (!enabled || moduleId == null) return
    const body = {}
    const duration = durationRef.current > 0 ? Math.round(durationRef.current) : undefined
    if (opts.flushVideo && rangesRef.current.length) {
      body.video = { ranges: rangesRef.current, duration }
      rangesRef.current = []
    }
    const readingDelta = readingDeltaRef.current
    if (readingDelta > 0 || scrolledEndRef.current) {
      body.reading = {
        activeDelta: Math.max(0, Math.round(readingDelta)),
        scrolledToEnd: scrolledEndRef.current,
      }
      readingDeltaRef.current = 0
    }
    if (!body.video && !body.reading) return
    try {
      const data = await api(
        `/student/progress/${moduleId}/events`,
        { method: 'POST', body: JSON.stringify(body) },
        { redirectOnAuthFailure: false }
      )
      const wasComplete = completeRef.current
      applyResponse(data)
      if (!wasComplete && data?.lesson?.complete) {
        completeRef.current = true
        toast('Lesson complete')
      }
    } catch {
      // keep deltas for a later flush
      if (body.reading?.activeDelta) readingDeltaRef.current += body.reading.activeDelta
    }
  }

  const onVideoReady = useCallback(({ duration }) => {
    if (Number.isFinite(duration) && duration > 0) durationRef.current = duration
  }, [])

  const onVideoProgress = useCallback(({ seconds, duration }) => {
    noteActivity()
    if (Number.isFinite(duration) && duration > 0) durationRef.current = duration
    const now = typeof performance !== 'undefined' ? performance.now() : 0
    const pair = rangeFromProgress(seconds, durationRef.current)
    if (pair.length) rangesRef.current = mergeRanges(rangesRef.current, pair)
    if (now - lastVideoAtRef.current >= 15_000) {
      lastVideoAtRef.current = now
      flushRef.current({ flushVideo: true })
    }
  }, [noteActivity])

  const flushVideo = useCallback(() => {
    flushRef.current({ flushVideo: true })
  }, [])

  const markScrolledToEnd = useCallback(() => {
    if (scrolledEndRef.current) return
    scrolledEndRef.current = true
    onScrolledToEnd?.()
    flushRef.current()
  }, [onScrolledToEnd])

  useEffect(() => {
    rangesRef.current = []
    durationRef.current = 0
    readingDeltaRef.current = 0
    scrolledEndRef.current = false
    completeRef.current = false
    lastVideoAtRef.current = 0
    lastActivityRef.current = 0
  }, [moduleId])

  useEffect(() => {
    if (!enabled || moduleId == null) return undefined
    api(`/student/progress/${moduleId}/events`, { method: 'POST', body: '{}' }, { redirectOnAuthFailure: false })
      .then((data) => applyResponse(data))
      .catch(() => {})
    noteActivity()
    const onPointer = () => noteActivity()
    const events = ['scroll', 'keydown', 'mousemove', 'touchstart', 'click']
    events.forEach((name) => window.addEventListener(name, onPointer, { passive: true }))
    const heartbeat = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      const idleMs =
        typeof performance !== 'undefined' ? performance.now() - lastActivityRef.current : 0
      if (idleMs > 60_000) return
      readingDeltaRef.current += 15
      flushRef.current()
    }, 15_000)
    const onHide = () => {
      flushRef.current({ flushVideo: true })
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      clearInterval(heartbeat)
      document.removeEventListener('visibilitychange', onHide)
      events.forEach((name) => window.removeEventListener(name, onPointer))
      flushRef.current({ flushVideo: true })
    }
  }, [enabled, moduleId, noteActivity])

  return {
    noteActivity,
    onVideoReady,
    onVideoProgress,
    onVideoEnded: flushVideo,
    onVideoPause: flushVideo,
    markScrolledToEnd,
  }
}