import { NextRequest, NextResponse } from 'next/server'
import { callBackend } from '@/lib/backend'
import { isSignedIn } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes

// The only API actions the dashboard may use. Training is deliberately absent.
const ACTIONS = new Map([
  ['health', 'GET'],
  ['stats', 'GET'],
  ['categorize', 'POST'],
  ['batch-categorize', 'POST'],
  ['feedback', 'POST'],
])

async function handle(request: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  // Checked here as well as in middleware.ts
  if (!isSignedIn(request)) return NextResponse.json({ message: 'Please sign in' }, { status: 401 })

  const { action } = await params
  if (ACTIONS.get(action) !== request.method) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 })
  }
  return callBackend(`/${action}`, {
    method: request.method,
    ...(request.method === 'POST' && {
      body: await request.text(),
      contentType: 'application/json',
    }),
  })
}

export { handle as GET, handle as POST }
