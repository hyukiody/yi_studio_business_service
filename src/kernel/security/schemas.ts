import { z } from 'zod';
import { inputValidator } from '@/kernel/security/input-validator';

const FORBIDDEN_METADATA_KEYS = new Set([
  'email',
  'e-mail',
  'phone',
  'phonenumber',
  'ip',
  'ipaddress',
  'clientip',
  'password',
  'secret',
  'token',
  'authorization',
]);

function hasForbiddenPiiKeys(value: unknown, depth = 0): boolean {
  if (depth > 4) {
    return true;
  }
  if (!value || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenPiiKeys(item, depth + 1));
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    const normalized = key.toLowerCase().replace(/[_-]/g, '');
    if (FORBIDDEN_METADATA_KEYS.has(normalized)) {
      return true;
    }
    if (hasForbiddenPiiKeys(nested, depth + 1)) {
      return true;
    }
  }
  return false;
}

export const ContactRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(3, 'Invalid email address')
    .max(254, 'Invalid email address')
    .refine((val) => inputValidator.validateEmail(val), {
      message: 'Invalid email address',
    }),
  name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
  message: z
    .string()
    .trim()
    .min(1, 'Message is required')
    .max(5000, 'Message exceeds maximum length'),
  turnstileToken: z.string().trim().min(1).max(2048).optional(),
});

export type ContactRequestInput = z.infer<typeof ContactRequestSchema>;

export const TelemetryEventRequestSchema = z.object({
  eventName: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9_.:-]+$/, 'Invalid eventName format'),
  eventType: z.enum(['click', 'submit', 'input', 'navigation']),
  componentId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[a-zA-Z0-9_.:-]+$/, 'Invalid componentId format'),
  sessionId: z
    .string()
    .trim()
    .min(8)
    .max(128)
    .regex(/^[a-zA-Z0-9_:-]+$/, 'Invalid sessionId format'),
  metadata: z
    .record(z.string(), z.unknown())
    .optional()
    .refine((meta) => !meta || !hasForbiddenPiiKeys(meta), {
      message: 'Telemetry metadata must not contain PII or credential fields',
    })
    .refine((meta) => !meta || JSON.stringify(meta).length <= 2048, {
      message: 'Telemetry metadata exceeds 2048-byte bound',
    }),
});

export type TelemetryEventRequestInput = z.infer<typeof TelemetryEventRequestSchema>;

export const FeedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
});
