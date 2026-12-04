import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { MEDICAL_DISCLAIMER } from '@evalyzer/shared';
import { prisma } from './lib/prisma.js';
import { recordApiLatency } from './lib/metrics.js';
import { authRouter } from './routes/auth.js';
import { aiRouter } from './routes/ai.js';
import { catalogRouter } from './routes/catalog.js';
import { recommendationsRouter } from './routes/recommendations.js';
import { consumerRouter } from './routes/consumer.js';
import { pharmacyRouter } from './routes/pharmacy.js';
import { adminRouter } from './routes/admin.js';
import { analyticsRouter } from './routes/analytics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, callback) => {
        const allowLocalhost = process.env.NODE_ENV !== 'production' || process.env.ALLOW_LOCALHOST_CORS === 'true';
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (allowLocalhost && /^http:\/\/localhost:\d+$/.test(origin)) ||
          /^https:\/\/[a-z0-9-]+\.omar-nail774\.workers\.dev$/.test(origin)
        ) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin '${origin}' not allowed by CORS policy`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '6mb' }));
  app.use('/products', express.static(path.resolve(__dirname, '../../consumer/public/products'), { maxAge: '1d', etag: true }));

  app.use('/api', (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;
      recordApiLatency(elapsedMs);
    });
    next();
  });

  app.use(
    '/api',
    rateLimit({
      windowMs: 60 * 1000,
      max: 240,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'test' || process.env.DISABLE_STRICT_AUTH_LIMIT === 'true' ? 300 : 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again shortly.' },
  });

  app.use('/api/auth/login', authRateLimiter);
  app.use('/api/auth/phone-otp/request', authRateLimiter);
  app.use('/api/auth/phone-login', authRateLimiter);
  app.use('/api/auth/forgot-password', authRateLimiter);
  app.use('/api/auth/reset-password', authRateLimiter);

  const healthHandler = async (_req: express.Request, res: express.Response) => {
    let db: 'connected' | 'disconnected' = 'connected';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'disconnected';
    }
    const healthy = db === 'connected';
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      db,
      service: 'Evalyzer API Server',
      version: '2.2.0',
      uptimeSec: Math.floor(process.uptime()),
      disclaimer: MEDICAL_DISCLAIMER,
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api/auth', authRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/catalog', catalogRouter);
  app.use('/api/recommendations', recommendationsRouter);
  app.use('/api/consumer', consumerRouter);
  app.use('/api/pharmacy', pharmacyRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API route not found', path: req.originalUrl });
  });

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.message?.includes('CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON payload' });
      return;
    }
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload too large' });
      return;
    }
    console.error('Unhandled API Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
