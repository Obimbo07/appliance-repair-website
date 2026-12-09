import { z } from 'zod'

export const discountSignupSchema = z.object({
  email: z.string().trim().email().max(254),
}).strict()

export const discountSignupRequestSchema = discountSignupSchema.extend({
  submissionId: z.string().uuid(),
}).strict()

export type DiscountSignupInput = z.infer<typeof discountSignupSchema>
