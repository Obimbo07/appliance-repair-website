import { z } from 'zod'
import {
  appliances,
  brands,
  counties,
  experienceOptions,
  trainingOptions,
  transportOptions,
} from './technician-application-options'

export const technicianApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(24).refine((value) => {
    const normalized = value.replace(/[\s()-]/g, '')
    const digits = normalized.startsWith('+') ? normalized.slice(1) : normalized
    return /^(?:254|0)(?:7\d{8}|1\d{8})$/.test(digits)
  }, 'Enter a valid Kenyan mobile number'),
  nationalId: z.string().trim().max(40),
  county: z.enum(counties),
  town: z.string().trim().min(1).max(120),
  otherCounties: z.string().trim().max(300),
  appliances: z.array(z.enum(appliances)).min(1).max(appliances.length),
  brands: z.array(z.enum(brands)).max(brands.length),
  otherBrands: z.string().trim().max(300),
  experience: z.enum(experienceOptions),
  training: z.union([z.enum(trainingOptions), z.literal('')]),
  transport: z.union([z.enum(transportOptions), z.literal('')]),
  tools: z.string().trim().max(2000),
  consent: z.literal(true),
}).strict()

export const technicianApplicationRequestSchema = technicianApplicationSchema.extend({
  submissionId: z.string().uuid(),
}).strict()

export type TechnicianApplicationInput = z.infer<typeof technicianApplicationSchema>
