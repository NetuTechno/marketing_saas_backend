import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('5001'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().min(1),
  FRONTEND_URL: z.string().default('http://localhost:3002'),
  ORDEROS_FRONTEND_URL: z.string().optional(),
  ALLOWED_ORIGINS: z.string().optional(),
  JWT_SECRET: z.string().default('marketing-saas-super-secret-jwt-key-2026'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  SMTP_MAIL: z.string().email().default('2383elonmusk@gmail.com'),
  SMTP_PASSWORD: z.string().default(''),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  process.exit(1);
}

export const env = _env.data;
