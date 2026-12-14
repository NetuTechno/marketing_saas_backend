import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorMiddleware } from './middleware/error.middleware';
import { notFoundMiddleware } from './middleware/not-found.middleware';
import { sendSuccess } from './utils/api-response';

import { authRoutes } from './routes/auth.routes';
import { orderRoutes } from './routes/order.routes';
import { importRoutes } from './routes/import.routes';
import { adminRoutes } from './routes/admin.routes';

const app = express();

const VERCEL_FRONTEND_ORIGIN_REGEX =
  /^https:\/\/marketing-saas-frontend(-[a-zA-Z0-9-]+)*\.vercel\.app$/;

function isAllowedOrigin(origin: string): boolean {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const extraOrigins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins = [
    env.FRONTEND_URL,
    env.ORDEROS_FRONTEND_URL,
    'http://localhost:3000',
    'http://localhost:3001',
    'https://marketing-saas-frontend-alpha.vercel.app',
    'https://netuorderos.io',
    'https://www.netuorderos.io',
    ...extraOrigins,
  ]
    .filter(Boolean)
    .map((o) => o!.replace(/\/+$/, ''));

  return (
    allowedOrigins.includes(normalizedOrigin) ||
    VERCEL_FRONTEND_ORIGIN_REGEX.test(normalizedOrigin)
  );
}

// Security and utility middlewares
app.use(helmet());
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '250mb' }));
app.use(express.urlencoded({ extended: true, limit: '250mb' }));
app.use(morgan('dev'));

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.json(sendSuccess('Marketing SaaS API is running'));
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/import', importRoutes);
app.use('/api/v1/admin', adminRoutes);

// Error Handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
