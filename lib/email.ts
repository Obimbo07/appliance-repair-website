import nodemailer from 'nodemailer'
import type { TechnicianApplicationInput } from './technician-application-schema'
import type { TrainingEnquiryInput } from './training-enquiry-schema'
import type { ContactEnquiryInput } from './contact-enquiry-schema'
import type { DiscountSignupInput } from './discount-signup-schema'
import { deliverEmail, EmailWorkflowError, type OutgoingEmail } from './email-outbox'

export interface BookingEmailDetails {
  customerName: string
  customerEmail: string
  customerPhone: string
  serviceName: string
  serviceType: string
  appliance: string
  brand?: string
  issue?: string
  address: string
  preferredDate: string
  preferredTime?: string
  amountKes: number
  paymentProvider: 'paystack'
  paymentReference: string
}

interface SmtpConfig {
  host: string
  port: number
  secure: boolean
  username: string
  password: string
  fromEmail: string
  fromName: string
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function getSmtpConfig(): SmtpConfig {
  const rawConfig = {
    SMTP_HOST: process.env.SMTP_HOST?.trim(),
    SMTP_PORT: process.env.SMTP_PORT?.trim(),
    SMTP_USERNAME: process.env.SMTP_USERNAME?.trim(),
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
    SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL?.trim(),
    SMTP_FROM_NAME: process.env.SMTP_FROM_NAME?.trim(),
  }
  const missing = Object.entries(rawConfig)
    .filter(([, value]) => !value)
    .map(([key]) => key)

  if (missing.length) {
    console.error('[email] SMTP configuration missing', { missing })
    throw new EmailWorkflowError(
      'EMAIL_CONFIGURATION_MISSING',
      'Email is not configured. Please use WhatsApp or contact Applicare directly.',
    )
  }

  const port = Number(rawConfig.SMTP_PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535 || port === 25) {
    throw new EmailWorkflowError(
      'EMAIL_CONFIGURATION_MISSING',
      'SMTP_PORT must be a valid SMTP submission port. Use 465 or 587 for Cloudflare Workers.',
    )
  }
  if (
    !rawConfig.SMTP_HOST ||
    /\s/.test(rawConfig.SMTP_HOST) ||
    !rawConfig.SMTP_USERNAME ||
    !rawConfig.SMTP_PASSWORD ||
    !rawConfig.SMTP_FROM_EMAIL ||
    !isValidEmail(rawConfig.SMTP_FROM_EMAIL) ||
    !rawConfig.SMTP_FROM_NAME ||
    /[\r\n]/.test(rawConfig.SMTP_FROM_NAME)
  ) {
    throw new EmailWorkflowError(
      'EMAIL_CONFIGURATION_MISSING',
      'SMTP configuration is invalid. Please check the server email settings.',
    )
  }

  return {
    host: rawConfig.SMTP_HOST,
    port,
    secure: port === 465,
    username: rawConfig.SMTP_USERNAME,
    password: rawConfig.SMTP_PASSWORD,
    fromEmail: rawConfig.SMTP_FROM_EMAIL,
    fromName: rawConfig.SMTP_FROM_NAME,
  }
}

function getNotificationRecipient(
  override: string | undefined,
  fallback: string,
): string {
  const recipient = override?.trim() || fallback
  if (!isValidEmail(recipient)) {
    throw new EmailWorkflowError(
      'EMAIL_CONFIGURATION_MISSING',
      'The notification recipient is invalid. Please check the server email settings.',
    )
  }
  return recipient
}

function formatKes(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(amount)
}

async function sendSmtpMessage(message: OutgoingEmail, messageId: string): Promise<void> {
  const config = getSmtpConfig()
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: {
      user: config.username,
      pass: config.password,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  })

  try {
    await transporter.sendMail({
      from: { name: config.fromName, address: config.fromEmail },
      to: message.to,
      subject: message.subject,
      text: message.text,
      messageId: `<${messageId}>`,
    })
  } finally {
    transporter.close()
  }
}

async function sendMessages(submissionId: string, messages: OutgoingEmail[]): Promise<void> {
  const results = await Promise.allSettled(
    messages.map((message) =>
      deliverEmail(submissionId, message, (messageId) => sendSmtpMessage(message, messageId)),
    ),
  )
  const failed = results.find((result) => result.status === 'rejected')
  if (failed?.status === 'rejected') {
    throw failed.reason
  }
}

export async function sendBookingEmails(
  details: BookingEmailDetails,
  submissionId: string,
): Promise<void> {
  const adminEmail = getNotificationRecipient(
    process.env.BOOKING_NOTIFICATION_EMAIL,
    'information@applicare.co.ke',
  )
  const messages: OutgoingEmail[] = [
    {
      kind: 'booking-admin',
      to: adminEmail,
      subject: `Paid booking: ${details.serviceName}`,
      text: [
        'A customer booking was confirmed through Paystack.',
        '',
        `Customer: ${details.customerName}`,
        `Email: ${details.customerEmail}`,
        `Phone: ${details.customerPhone}`,
        `Service: ${details.serviceName}`,
        `Service type: ${details.serviceType}`,
        `Appliance: ${details.appliance}`,
        `Brand: ${details.brand || 'Not specified'}`,
        `Issue: ${details.issue || 'Not specified'}`,
        `Address: ${details.address}`,
        `Preferred date: ${details.preferredDate}`,
        `Preferred time: ${details.preferredTime || 'Flexible'}`,
        `Deposit amount: ${formatKes(details.amountKes)}`,
        `Payment provider: ${details.paymentProvider}`,
        `Payment reference: ${details.paymentReference}`,
      ].join('\n'),
    },
    {
      kind: 'booking-applicant',
      to: details.customerEmail,
      subject: `Payment confirmed: ${details.serviceName}`,
      text: [
        `Hello ${details.customerName},`,
        '',
        `Your payment for ${details.serviceName} has been confirmed.`,
        `Deposit paid: ${formatKes(details.amountKes)}`,
        'The Applicare team will contact you to finalize service scheduling.',
        '',
        'Applicare Team',
      ].join('\n'),
    },
  ]

  await sendMessages(submissionId, messages)
}

