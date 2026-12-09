import { NextRequest, NextResponse } from 'next/server'
import { sendDiscountSignupEmails } from '@/lib/email'
import { getEmailErrorResponse } from '@/lib/email-http'
import { discountSignupRequestSchema } from '@/lib/discount-signup-schema'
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
    return NextResponse.json({ message: 'Invalid signup details' }, { status: 400, headers })
  }

  const parsed = discountSignupRequestSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Please enter a valid email address.' },
      { status: 400, headers },
    )
  }

  try {
    const { submissionId, ...details } = parsed.data
    await sendDiscountSignupEmails(details, submissionId)
    return NextResponse.json(
      { message: 'Your discount enquiry was emailed to Applicare. Our team will confirm the offer details.' },
      { headers },
    )
  } catch (error) {
    const failure = getEmailErrorResponse(error)
    return NextResponse.json(failure.body, { status: failure.status, headers })
  }
}
