import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import {
  signupSchema,
  loginSchema,
  forgotPasswordSendOtpSchema,
  forgotPasswordVerifyOtpSchema,
  forgotPasswordResetSchema,
} from '../validators/auth.validator';
import { sendPasswordResetOtpEmail } from '../services/email.service';
import { sendSuccess } from '../utils/api-response';
import { JwtPayload } from '../types/auth.types';

export const signup = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const input = signupSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (existingUser) {
      const error: any = new Error('A user with this email already exists');
      error.status = 400;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(input.password, 10);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        password: hashedPassword,
        // Always enforce USER role on public registration
        role: 'USER',
      },
    });

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as any,
    });

    res.status(201).json(
      sendSuccess('Registration successful', {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        token,
      })
    );
  } catch (error) {
    next(error);
  }
};

export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const input = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (!user) {
      const error: any = new Error('Invalid email or password');
      error.status = 401;
      throw error;
    }

    const isMatch = await bcrypt.compare(input.password, user.password);
    if (!isMatch) {
      const error: any = new Error('Invalid email or password');
      error.status = 401;
      throw error;
    }

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as any,
    });

    res.status(200).json(
      sendSuccess('Login successful', {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        token,
      })
    );
  } catch (error) {
    next(error);
  }
};

export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      const error: any = new Error('Unauthorized');
      error.status = 401;
      throw error;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      const error: any = new Error('User not found');
      error.status = 404;
      throw error;
    }

    res.status(200).json(sendSuccess('User profile fetched successfully', user));
  } catch (error) {
    next(error);
  }
};

export const checkAccount = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      const error: any = new Error('Email is required');
      error.status = 400;
      throw error;
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    res.status(200).json(
      sendSuccess('Account check completed', {
        exists: Boolean(existingUser),
      })
    );
  } catch (error) {
    next(error);
  }
};

export const issueExternalCode = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      const error: any = new Error('Unauthorized');
      error.status = 401;
      throw error;
    }

    const state = typeof req.body?.state === 'string' ? req.body.state : null;
    const code = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000); // 2 minutes TTL

    await prisma.externalAuthCode.create({
      data: {
        code,
        userId: req.user.userId,
        state,
        expiresAt,
      },
    });

    res.status(201).json(sendSuccess('External auth code issued', { code }));
  } catch (error) {
    next(error);
  }
};

export const exchangeExternalCode = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code) {
      const error: any = new Error('Authorization code is required');
      error.status = 400;
      throw error;
    }

    const authCode = await prisma.externalAuthCode.findUnique({
      where: { code },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (!authCode || authCode.usedAt || authCode.expiresAt <= new Date()) {
      const error: any = new Error('Invalid or expired authorization code');
      error.status = 401;
      throw error;
    }

    // Atomically mark the code as used (single-use)
    const updated = await prisma.externalAuthCode.updateMany({
      where: {
        id: authCode.id,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      const error: any = new Error('Authorization code already used');
      error.status = 401;
      throw error;
    }

    const payload: JwtPayload = {
      userId: authCode.user.id,
      email: authCode.user.email,
      role: authCode.user.role,
      name: authCode.user.name,
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as any,
    });

    res.status(200).json(
      sendSuccess('External login successful', {
        user: authCode.user,
        token,
      })
    );
  } catch (error) {
    next(error);
  }
};

const OTP_EXPIRY_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const RESET_TOKEN_EXPIRY_MINUTES = 15;

const hashValue = (value: string) =>
  crypto.createHash('sha256').update(value).digest('hex');

const safeHashEqual = (a: string, b: string) => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

export const sendForgotPasswordOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const input = forgotPasswordSendOtpSchema.parse(req.body);
    const email = input.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      const error: any = new Error('No account found with this email address');
      error.status = 404;
      throw error;
    }

    const existingOtp = await prisma.passwordResetOtp.findUnique({
      where: { email },
    });

    const now = new Date();
    if (existingOtp) {
      const elapsedSeconds = Math.floor(
        (now.getTime() - existingOtp.lastSentAt.getTime()) / 1000
      );
      if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
        const error: any = new Error(
          `Please wait ${waitSeconds} seconds before requesting a new OTP`
        );
        error.status = 429;
        throw error;
      }
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = hashValue(otp);
    const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.passwordResetOtp.upsert({
      where: { email },
      create: {
        email,
        otpHash,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
      },
      update: {
        otpHash,
        resetTokenHash: null,
        attempts: 0,
        lastSentAt: now,
        expiresAt,
        verifiedAt: null,
        resetExpiresAt: null,
      },
    });

    await sendPasswordResetOtpEmail(email, otp, user.name);

    res.status(200).json(
      sendSuccess('A 6-digit OTP has been sent to your email address', {
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      })
    );
  } catch (error) {
    next(error);
  }
};

