import crypto from 'crypto';
import type { Req } from './types';

export const COOKIE = 'mg_session';
const MAX_AGE_SEC = 60 * 60 * 24 * 30;

export function configOk(): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!process.env.APP_PASSWORD || process.env.APP_PASSWORD.length < 8) missing.push('APP_PASSWORD (mínimo 8 caracteres)');
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) missing.push('SESSION_SECRET (mínimo 32 caracteres)');
  return { ok: missing.length === 0, missing };
}

export function sign(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createToken(secret: string): string {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + MAX_AGE_SEC * 1000, n: crypto.randomBytes(9).toString('base64url') })).toString('base64url');
  return payload + '.' + sign(payload, secret);
}

export const verifyToken = (token: string | undefined, secret: string | undefined): boolean => lerToken(token, secret) !== null;

export function lerToken(token: string | undefined, secret: string | undefined): { exp: number; iat: number } | null {
  if (!token || !secret) return null;
  const [body, sig, extra] = String(token).split('.');
  if (!body || !sig || extra !== undefined) return null;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const exp = Number(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')).exp);
    return exp > Date.now() ? { exp, iat: exp - MAX_AGE_SEC * 1000 } : null;
  } catch (e) {
    return null;
  }
}

export function parseCookies(header: string | undefined): Record<string, string | undefined> {
  const out: Record<string, string> = {};
  String(header || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) {
      try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch (e) { /* cookie inválido: ignora */ }
    }
  });
  return out;
}

export function sessionCookie(token: string, req: Req, clear?: boolean): string {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
  const parts = [
    COOKIE + '=' + (clear ? '' : token),
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=' + (clear ? 0 : MAX_AGE_SEC)
  ];
  if (!local) parts.push('Secure');
  return parts.join('; ');
}
