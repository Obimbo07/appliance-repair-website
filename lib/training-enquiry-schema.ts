import { z } from 'zod'

export const trainingEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(24).refine((value) => {
    const normalized = value.replace(/[\s()-]/g, '')
    const digits = normalized.startsWith('+') ? normalized.slice(1) : normalized
    return /^(?:254|0)(?:7\d{8}|1\d{8})$/.test(digits)
  }, 'Enter a valid Kenyan mobile number'),
  email: z.string().trim().max(254).refine(
    (value) => value === '' || z.string().email().safeParse(value).success,
    'Enter a valid email address',
  ),
  program: z.string().trim().min(1).max(120),
  message: z.string().trim().max(2000),
}).strict()

export const trainingEnquiryRequestSchema = trainingEnquirySchema.extend({
  submissionId: z.string().uuid(),
}).strict()

export type TrainingEnquiryInput = z.infer<typeof trainingEnquirySchema>
