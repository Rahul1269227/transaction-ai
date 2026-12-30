import { NextRequest, NextResponse } from 'next/server'
import { isSameOrigin, isSignedIn } from '@/lib/session'

const PUBLIC_PATHS = new Set(['/login', '/api/auth/login'])

// Everything needs a sign-in unless it is listed above
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isApi = pathname.startsWith('/api/')

  if (isApi && request.method !== 'GET' && !isSameOrigin(request)) {
    return NextResponse.json({ message: 'Request refused', detail: 'Request refused' }, { status: 403 })
  }
  if (PUBLIC_PATHS.has(pathname) || isSignedIn(request)) return NextResponse.next()
  if (isApi) {
    return NextResponse.json({ message: 'Please sign in', detail: 'Please sign in' }, { status: 401 })
  }
  // nextUrl always says localhost, so use the address the visitor opened
  const first = (name: string) => request.headers.get(name)?.split(',')[0].trim()
  const protocol = first('x-forwarded-proto') ?? 'http'
  const host = first('x-forwarded-host') ?? first('host')
  return NextResponse.redirect(new URL('/login', `${protocol}://${host}`))
}

export const config = {
  runtime: 'nodejs',
  matcher: ['/((?!_next/static/|_next/image|favicon.ico).*)'],
}