export const verifyForgotPasswordOtp = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const input = forgotPasswordVerifyOtpSchema.parse(req.body);
    const email = input.email.trim().toLowerCase();

    const record = await prisma.passwordResetOtp.findUnique({
      where: { email },
    });

    if (!record) {
      const error: any = new Error(
        'No OTP request found for this email. Please request a new OTP.'
      );
      error.status = 400;
      throw error;
    }

    const now = new Date();
    if (record.expiresAt <= now) {
      const error: any = new Error('OTP has expired. Please request a new OTP.');
      error.status = 400;
      throw error;
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      const error: any = new Error(
        'Maximum OTP verification attempts exceeded. Please request a new OTP.'
      );
      error.status = 429;
      throw error;
    }

    const submittedHash = hashValue(input.otp.trim());
    if (!safeHashEqual(submittedHash, record.otpHash)) {
      const nextAttempts = record.attempts + 1;
      await prisma.passwordResetOtp.update({
        where: { email },
        data: { attempts: nextAttempts },
      });

      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      const error: any = new Error(
        remaining > 0
          ? `Invalid OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Maximum OTP verification attempts exceeded. Please request a new OTP.'
      );
      error.status = remaining > 0 ? 400 : 429;
      throw error;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = hashValue(resetToken);
    const resetExpiresAt = new Date(
      now.getTime() + RESET_TOKEN_EXPIRY_MINUTES * 60 * 1000
    );

    await prisma.passwordResetOtp.update({
      where: { email },
      data: {
        resetTokenHash,
        verifiedAt: now,
        resetExpiresAt,
      },
    });

    res.status(200).json(
      sendSuccess('OTP verified successfully. You can now set a new password.', {
        resetToken,
      })
    );
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const input = forgotPasswordResetSchema.parse(req.body);
    const email = input.email.trim().toLowerCase();

    const record = await prisma.passwordResetOtp.findUnique({
      where: { email },
    });

    const now = new Date();
    if (
      !record ||
      !record.verifiedAt ||
      !record.resetTokenHash ||
      !record.resetExpiresAt ||
      record.resetExpiresAt <= now
    ) {
      const error: any = new Error(
        'OTP verification has expired or is invalid. Please request a new OTP.'
      );
      error.status = 400;
      throw error;
    }

    const submittedTokenHash = hashValue(input.resetToken);
    if (!safeHashEqual(submittedTokenHash, record.resetTokenHash)) {
      const error: any = new Error(
        'Invalid verification token. Please verify your OTP again.'
      );
      error.status = 400;
      throw error;
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (!user) {
      const error: any = new Error('Account not found');
      error.status = 404;
      throw error;
    }

    const hashedPassword = await bcrypt.hash(input.newPassword, 10);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword },
      }),
      prisma.passwordResetOtp.delete({
        where: { email },
      }),
    ]);

    res.status(200).json(
      sendSuccess('Password has been reset successfully. You can now log in.')
    );
  } catch (error) {
    next(error);
  }
};

