import { z } from 'zod'

export const contactEnquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().max(254).refine(
    (value) => value === '' || z.string().email().safeParse(value).success,
    'Enter a valid email address',
  ),
  phone: z.string().trim().min(7).max(24).refine((value) => {
    const normalized = value.replace(/[\s()-]/g, '')
    const digits = normalized.startsWith('+') ? normalized.slice(1) : normalized
    return /^(?:254|0)(?:7\d{8}|1\d{8})$/.test(digits)
  }, 'Enter a valid Kenyan mobile number'),
  subject: z.string().trim().min(2).max(100).refine((value) => !/[\r\n]/.test(value)),
  message: z.string().trim().min(2).max(3000),
}).strict()

export const contactEnquiryRequestSchema = contactEnquirySchema.extend({
  submissionId: z.string().uuid(),
}).strict()

export type ContactEnquiryInput = z.infer<typeof contactEnquirySchema>
