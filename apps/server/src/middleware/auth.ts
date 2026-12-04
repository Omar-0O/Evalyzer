import crypto from 'node:crypto';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';

export const DEV_FALLBACK_SECRET = 'evalyzer-eva-clinical-luxury-super-secret-jwt-key-2026';

export function assertValidProductionSecret(secret = process.env.JWT_SECRET, nodeEnv = process.env.NODE_ENV): void {
  if (nodeEnv === 'production') {
    const trimmed = secret?.trim() || '';
    if (!trimmed || trimmed === DEV_FALLBACK_SECRET || trimmed.length < 32) {
      throw new Error('JWT_SECRET must be set to a strong secret (>= 32 chars, not the dev default) in production');
    }
  }
}

assertValidProductionSecret();
const JWT_SECRET = process.env.JWT_SECRET?.trim() || DEV_FALLBACK_SECRET;

export interface AuthUserPayload {
  userId: string;
  email: string;
  role: string;
  name: string;
  pharmacyId?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
    }
  }
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function signToken(payload: AuthUserPayload, expiresIn = '24h'): string {
  return jwt.sign({ ...payload, tokenType: 'access' }, JWT_SECRET, {
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(userId: string): string {
  return jwt.sign(
    { userId, tokenType: 'refresh', jti: crypto.randomUUID() },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
}

export async function issueRefreshToken(userId: string): Promise<string> {
  const raw = signRefreshToken(userId);
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });
  return raw;
}

export function verifyToken(token: string): AuthUserPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    if (!decoded || decoded.tokenType === 'refresh' || !decoded.userId) {
      return null;
    }
    return decoded as AuthUserPayload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): { userId: string } | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    if (decoded?.tokenType !== 'refresh' || !decoded?.userId) return null;
    return { userId: decoded.userId };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const payload = verifyToken(header.slice(7));
    if (payload) {
      const dbUser = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (dbUser && dbUser.status === 'ACTIVE') {
        req.user = {
          userId: dbUser.id,
          email: dbUser.email,
          role: dbUser.role,
          name: dbUser.name,
          pharmacyId: dbUser.pharmacyId,
        };
      }
    }
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const payload = verifyToken(header.slice(7));
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Live DB verification for real-time role & account suspension enforcement
  const dbUser = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!dbUser) {
    res.status(401).json({ error: 'User account no longer exists' });
    return;
  }
  if (dbUser.status !== 'ACTIVE') {
    res.status(403).json({ error: `Account is ${dbUser.status.toLowerCase()}. Access denied.` });
    return;
  }

  req.user = {
    userId: dbUser.id,
    email: dbUser.email,
    role: dbUser.role,
    name: dbUser.name,
    pharmacyId: dbUser.pharmacyId,
  };
  next();
}

export function requireRoles(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Forbidden: role '${req.user.role}' is not authorized. Required: ${roles.join(' or ')}`,
      });
      return;
    }
    next();
  };
}

export async function recordAuditLog(params: {
  adminId?: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        adminId: params.adminId,
        adminEmail: params.adminEmail,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        details: params.details,
        ipAddress: params.ipAddress || '127.0.0.1',
      },
    });
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
