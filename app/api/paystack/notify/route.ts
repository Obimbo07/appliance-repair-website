import { NextRequest, NextResponse } from 'next/server'
import { sendBookingEmails } from '@/lib/email'
import { getEmailErrorResponse } from '@/lib/email-http'
import { paystackReferenceSchema, isAllowedRequestOrigin, noStoreHeaders } from '@/lib/security'
import {
  getPaidBookingEmailDetails,
  PaystackVerificationError,
  verifyPaystackTransaction,
} from '@/lib/paystack-transaction'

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
    return NextResponse.json({ message: 'Invalid payment reference' }, { status: 400, headers })
  }

  const reference = paystackReferenceSchema.safeParse(
    rawBody && typeof rawBody === 'object' && 'reference' in rawBody
      ? rawBody.reference
      : null,
  )
  if (!reference.success) {
    return NextResponse.json({ message: 'Invalid payment reference' }, { status: 400, headers })
  }

  try {
    const transaction = await verifyPaystackTransaction(reference.data)
    const booking = getPaidBookingEmailDetails(transaction, reference.data)
    await sendBookingEmails(booking, reference.data)
    return NextResponse.json(
      { message: 'Booking notification emails were delivered.' },
      { headers },
    )
  } catch (error) {
    if (error instanceof PaystackVerificationError) {
      const status = error.code === 'PAYSTACK_NOT_PAID' ? 409 :
        error.code === 'PAYSTACK_CONFIGURATION_MISSING' ? 503 : 502
      return NextResponse.json(
        { code: error.code, message: error.message },
        { status, headers },
      )
    }

    const failure = getEmailErrorResponse(error)
    return NextResponse.json(failure.body, { status: failure.status, headers })
  }
}
