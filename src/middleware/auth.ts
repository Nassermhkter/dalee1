import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq, sql } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { administrators } from '../db/schema.ts';

export interface AdminRecord {
  id: number;
  firebaseUid: string | null;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  customAdminId?: number;
  customAdminEmail?: string;
  adminUser?: AdminRecord;
}

// Ephemeral fallback secret per server lifecycle when ADMIN_SESSION_SECRET env is not set
const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || IN_MEMORY_SESSION_SECRET;
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface CustomTokenPayload {
  sub: number;
  email: string;
  exp: number;
}

export function createCustomAdminToken(adminId: number, email: string): string {
  const payload: CustomTokenPayload = {
    sub: adminId,
    email,
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `v1.${payloadB64}.${sigB64}`;
}

export function verifyCustomAdminToken(token: string): CustomTokenPayload | null {
  if (!token.startsWith('v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeStringEqual(sigB64, expectedSig)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as CustomTokenPayload;
    if (
      typeof decoded.sub !== 'number' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.exp !== 'number'
    ) {
      return null;
    }
    if (decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

async function resolveTokenOnRequest(req: AuthRequest, token: string): Promise<boolean> {
  if (token.startsWith('v1.')) {
    const payload = verifyCustomAdminToken(token);
    if (!payload) return false;
    req.customAdminId = payload.sub;
    req.customAdminEmail = payload.email;
    return true;
  }

  const decodedToken = await adminAuth.verifyIdToken(token);
  req.user = decodedToken;
  return true;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'غير مصرح: رمز المصادقة مفقود' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const valid = await resolveTokenOnRequest(req, token);
    if (!valid) {
      return res.status(401).json({ error: 'غير مصرح: رمز المصادقة غير صالح أو منتهي الصلاحية' });
    }
    next();
  } catch (error) {
    console.error('Auth token verification error:', error);
    return res.status(401).json({ error: 'غير مصرح: رمز المصادقة غير صالح أو منتهي الصلاحية' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    try {
      await resolveTokenOnRequest(req, token);
    } catch {
      // Ignore invalid optional token
    }
  }
  next();
};

export const findActiveAdminById = async (adminId: number): Promise<AdminRecord | null> => {
  try {
    const rows = await db
      .select({
        id: administrators.id,
        firebaseUid: administrators.firebaseUid,
        fullName: administrators.fullName,
        email: administrators.email,
        role: administrators.role,
        isActive: administrators.isActive,
      })
      .from(administrators)
      .where(eq(administrators.id, adminId))
      .limit(1);

    if (rows.length === 0) return null;
    return rows[0].isActive ? rows[0] : null;
  } catch (error) {
    console.error('Database error finding admin by id:', error);
    throw new Error('تعذر التحقق من صلاحيات الإدارة حالياً', { cause: error });
  }
};

export const findActiveAdmin = async (uid: string, email?: string): Promise<AdminRecord | null> => {
  try {
    const byUid = await db
      .select({
        id: administrators.id,
        firebaseUid: administrators.firebaseUid,
        fullName: administrators.fullName,
        email: administrators.email,
        role: administrators.role,
        isActive: administrators.isActive,
      })
      .from(administrators)
      .where(eq(administrators.firebaseUid, uid))
      .limit(1);

    if (byUid.length > 0) {
      return byUid[0].isActive ? byUid[0] : null;
    }

    if (email) {
      const normalizedEmail = email.trim().toLowerCase();
      const byEmail = await db
        .select({
          id: administrators.id,
          firebaseUid: administrators.firebaseUid,
          fullName: administrators.fullName,
          email: administrators.email,
          role: administrators.role,
          isActive: administrators.isActive,
        })
        .from(administrators)
        .where(sql`LOWER(${administrators.email}) = ${normalizedEmail}`)
        .limit(1);

      if (byEmail.length > 0) {
        if (!byEmail[0].isActive) return null;
        if (!byEmail[0].firebaseUid) {
          await db
            .update(administrators)
            .set({ firebaseUid: uid, updatedAt: new Date() })
            .where(eq(administrators.id, byEmail[0].id));
          byEmail[0].firebaseUid = uid;
        }
        return byEmail[0];
      }
    }

    return null;
  } catch (error) {
    console.error('Database error finding admin:', error);
    throw new Error('تعذر التحقق من صلاحيات الإدارة حالياً', { cause: error });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user && typeof req.customAdminId !== 'number') {
    return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
  }

  try {
    const adminRecord =
      typeof req.customAdminId === 'number'
        ? await findActiveAdminById(req.customAdminId)
        : await findActiveAdmin(req.user!.uid, req.user!.email);

    if (!adminRecord) {
      return res.status(403).json({ error: 'عذراً، هذا الحساب غير مصرح له بالوصول إلى لوحة التحكم' });
    }
    req.adminUser = adminRecord;
    next();
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'خطأ في التحقق من الصلاحيات';
    return res.status(500).json({ error: msg });
  }
};
