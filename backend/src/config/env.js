import 'dotenv/config';
import { z } from 'zod';

const bool = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  SESSION_HOURS: z.coerce.number().min(1).max(168).default(12),
  CLIENT_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_SECURE: bool,
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_IMAGE_MB: z.coerce.number().default(10),
  MAX_VIDEO_MB: z.coerce.number().default(50),
  MAX_AUDIO_MB: z.coerce.number().default(10),
  AI_PROVIDER: z.enum(['none', 'anthropic', 'openai']).default('none'),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  AI_BASE_URL: z.string().optional(),
  EMERGENCY_CONTACTS: z.string().default('[]'),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:admin@example.com'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('Addis SafeCity <no-reply@example.com>'),
  SMS_WEBHOOK_URL: z.string().optional(),
  SMS_WEBHOOK_TOKEN: z.string().optional(),
  RETENTION_DAYS: z.coerce.number().default(0),
  CHAT_HISTORY_ENABLED: bool,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('\nInvalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(` - ${issue.path.join('.')}: ${issue.message}`);
  console.error('\nCopy .env.example to .env and fill in the values.\n');
  process.exit(1);
}

export const env = parsed.data;
export const allowedOrigins = env.CLIENT_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);

export function emergencyContacts() {
  try {
    const list = JSON.parse(env.EMERGENCY_CONTACTS);
    return Array.isArray(list)
      ? list.filter((c) => c && typeof c.name === 'string' && typeof c.number === 'string')
      : [];
  } catch {
    return [];
  }
}
