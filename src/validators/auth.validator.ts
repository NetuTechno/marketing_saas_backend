import { z } from 'zod';

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: strongPasswordSchema,
  role: z.enum(['ADMIN', 'USER']).default('USER'),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: strongPasswordSchema,
});

export const forgotPasswordSendOtpSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

export const forgotPasswordVerifyOtpSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a valid 6-digit code'),
});

export const forgotPasswordResetSchema = z
  .object({
    email: z.string().email('Please enter a valid email address'),
    resetToken: z.string().min(1, 'Verification token is required'),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirm password do not match',
    path: ['confirmPassword'],
  });

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordSendOtpInput = z.infer<typeof forgotPasswordSendOtpSchema>;
export type ForgotPasswordVerifyOtpInput = z.infer<typeof forgotPasswordVerifyOtpSchema>;
export type ForgotPasswordResetInput = z.infer<typeof forgotPasswordResetSchema>;

