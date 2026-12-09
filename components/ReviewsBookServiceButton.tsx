'use client'

import { useBooking } from '@/components/BookingProvider'

export default function ReviewsBookServiceButton() {
  const { openBooking } = useBooking()

  return (
    <button
      type="button"
      onClick={openBooking}
      className="inline-flex min-h-12 items-center justify-center rounded-lg bg-orange-500 px-7 py-3 font-bold text-white transition hover:bg-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-200"
    >
      Book a Service
    </button>
  )
}
