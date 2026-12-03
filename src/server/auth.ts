import type { Request, Response, NextFunction } from 'express';
import { isAuthorizedAdminEmail, verifyAdminToken, type AdminTokenPayload } from './security.ts';

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Administrator authentication required.' });
  }
  const payload = verifyAdminToken(token);
  if (!payload || payload.role !== 'admin' || !isAuthorizedAdminEmail(payload.email)) {
    return res.status(403).json({ error: 'Invalid, expired, or unauthorized administrator session.' });
  }
  req.admin = payload;
  return next();
}
