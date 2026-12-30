import { NextRequest, NextResponse } from 'next/server'
import { isSignedIn } from '@/lib/session'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const signedIn = isSignedIn(request)
  return NextResponse.json({ signedIn }, { status: signedIn ? 200 : 401 })
}
