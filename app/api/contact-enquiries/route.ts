import { NextRequest, NextResponse } from 'next/server'
import { sendContactEnquiryEmails } from '@/lib/email'
import { getEmailErrorResponse } from '@/lib/email-http'
import { contactEnquiryRequestSchema } from '@/lib/contact-enquiry-schema'
import { isAllowedRequestOrigin, noStoreHeaders } from '@/lib/security'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const headers = noStoreHeaders()
  if (!isAllowedRequestOrigin(request.headers.get('origin'), request.nextUrl.origin)) {
    return NextResponse.json({ message: 'Forbidden origin' }, { status: 403, headers })
  }
  if (!(request.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
    return NextResponse.json({ message: 'Invalid content type' }, { status: 415, headers })
  }

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid enquiry details' }, { status: 400, headers })
  }

  const parsed = contactEnquiryRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Please provide your name, a valid Kenyan phone number and a message.' },
      { status: 400, headers },
    )
  }

  try {
    const { submissionId, ...details } = parsed.data
    await sendContactEnquiryEmails(details, submissionId)
    return NextResponse.json(
      { message: 'Your enquiry email was delivered to Applicare.' },
      { headers },
    )
  } catch (error) {
    const failure = getEmailErrorResponse(error)
    return NextResponse.json(failure.body, { status: failure.status, headers })
  }
}
