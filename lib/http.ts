import type { Req, Res } from './types';

// Respostas JSON sempre sem cache e sem indexação.
export function send(res: Res, status: number, body?: unknown, headers?: Record<string, string>): void {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  Object.entries(headers || {}).forEach(([k, v]) => res.setHeader(k, v));
  if (body === undefined) { res.end(); return; }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export async function readJson(req: Req, limit?: number): Promise<any> {
  const max = limit || 100 * 1024;
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (e) { return null; }
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req as AsyncIterable<Buffer>) {
    size += c.length;
    if (size > max) throw new Error('too_large');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'); } catch (e) { return null; }
}

// Bloqueia pedidos de outros sites (proteção extra além do cookie SameSite=Strict).
export function sameOrigin(req: Req): boolean {
  const origin = req.headers.origin;
  if (origin) {
    try { return new URL(origin).host === req.headers.host; } catch (e) { return false; }
  }
  const site = req.headers['sec-fetch-site'];
  return !site || site === 'same-origin' || site === 'none';
}

export function clientIp(req: Req): string {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0]!.trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}
