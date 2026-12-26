/* What a product may contain. A wrong or misspelled field stops the build and names the product. */
import { z } from 'astro/zod';

export const MODES = ['coming-soon', 'enquiry', 'live'];
export const STATUSES = ['coming-soon', 'available', 'made-to-order', 'sold-out'];
export const USES = ['road', 'track', 'off-road'];
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use small letters, numbers and single dashes');
const words = z.array(z.string().min(1));

export const product = z.strictObject({
  slug,
  name: z.string().min(1),
  vehicleType: z.enum(['motorcycle', 'car']),
  category: slug,
  fits: z.array(z.strictObject({ make: z.string().min(1), model: z.string().min(1), years: z.string().min(1) })),
  universal: z.boolean().default(false),            // fits any vehicle
  price: z.number().int().positive().nullable(),    // rupees; null shows "Price coming soon"
  status: z.enum(STATUSES),
  useType: z.enum(USES),
  options: z.strictObject({ colour: words.default([]), material: words.min(1) }),
  weightGrams: z.number().positive().nullable(),
  leadTimeDays: z.number().int().positive().nullable(),
  images: z.array(z.strictObject({ file: z.string().min(1), alt: z.string().min(1) })),
  description: z.string(),
  inTheBox: words,
  toolsNeeded: words,
  installSteps: words,
  featured: z.boolean(),
  sample: z.boolean(),
  finish: z.string().default(''),
  care: z.string().default(''),
  video: z.string().default(''),
  addedOn: z.iso.date().nullable().default(null),   // '2027-01-31', for "newest first"
  safetyNote: z.string().default(''),
  published: z.boolean().default(true)
});
