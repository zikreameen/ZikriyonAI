import { z } from 'zod';

export const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(190);

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(60).optional(),
  email: emailSchema,
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
  referral: z.string().trim().max(20).optional().or(z.literal('')),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(200),
});

export const chatSchema = z.object({
  conversationId: z.string().cuid().optional().nullable(),
  message: z.string().trim().min(1, 'Message is empty').max(8000, 'Message is too long (8000 characters max)'),
  model: z.string().trim().max(80).optional(),
  system: z.string().trim().max(2000).optional(),
  projectId: z.string().cuid().optional().nullable(),
  /** Incognito chat: kuch DB/Firebase me save nahi hota; context client se aata hai. */
  incognito: z.boolean().optional(),
  /** Continue generating: naya message nahi, pichhle assistant message me append. */
  continue: z.boolean().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(30000),
      }),
    )
    .max(40)
    .optional(),
});

export const renameSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  projectId: z.string().cuid().nullable().optional(),
  pinned: z.boolean().optional(),
});

export const instructionsSchema = z.object({
  customInstructions: z.string().trim().max(1500).nullable().optional(),
});

export const keyCreateSchema = z.object({
  name: z.string().trim().min(2, 'Give the key a name').max(40),
  rpm: z.coerce.number().int().min(1).max(600).default(20),
  dailyRequests: z.coerce.number().int().min(1).max(100000).default(500),
  dailyTokens: z.coerce.number().int().min(1000).max(100000000).default(200000),
});

export const orderSchema = z.object({
  planId: z.string().trim().min(1).max(60),
});

export const utrSchema = z.object({
  orderId: z.string().trim().min(3).max(40),
  utr: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'UTR must be exactly 12 digits (the reference number from your UPI app)'),
});

export const studentSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  college: z.string().trim().min(2).max(160),
  course: z.string().trim().min(1).max(80),
  year: z.string().trim().min(1).max(20),
  studentEmail: emailSchema,
  proofUrl: z.string().trim().url('Enter a valid link').max(500).optional().or(z.literal('')),
});

export const ticketSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailSchema,
  type: z.enum(['contact', 'refund', 'bug', 'sales']).default('contact'),
  orderId: z.string().trim().max(40).optional().or(z.literal('')),
  message: z.string().trim().min(10, 'Tell us a bit more (10+ characters)').max(4000),
});

export const adminOrderActionSchema = z.object({
  orderId: z.string().trim().min(3).max(40),
  action: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(300).optional(),
});
