import { useCallback, useEffect, useState } from 'react'

// Progress is per course slug, stored in this browser.
const keyFor = (courseSlug) => `qbench.completedModules.v3.${courseSlug || 'default'}`
const EVENT = 'qbench-progress'

function toId(value) {
  const n = Number(value)
  return Number.isInteger(n) ? n : null
}

function read(courseSlug) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(keyFor(courseSlug)) || '[]')
    return new Set(
      (Array.isArray(stored) ? stored : []).map(toId).filter((id) => id != null)
    )
  } catch {
    return new Set()
  }
}

function write(courseSlug, ids) {
  try {
    window.localStorage.setItem(keyFor(courseSlug), JSON.stringify([...ids]))
  } catch {
    // Keep tracking in memory when storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { courseSlug } }))
}

/** Returns [Set of completed module ids, setCompleted(id, done), reset()]. */
export function useCompleted(courseSlug) {
  const [done, setDone] = useState(() => read(courseSlug))
  useEffect(() => {
    setDone(read(courseSlug))
    const refresh = (event) => {
      if (event?.detail?.courseSlug && event.detail.courseSlug !== courseSlug) return
      if (event?.key && event.key !== keyFor(courseSlug)) return
      setDone(read(courseSlug))
    }
    window.addEventListener(EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [courseSlug])
  const setCompleted = useCallback((id, value) => {
    const moduleId = toId(id)
    if (moduleId == null) return
    setDone((current) => {
      const next = new Set(current)
      if (value) next.add(moduleId)
      else next.delete(moduleId)
      write(courseSlug, next)
      return next
    })
  }, [courseSlug])
  const reset = useCallback(() => {
    window.localStorage.removeItem(keyFor(courseSlug))
    setDone(new Set())
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { courseSlug } }))
  }, [courseSlug])
  return [done, setCompleted, reset]
}

export function flatten(nodes) {
  return nodes.flatMap((node) => [node, ...flatten(node.children ?? [])])
}

/** Whole-number percent of the listed modules that are completed. */
export function percentDone(nodes, done) {
  const all = flatten(nodes)
  if (all.length === 0) return 0
  const finished = all.filter((node) => done.has(toId(node.id))).length
  return Math.round((finished / all.length) * 100)
}

export function isModuleDone(done, id) {
  const moduleId = toId(id)
  return moduleId != null && done.has(moduleId)
}

export function lessonMapFromProgress(lessons) {
  const map = new Map()
  for (const row of lessons ?? []) {
    const id = toId(row.moduleId)
    if (id != null) map.set(id, row)
  }
  return map
}

export function findModuleById(nodes, moduleId) {
  for (const node of flatten(nodes)) {
    if (Number(node.id) === Number(moduleId)) return node
  }
  return null
}

export function rootAncestor(nodes, moduleId) {
  const target = Number(moduleId)
  function walk(list, root) {
    for (const node of list) {
      const here = root ?? node
      if (Number(node.id) === target) return here
      const nested = walk(node.children ?? [], here)
      if (nested) return nested
    }
    return null
  }
  return walk(nodes, null)
}

export function lastLeafUnder(node) {
  let cursor = node
  while (cursor?.children?.length) {
    cursor = cursor.children[cursor.children.length - 1]
  }
  return cursor
}

const LOCK_REASON_TEXT = {
  MODULE_LOCKED_PREVIOUS_QUIZ: 'Pass the previous module quiz to unlock',
  QUIZ_LOCKED_LESSONS: 'Complete lessons in this module first',
  FINAL_LOCKED_QUIZZES: 'Pass all module quizzes first',
}

export function humanLockReason(code) {
  if (!code) return null
  return LOCK_REASON_TEXT[code] ?? 'This section is locked'
}
