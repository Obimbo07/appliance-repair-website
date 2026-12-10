import { services } from '@/lib/service-data'
import ServiceDetailClient from './ServiceDetailClient'

export const runtime = 'edge'
export const dynamicParams = false

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }))
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <ServiceDetailClient slug={slug} />
}
