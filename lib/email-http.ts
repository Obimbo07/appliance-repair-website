import { EmailWorkflowError } from './email-outbox'

interface EmailErrorResponse {
  status: number
  body: {
    code: string
    message: string
  }
}

export function getEmailErrorResponse(error: unknown): EmailErrorResponse {
  if (error instanceof EmailWorkflowError) {
    const statusByCode: Record<EmailWorkflowError['code'], number> = {
      EMAIL_CONFIGURATION_MISSING: 503,
      EMAIL_DELIVERY_FAILED: 502,
      EMAIL_DELIVERY_UNCERTAIN: 502,
      EMAIL_DELIVERY_IN_PROGRESS: 409,
      EMAIL_OUTBOX_UNAVAILABLE: 503,
      EMAIL_IDEMPOTENCY_CONFLICT: 409,
    }

    return {
      status: statusByCode[error.code],
      body: { code: error.code, message: error.message },
    }
  }

  console.error('[email] unexpected notification failure', { code: 'UNEXPECTED_EMAIL_ERROR' })
  return {
    status: 500,
    body: {
      code: 'UNEXPECTED_EMAIL_ERROR',
      message: 'Email could not be processed. Please use WhatsApp or contact Applicare directly.',
    },
  }
}
