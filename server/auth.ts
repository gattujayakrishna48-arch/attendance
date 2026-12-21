import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import db from './db.ts';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  semester_label: string;
  section_label: string;
  department_label: string;
  room_label: string;
  created_at: string;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
  rawToken?: string;
}

function scryptAsync(password: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

// Non-blocking async scrypt so 100+ simultaneous signups/logins never block the Node event loop
export async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return { hash: derived.toString('hex'), salt };
}

export async function verifyPassword(
  password: string,
  storedHash: string,
  salt: string
): Promise<boolean> {
  const derived = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(storedHash, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const insertSessionStmt = db.prepare(
  `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`
);
const deleteSessionStmt = db.prepare(`DELETE FROM sessions WHERE token_hash = ?`);
const lookupSessionStmt = db.prepare(
  `SELECT u.id, u.full_name, u.email, u.semester_label, u.section_label, u.department_label, u.room_label, u.created_at
   FROM sessions s
   JOIN users u ON u.id = s.user_id
   WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
);

export function createSession(userId: number): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  insertSessionStmt.run(tokenHash, userId, expiresAt);
  return rawToken;
}

export function revokeSession(rawToken: string): void {
  const tokenHash = hashSessionToken(rawToken);
  deleteSessionStmt.run(tokenHash);
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const rawToken = header.slice('Bearer '.length).trim();
  if (!rawToken || rawToken.length < 32) {
    res.status(401).json({ error: 'Invalid session token.' });
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  const row = lookupSessionStmt.get(tokenHash) as AuthUser | undefined;

  if (!row) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  req.authUser = row;
  req.rawToken = rawToken;
  next();
}
