import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { signupSchema, loginSchema } from '../validators/auth.validator';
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
        role: input.role,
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

