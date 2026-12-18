import { useEffect, useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const scrollKey = (location) => `qbench:scroll:${location.pathname}${location.search}`

/**
 * PUSH/REPLACE → top (unless hash). POP → restore prior scroll.
 * Focus moves to the main heading for screen readers.
 */
export function ScrollAndFocus() {
  const location = useLocation()
  const navigationType = useNavigationType()

  useLayoutEffect(() => {
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1))
      const target = id ? document.getElementById(id) : null
      if (target) {
        target.scrollIntoView()
        return
      }
    }
    if (navigationType === 'POP') {
      const raw = sessionStorage.getItem(scrollKey(location))
      const y = raw == null ? 0 : Number(raw)
      window.scrollTo(0, Number.isFinite(y) ? y : 0)
      return
    }
    window.scrollTo(0, 0)
  }, [location.pathname, location.search, location.hash, navigationType])

  useEffect(() => {
    const onScroll = () => {
      sessionStorage.setItem(scrollKey(location), String(window.scrollY))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (navigationType === 'POP') return
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1))
      const target = id ? document.getElementById(id) : null
      if (target) {
        target.focus({ preventScroll: true })
        return
      }
    }
    const heading =
      document.querySelector('#main h1') ||
      document.querySelector('main h1') ||
      document.getElementById('main')
    if (heading) {
      if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
      heading.focus({ preventScroll: true })
    }
  }, [location.pathname, location.search, location.hash, navigationType])

  return null
}
