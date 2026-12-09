import { createHash } from 'node:crypto'
import { getCloudflareContext } from '@opennextjs/cloudflare'

export class EmailWorkflowError extends Error {
  constructor(
    readonly code:
      | 'EMAIL_CONFIGURATION_MISSING'
      | 'EMAIL_DELIVERY_FAILED'
      | 'EMAIL_DELIVERY_UNCERTAIN'
      | 'EMAIL_DELIVERY_IN_PROGRESS'
      | 'EMAIL_OUTBOX_UNAVAILABLE'
      | 'EMAIL_IDEMPOTENCY_CONFLICT',
    message: string,
  ) {
    super(message)
    this.name = 'EmailWorkflowError'
  }
}

export interface OutgoingEmail {
  kind: string
  to: string
  subject: string
  text: string
}

interface OutboxRecord {
  payload_hash: string
  status: 'pending' | 'sending' | 'sent' | 'uncertain'
  payload: string | null
  lease_expires_at: string | null
}

function getOutbox(): D1Database {
  try {
    const database = getCloudflareContext().env.EMAIL_OUTBOX
    if (database) return database
  } catch {
    throw new EmailWorkflowError(
      'EMAIL_OUTBOX_UNAVAILABLE',
      'Email storage is not available. Please use WhatsApp or contact Applicare directly.',
    )
  }

  throw new EmailWorkflowError(
    'EMAIL_OUTBOX_UNAVAILABLE',
    'Email storage is not configured. Please use WhatsApp or contact Applicare directly.',
  )
}

function getErrorDetails(error: unknown): { code: string; responseCode?: number; command?: string } {
  if (!error || typeof error !== 'object') return { code: 'SMTP_ERROR' }

  const details = error as {
    code?: unknown
    responseCode?: unknown
    command?: unknown
  }
  const code =
    typeof details.code === 'string' && /^[A-Z0-9_-]{1,40}$/i.test(details.code)
      ? details.code.toUpperCase()
      : 'SMTP_ERROR'
  const responseCode =
    typeof details.responseCode === 'number' && Number.isInteger(details.responseCode)
      ? details.responseCode
      : undefined
  const command =
    typeof details.command === 'string' && /^[A-Z ]{1,32}$/i.test(details.command)
      ? details.command.toUpperCase()
      : undefined

  return { code, responseCode, command }
}

function isSafeToRetry(error: unknown): boolean {
  const { responseCode, command } = getErrorDetails(error)
  if (command === 'DATA' || command === 'QUIT') {
    return typeof responseCode === 'number' && responseCode >= 400 && command === 'DATA'
  }
  if (typeof responseCode === 'number' && responseCode >= 400) return true
  return ['CONN', 'EHLO', 'AUTH', 'MAIL FROM', 'RCPT TO', 'STARTTLS'].includes(command || '')
}

function getIdempotencyKey(submissionId: string, kind: string): string {
  return `${submissionId}:${kind}`
}

