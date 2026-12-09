import { NextRequest, NextResponse } from 'next/server'
import { sendTechnicianApplicationEmail } from '@/lib/email'
import { getEmailErrorResponse } from '@/lib/email-http'
import {
  isAllowedRequestOrigin,
  noStoreHeaders,
} from '@/lib/security'
import { technicianApplicationRequestSchema } from '@/lib/technician-application-schema'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const headers = noStoreHeaders()
  const requestOrigin = request.headers.get('origin')

  if (!isAllowedRequestOrigin(requestOrigin, request.nextUrl.origin)) {
    return NextResponse.json({ message: 'Forbidden origin' }, { status: 403, headers })
  }

  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    return NextResponse.json({ message: 'Invalid content type' }, { status: 415, headers })
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid application data' }, { status: 400, headers })
  }

  const parsed = technicianApplicationRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Please provide a complete, valid technician application.' },
      { status: 400, headers },
    )
  }

  try {
    const { submissionId, ...details } = parsed.data
    await sendTechnicianApplicationEmail(details, submissionId)
    return NextResponse.json(
      { message: 'Your application email was delivered to Applicare.' },
      { headers },
    )
  } catch (error) {
    const failure = getEmailErrorResponse(error)
    return NextResponse.json(failure.body, { status: failure.status, headers })
  }
}