export async function sendTechnicianApplicationEmail(
  details: TechnicianApplicationInput,
  submissionId: string,
): Promise<void> {
  const adminEmail = getNotificationRecipient(
    process.env.TECHNICIAN_NOTIFICATION_EMAIL,
    'info@applicare.co.ke',
  )
  const applicationText = [
    'New technician network application submitted via website',
    '',
    `Full name: ${details.fullName}`,
    `Phone / WhatsApp: ${details.phone}`,
    `National ID number: ${details.nationalId || 'Not provided'}`,
    '',
    `County: ${details.county}`,
    `Town / area: ${details.town}`,
    `Other counties covered: ${details.otherCounties || 'Not specified'}`,
    '',
    `Appliances repaired: ${details.appliances.join(', ')}`,
    `Brands worked on: ${[...details.brands, ...(details.otherBrands ? [`Other: ${details.otherBrands}`] : [])].join(', ') || 'Not specified'}`,
    '',
    `Years of experience: ${details.experience}`,
    `Training / certificate: ${details.training || 'Not specified'}`,
    `Transport: ${details.transport || 'Not specified'}`,
    `Tools owned: ${details.tools || 'Not specified'}`,
    '',
    `Consent to contact and verify details: ${details.consent ? 'Yes' : 'No'}`,
  ].join('\n')

  await sendMessages(submissionId, [
    {
      kind: 'technician-admin',
      to: adminEmail,
      subject: 'New Applicare technician network application',
      text: applicationText,
    },
  ])
}

export async function sendTrainingEnquiryEmail(
  details: TrainingEnquiryInput,
  submissionId: string,
): Promise<void> {
  const adminEmail = getNotificationRecipient(
    process.env.ADMIN_NOTIFICATION_EMAIL || process.env.TRAINING_NOTIFICATION_EMAIL,
    'information@applicare.co.ke',
  )
  const messages: OutgoingEmail[] = [
    {
      kind: 'training-admin',
      to: adminEmail,
      subject: 'Applicare training enquiry',
      text: [
        'New training enquiry submitted via website',
        '',
        `Name: ${details.fullName}`,
        `Phone / WhatsApp: ${details.phone}`,
        `Email: ${details.email || 'Not provided'}`,
        `Program of interest: ${details.program}`,
        `Question: ${details.message || 'No additional question provided'}`,
      ].join('\n'),
    },
  ]

  if (details.email) {
    messages.push({
      kind: 'training-applicant',
      to: details.email,
      subject: 'Applicare received your training enquiry',
      text: [
        `Hello ${details.fullName},`,
        '',
        `We received your enquiry about ${details.program}.`,
        'Our team will follow up with information about the programme.',
        '',
        'Applicare Team',
      ].join('\n'),
    })
  }

  await sendMessages(submissionId, messages)
}

export async function sendContactEnquiryEmails(
  details: ContactEnquiryInput,
  submissionId: string,
): Promise<void> {
  const adminEmail = getNotificationRecipient(
    process.env.CONTACT_NOTIFICATION_EMAIL,
    'information@applicare.co.ke',
  )
  const messages: OutgoingEmail[] = [
    {
      kind: 'contact-admin',
      to: adminEmail,
      subject: 'New Applicare website enquiry',
      text: [
        'New contact or service enquiry submitted via website',
        '',
        `Name: ${details.name}`,
        `Phone: ${details.phone}`,
        `Email: ${details.email || 'Not provided'}`,
        `Subject: ${details.subject}`,
        '',
        'Message:',
        details.message,
      ].join('\n'),
    },
  ]

  if (details.email) {
    messages.push({
      kind: 'contact-applicant',
      to: details.email,
      subject: 'Applicare received your enquiry',
      text: [
        `Hello ${details.name},`,
        '',
        'We received your message and our team will follow up as soon as possible.',
        '',
        'Applicare Team',
      ].join('\n'),
    })
  }

  await sendMessages(submissionId, messages)
}

export async function sendDiscountSignupEmails(
  details: DiscountSignupInput,
  submissionId: string,
): Promise<void> {
  const adminEmail = getNotificationRecipient(
    process.env.DISCOUNT_NOTIFICATION_EMAIL,
    'information@applicare.co.ke',
  )

  await sendMessages(submissionId, [
    {
      kind: 'discount-admin',
      to: adminEmail,
      subject: 'New Applicare discount enquiry',
      text: [
        'New customer submitted the website discount request.',
        '',
        `Email: ${details.email}`,
        'Please confirm eligibility and current offer terms with the customer.',
      ].join('\n'),
    },
    {
      kind: 'discount-applicant',
      to: details.email,
      subject: 'Applicare received your discount enquiry',
      text: [
        'We received your discount enquiry.',
        '',
        'Our team will confirm eligibility and current offer terms. This message is not a discount code.',
        '',
        'Applicare Team',
      ].join('\n'),
    },
  ])
}
