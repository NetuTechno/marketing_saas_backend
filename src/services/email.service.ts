import nodemailer from 'nodemailer';
import { env } from '../config/env';

const createTransporter = () => {
  if (!env.SMTP_MAIL || !env.SMTP_PASSWORD) {
    const error: any = new Error(
      'SMTP email service is not configured. Please set SMTP_MAIL and SMTP_PASSWORD in environment variables.'
    );
    error.status = 500;
    throw error;
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: env.SMTP_MAIL,
      pass: env.SMTP_PASSWORD,
    },
  });
};

export const sendPasswordResetOtpEmail = async (
  toEmail: string,
  otp: string,
  userName?: string
) => {
  const transporter = createTransporter();
  const displayName = userName?.trim() || 'User';

  await transporter.sendMail({
    from: `"Warehouse Order Management" <${env.SMTP_MAIL}>`,
    to: toEmail,
    subject: 'Password Reset Verification Code (OTP)',
    text: [
      `Hello ${displayName},`,
      '',
      `Your 6-digit password reset OTP is: ${otp}`,
      '',
      'This code will expire in 10 minutes. Do not share this code with anyone.',
      'If you did not request a password reset, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; color: #e2e8f0; border-radius: 12px; border: 1px solid #1e293b;">
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #f8fafc;">Password Reset Verification</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #cbd5e1;">
          Hello ${displayName}, use the 6-digit verification code below to reset your password:
        </p>
        <div style="margin: 20px 0; padding: 16px; text-align: center; background: #1e293b; border-radius: 10px; border: 1px solid #334155;">
          <span style="font-size: 30px; font-weight: 700; letter-spacing: 8px; color: #34d399; font-family: monospace;">${otp}</span>
        </div>
        <p style="margin: 0 0 8px; font-size: 13px; color: #94a3b8;">
          This code expires in <strong>10 minutes</strong>. For your security, never share this code with anyone.
        </p>
        <p style="margin: 0; font-size: 12px; color: #64748b;">
          If you did not request a password reset, please ignore this email.
        </p>
      </div>
    `,
  });
};