export async function deliverEmail(
  submissionId: string,
  message: OutgoingEmail,
  send: (messageId: string) => Promise<void>,
): Promise<void> {
  const database = getOutbox()
  const idempotencyKey = getIdempotencyKey(submissionId, message.kind)
  const payload = JSON.stringify(message)
  const payloadHash = createHash('sha256').update(payload).digest('hex')
  const now = new Date()
  const nowIso = now.toISOString()

  try {
    await database
      .prepare(
        `INSERT OR IGNORE INTO email_outbox
          (idempotency_key, payload_hash, payload, status, created_at, updated_at)
         VALUES (?, ?, ?, 'pending', ?, ?)`,
      )
      .bind(idempotencyKey, payloadHash, payload, nowIso, nowIso)
      .run()

    let record = await database
      .prepare(
        `SELECT payload_hash, status, payload, lease_expires_at
         FROM email_outbox WHERE idempotency_key = ?`,
      )
      .bind(idempotencyKey)
      .first<OutboxRecord>()

    if (!record) {
      throw new EmailWorkflowError(
        'EMAIL_OUTBOX_UNAVAILABLE',
        'The email could not be stored for delivery. Please use WhatsApp or contact Applicare directly.',
      )
    }

    if (record.payload_hash !== payloadHash) {
      throw new EmailWorkflowError(
        'EMAIL_IDEMPOTENCY_CONFLICT',
        'This submission changed during a retry. Please submit it again.',
      )
    }

    if (record.status === 'sent') return
    if (record.status === 'uncertain') {
      throw new EmailWorkflowError(
        'EMAIL_DELIVERY_UNCERTAIN',
        'Email delivery could not be confirmed. Please do not retry the email; use WhatsApp or contact Applicare directly.',
      )
    }
    if (record.status === 'sending') {
      if (record.lease_expires_at && Date.parse(record.lease_expires_at) <= now.getTime()) {
        await database
          .prepare(
            `UPDATE email_outbox
             SET status = 'uncertain', lease_expires_at = NULL,
                 last_error_code = 'DELIVERY_STATE_UNKNOWN', updated_at = ?
             WHERE idempotency_key = ? AND status = 'sending'`,
          )
          .bind(nowIso, idempotencyKey)
          .run()
        throw new EmailWorkflowError(
          'EMAIL_DELIVERY_UNCERTAIN',
          'Email delivery could not be confirmed. Please do not retry the email; use WhatsApp or contact Applicare directly.',
        )
      }

      throw new EmailWorkflowError(
        'EMAIL_DELIVERY_IN_PROGRESS',
        'The email notification is still processing. Please send your prepared WhatsApp message as well.',
      )
    }

    const leaseExpiresAt = new Date(now.getTime() + 2 * 60 * 1000).toISOString()
    const claim = await database
      .prepare(
        `UPDATE email_outbox
         SET status = 'sending', attempts = attempts + 1,
             lease_expires_at = ?, updated_at = ?
         WHERE idempotency_key = ? AND status = 'pending'`,
      )
      .bind(leaseExpiresAt, nowIso, idempotencyKey)
      .run()

    if (claim.meta.changes !== 1) {
      record = await database
        .prepare(
          `SELECT payload_hash, status, payload, lease_expires_at
           FROM email_outbox WHERE idempotency_key = ?`,
        )
        .bind(idempotencyKey)
        .first<OutboxRecord>()

      if (record?.status === 'sent') return
      if (record?.status === 'uncertain') {
        throw new EmailWorkflowError(
          'EMAIL_DELIVERY_UNCERTAIN',
          'Email delivery could not be confirmed. Please use WhatsApp or contact Applicare directly.',
        )
      }
      throw new EmailWorkflowError(
        'EMAIL_DELIVERY_IN_PROGRESS',
        'The email notification is already processing. Please send your prepared WhatsApp message as well.',
      )
    }

    try {
      const messageId = `${createHash('sha256').update(idempotencyKey).digest('hex')}@notifications.applicare.co.ke`
      await send(messageId)
    } catch (error) {
      const retryable = isSafeToRetry(error) || error instanceof EmailWorkflowError
      const details = getErrorDetails(error)
      console.error('[email] delivery failed', {
        kind: message.kind,
        code: error instanceof EmailWorkflowError ? error.code : details.code,
        responseCode: details.responseCode,
      })

      try {
        await database
          .prepare(
            `UPDATE email_outbox
             SET status = ?, lease_expires_at = NULL, last_error_code = ?, updated_at = ?
             WHERE idempotency_key = ? AND status = 'sending'`,
          )
          .bind(
            retryable ? 'pending' : 'uncertain',
            error instanceof EmailWorkflowError ? error.code : details.code,
            new Date().toISOString(),
            idempotencyKey,
          )
          .run()
      } catch {
        throw new EmailWorkflowError(
          'EMAIL_DELIVERY_UNCERTAIN',
          'Email delivery could not be confirmed. Please do not retry the email; use WhatsApp or contact Applicare directly.',
        )
      }

      if (error instanceof EmailWorkflowError) throw error
      if (!retryable) {
        throw new EmailWorkflowError(
          'EMAIL_DELIVERY_UNCERTAIN',
          'Email delivery could not be confirmed. Please do not retry the email; use WhatsApp or contact Applicare directly.',
        )
      }
      throw new EmailWorkflowError(
        'EMAIL_DELIVERY_FAILED',
        'Email was not sent. You can safely retry or use WhatsApp to contact Applicare.',
      )
    }

    try {
      const result = await database
        .prepare(
          `UPDATE email_outbox
           SET status = 'sent', payload = NULL, lease_expires_at = NULL,
               last_error_code = NULL, sent_at = ?, updated_at = ?
           WHERE idempotency_key = ? AND status = 'sending'`,
        )
        .bind(new Date().toISOString(), new Date().toISOString(), idempotencyKey)
        .run()

      if (result.meta.changes !== 1) {
        throw new Error('Email delivery status was not updated')
      }
    } catch {
      throw new EmailWorkflowError(
        'EMAIL_DELIVERY_UNCERTAIN',
        'Email delivery could not be confirmed. Please do not retry the email; use WhatsApp or contact Applicare directly.',
      )
    }
  } catch (error) {
    if (error instanceof EmailWorkflowError) throw error
    console.error('[email] outbox operation failed', {
      kind: message.kind,
      code: getErrorDetails(error).code,
    })
    throw new EmailWorkflowError(
      'EMAIL_OUTBOX_UNAVAILABLE',
      'Email storage is unavailable. Please use WhatsApp or contact Applicare directly.',
    )
  }
}
