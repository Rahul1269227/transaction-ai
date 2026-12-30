import { NextRequest, NextResponse } from 'next/server'
import {
  SESSION_COOKIE,
  SESSION_SECONDS,
  cookieOptions,
  createSession,
  isConfigured,
  isSameOrigin,
  passwordMatches,
  recordFailure,
  tooManyFailures,
} from '@/lib/session'

export const runtime = 'nodejs'

const refuse = (status: number, message: string) => NextResponse.json({ message }, { status })

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return refuse(403, 'Request refused')
  if (!isConfigured()) {
    return refuse(503, 'Sign-in is not set up. Set DASHBOARD_PASSWORD and SESSION_SECRET.')
  }

  const body = await request.json().catch(() => null)
  const password = typeof body?.password === 'string' ? body.password : ''

  // No await from here on, so parallel guesses can't slip past the limit
  if (tooManyFailures()) return refuse(429, 'Too many wrong passwords. Try again in 15 minutes.')
  if (!passwordMatches(password)) {
    recordFailure()
    return refuse(401, 'Wrong password')
  }

  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE, createSession()!, {
    ...cookieOptions(request),
    maxAge: SESSION_SECONDS,
  })
  return response
}
