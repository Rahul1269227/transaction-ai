// Calls the Python API with the private key. Server only.
import { NextResponse } from 'next/server'

const BASE_URL = process.env.TXN_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'
const TIMEOUT_MS = 5 * 60 * 1000 // Long batches and PDFs

const problem = (status: number, message: string) =>
  NextResponse.json({ message, detail: message }, { status })

export async function callBackend(
  path: string,
  init: { method: string; body?: BodyInit; contentType?: string }
): Promise<NextResponse> {
  const key = process.env.TXN_API_KEY
  if (!key) return problem(503, 'The dashboard has no API key. Set TXN_API_KEY.')

  const headers: Record<string, string> = { 'X-API-Key': key }
  if (init.contentType) headers['Content-Type'] = init.contentType

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: init.method,
      headers,
      body: init.body,
      cache: 'no-store',
      redirect: 'error', // Never pass the key on to another address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // A refused key is a setup problem, not a reason to sign the user out
    if (response.status === 401 || response.status === 403) {
      return problem(502, 'The API refused the dashboard key. Check that TXN_API_KEY matches.')
    }
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'Content-Type': response.headers.get('content-type') ?? 'application/json' },
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      return problem(504, 'Request timed out after 5 minutes. Please try a smaller batch.')
    }
    console.error(`API request to ${path} failed:`, error)
    return problem(502, 'The API could not be reached.')
  }
}
