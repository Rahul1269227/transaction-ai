// Dashboard sign-in: one shared password and a signed session cookie.
// Server only. Never import this from a client component.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { NextRequest } from 'next/server'

export const SESSION_COOKIE = 'txn_session'
export const SESSION_SECONDS = 12 * 60 * 60

const MIN_PASSWORD_LENGTH = 12
const MIN_SECRET_LENGTH = 32

function config() {
  const password = process.env.DASHBOARD_PASSWORD ?? ''
  const secret = process.env.SESSION_SECRET ?? ''
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH) return null
  return { password, secret }
}

export const isConfigured = () => config() !== null

const digest = (value: string) => createHash('sha256').update(value).digest()

// Comparing digests keeps the lengths equal, as timingSafeEqual requires
const safeEqual = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))

function sign(payload: string): string | null {
  const c = config()
  if (!c) return null
  // The password is part of the key, so changing it signs everyone out
  const key = createHmac('sha256', c.secret).update(c.password).digest()
  return createHmac('sha256', key).update(payload).digest('base64url')
}

export function passwordMatches(given: string): boolean {
  const c = config()
  return c !== null && safeEqual(given, c.password)
}

export function createSession(now = Date.now()): string | null {
  const payload = `${now + SESSION_SECONDS * 1000}.${randomBytes(16).toString('base64url')}`
  const signature = sign(payload)
  return signature && `${payload}.${signature}`
}

export function isValidSession(token: string | undefined, now = Date.now()): boolean {
  const parts = token?.split('.') ?? []
  if (parts.length !== 3) return false
  const [expires, nonce, signature] = parts
  const expected = sign(`${expires}.${nonce}`)
  return expected !== null && safeEqual(signature, expected) && Number(expires) > now
}

export const isSignedIn = (request: NextRequest) =>
  isValidSession(request.cookies.get(SESSION_COOKIE)?.value)

// Browsers send Origin on every POST, so another site can't act as a signed-in user
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    const host = new URL(origin).host
    return host === request.headers.get('host') || host === request.headers.get('x-forwarded-host')
  } catch {
    return false
  }
}

export function cookieOptions(request: NextRequest) {
  // Always HTTPS-only, except when opened on this computer
  const hostname = (request.headers.get('host') ?? '').replace(/:\d+$/, '')
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  return { httpOnly: true, sameSite: 'lax' as const, secure: !local, path: '/' }
}

// Wrong guesses are counted for everyone together: a caller can fake its own address.
// Kept in memory, so it resets on restart. People already signed in are not affected.
const MAX_FAILURES = 20
const WINDOW_MS = 15 * 60 * 1000
let failures: number[] = []

export function tooManyFailures(now = Date.now()): boolean {
  failures = failures.filter((time) => now - time < WINDOW_MS)
  return failures.length >= MAX_FAILURES
}

export const recordFailure = (now = Date.now()) => void failures.push(now)
