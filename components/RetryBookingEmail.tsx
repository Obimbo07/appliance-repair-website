'use client'

import { useState } from 'react'

export default function RetryBookingEmail({ reference }: { reference: string }) {
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function retryNotification() {
    setIsSubmitting(true)
    setMessage('')
    try {
      const response = await fetch('/api/paystack/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference }),
      })
      const result = await response.json() as { message?: string }
      if (!response.ok) {
        throw new Error(result.message || 'The booking notification could not be sent.')
      }
      setMessage(result.message || 'Booking notification emails were delivered.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The notification could not be confirmed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-left text-sm text-amber-950">
      <p className="font-semibold">Your payment succeeded, but the booking email was not confirmed.</p>
      <p className="mt-1">You can safely retry the notification. If it still fails, contact Applicare and share your payment reference.</p>
      <button
        type="button"
        onClick={retryNotification}
        disabled={isSubmitting}
        className="mt-3 rounded-md bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700 disabled:cursor-wait disabled:opacity-60"
      >
        {isSubmitting ? 'Retrying…' : 'Retry booking email'}
      </button>
      {message && <p className="mt-3" role="status">{message}</p>}
    </div>
  )
}
