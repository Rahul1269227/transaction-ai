import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, cookieOptions } from '@/lib/session'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions(request), maxAge: 0 })
  return response
}
