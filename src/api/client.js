/**
 * Thin fetch wrapper for the Spring Boot API.
 * The access token stays in memory. The refresh token is an httpOnly cookie the browser stores.
 */
const BASE = import.meta.env.VITE_API_URL ?? '/api'

let accessToken = null
export const setAccessToken = (token) => {
  accessToken = token
}
export const getAccessToken = () => accessToken

export class ApiError extends Error {
  constructor(status, message, reason, requestId, details) {
    super(message)
    this.status = status
    this.reason = reason
    this.requestId = requestId
    this.details = details
  }
}

export function readCsrf() {
  const match = document.cookie.match(/(?:^|;\s*)qb_csrf=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

function clearCsrfCookie() {
  document.cookie = 'qb_csrf=; Path=/; Max-Age=0; SameSite=Strict'
}

export async function refreshAccessToken() {
  // No CSRF cookie means no prior session — skip so the console stays clean when logged out.
  if (!readCsrf()) {
    setAccessToken(null)
    return null
  }
  const response = await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': readCsrf() },
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    setAccessToken(null)
    clearCsrfCookie()
    if (body.reason === 'SESSION_REPLACED') {
      return { replaced: true }
    }
    return null
  }
  const data = await response.json()
  setAccessToken(data.accessToken)
  return data
}

function redirectSessionReplaced() {
  setAccessToken(null)
  clearCsrfCookie()
  if (!window.location.pathname.startsWith('/login')) {
    window.location.assign('/login?replaced=1')
  }
}

export async function logoutRequest() {
  const response = await fetch(`${BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': readCsrf() },
  })
  setAccessToken(null)
  clearCsrfCookie()
  if (!response.ok && response.status !== 204) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(response.status, body.message ?? 'Sign out failed', body.reason, body.requestId)
  }
}

/**
 * @param {string} path
 * @param {RequestInit} [init]
 * @param {{ retried?: boolean, redirectOnAuthFailure?: boolean }} [options]
 */
export async function api(path, init = {}, options = {}) {
  const { retried = false, redirectOnAuthFailure = true } = options
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const sendsCookie = path.startsWith('/auth/refresh') || path.startsWith('/auth/logout')
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers,
    credentials: sendsCookie ? 'include' : 'same-origin',
  })

  if (response.status === 401 && !retried && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const body = await response.clone().json().catch(() => ({}))
    if (body.reason === 'SESSION_REPLACED') {
      redirectSessionReplaced()
      throw new ApiError(401, body.message ?? 'Signed out because you logged in on another device', 'SESSION_REPLACED', body.requestId)
    }
    const refreshed = await refreshAccessToken()
    if (refreshed?.replaced) {
      redirectSessionReplaced()
      throw new ApiError(401, 'Signed out because you logged in on another device', 'SESSION_REPLACED')
    }
    if (refreshed?.accessToken) return api(path, init, { retried: true, redirectOnAuthFailure })
    setAccessToken(null)
    if (redirectOnAuthFailure && !window.location.pathname.startsWith('/login')) {
      window.location.assign('/login')
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    if (body.reason === 'SESSION_REPLACED') {
      redirectSessionReplaced()
    }
    if (body.reason === 'PASSWORD_CHANGE_REQUIRED' && !window.location.pathname.startsWith('/login')) {
      window.location.assign('/login')
    }
    throw new ApiError(response.status, body.message ?? 'The request failed', body.reason, body.requestId, body)
  }
  return response.status === 204 ? undefined : response.json()
}
