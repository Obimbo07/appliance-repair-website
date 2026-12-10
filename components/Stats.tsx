'use client'

import React, { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { MessageSquareQuote } from 'lucide-react'

const stats = [
  { number: '22', label: 'Expert Team Members' },
  { number: '44', label: 'Service Areas Covered' },
  { number: '12+', label: 'Years of Experience' }
]

export default function Stats() {
  const [isVisible, setIsVisible] = useState(false)
  const [counters, setCounters] = useState(stats.map(() => 0))
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
        }
      },
      { threshold: 0.2 }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  // Animate counters
  useEffect(() => {
    if (!isVisible) return

    const targets = stats.map(stat => parseInt(stat.number.replace(/\D/g, '')))
    const duration = 2000
    const steps = 60
    const interval = duration / steps

    let step = 0
    const timer = setInterval(() => {
      step++
      setCounters(targets.map(target => Math.min(Math.round((step / steps) * target), target)))
      if (step >= steps) clearInterval(timer)
    }, interval)

    return () => clearInterval(timer)
  }, [isVisible])

  return (
    <section ref={sectionRef} className="py-16 bg-purple-50 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4">
        {/* Stats Grid with animated counters */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {stats.map((stat, idx) => (
            <div 
              key={idx} 
              className={`text-center transition-all duration-700 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
              }`}
              style={{ transitionDelay: `${idx * 100}ms` }}
            >
              <h3 className="text-4xl font-bold text-purple-600 mb-2">
                {counters[idx]}{stat.number.includes('+') ? '+' : ''}
              </h3>
              <p className="text-gray-700">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Testimonials Section */}
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left - Image */}
          <div className={`relative aspect-[4/3] overflow-hidden rounded-lg transition-all duration-700 ${isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'}`}>
            <Image
              src="/image3.jpeg" 
              alt="Applicare appliance repair service"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              quality={75}
              priority={false}
              className="w-full h-full object-cover shadow-xl hover:shadow-2xl transition-shadow duration-500"
            />
          </div>

          {/* Customer feedback */}
          <div className={`transition-all duration-700 delay-200 ${isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-10'}`}>
            <div className="inline-flex items-center gap-2 bg-yellow-400 text-gray-800 px-4 py-2 font-bold mb-4 rounded">
              <MessageSquareQuote size={18} aria-hidden="true" />
              Customer reviews
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-4">
              We value honest customer feedback
            </h2>
            <p className="text-gray-700 leading-relaxed">
              We publish customer reviews only when they can be verified. There are no verified reviews available to display here yet.
            </p>
            <Link
              href="/reviews"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-orange-500 px-6 py-3 font-bold text-white transition hover:bg-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-200"
            >
              Visit our Reviews page
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
