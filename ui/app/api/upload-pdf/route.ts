import { NextRequest, NextResponse } from 'next/server'
import { callBackend } from '@/lib/backend'
import { isSignedIn } from '@/lib/session'

export async function POST(request: NextRequest) {
  // Checked here as well as in middleware.ts
  if (!isSignedIn(request)) return NextResponse.json({ detail: 'Please sign in' }, { status: 401 })

  const file = (await request.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ detail: 'No file provided' }, { status: 400 })
  }

  const body = new FormData()
  body.append('file', file, file.name)
  return callBackend('/upload-pdf', { method: 'POST', body })
}

// Configure route for file uploads
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes
