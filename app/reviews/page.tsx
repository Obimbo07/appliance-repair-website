import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import ReviewsBookServiceButton from '@/components/ReviewsBookServiceButton'
import { MessageSquareQuote, ShieldCheck } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Customer Reviews | Applicare Appliance Repair Kenya',
  description: 'Applicare publishes customer feedback only after verification. No verified customer reviews are currently available on this page.',
  openGraph: {
    title: 'Customer Reviews | Applicare',
    description: 'Customer feedback is published here only after it has been verified.',
    type: 'website',
  },
}

export default function ReviewsPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <Header />

      <section className="bg-gradient-to-r from-blue-900 to-blue-700 px-4 py-16 text-center text-white sm:py-20">
        <div className="mx-auto max-w-4xl">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-blue-100">
            <ShieldCheck size={18} aria-hidden="true" />
            Verified customer feedback
          </p>
          <h1 className="text-4xl font-bold sm:text-5xl">Applicare Customer Reviews</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-blue-100">
            We value feedback about repair quality, professionalism and response time. We publish reviews only when they can be verified.
          </p>
        </div>
      </section>

      <section className="px-4 py-14 sm:py-20">
        <div className="mx-auto max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-10">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-purple-100 text-purple-700">
            <MessageSquareQuote size={28} aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">Verified reviews are not available yet</h2>
          <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-gray-600">
            We don&apos;t have verified customer reviews to display at this time. Rather than show unconfirmed testimonials or ratings, we&apos;ll add customer feedback here once it has been verified.
          </p>
        </div>
      </section>

      <section className="bg-purple-50 px-4 py-14 text-center sm:py-16">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">Need an appliance repaired?</h2>
          <p className="mx-auto mb-6 mt-3 max-w-xl text-gray-600">
            Contact Applicare to book a repair service for your home or business.
          </p>
          <ReviewsBookServiceButton />
        </div>
      </section>

      <Footer />
    </main>
  )
}
