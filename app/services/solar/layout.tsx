import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Solar Installation in Kenya | Bifacial Solar & Home Systems',
  description:
    'Explore solar installation for homes and businesses in Kenya, including bifacial solar modules. Get a site-specific system design and professional setup from Applicare.',
  alternates: {
    canonical: '/services/solar',
  },
}

export default function SolarLayout({ children }: { children: React.ReactNode }) {
  return children
}
