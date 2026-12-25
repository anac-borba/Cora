import crypto from 'crypto';
import { send, readJson, sameOrigin, clientIp } from '../lib/http';
import { configOk, createToken, sessionCookie } from '../lib/session';
import { lockedFor, registerFail, clearFails } from '../lib/ratelimit';
import { nomeDe } from '../lib/acesso';
import { avisar } from '../lib/aviso';
import type { Req, Res } from '../lib/types';

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });

  const cfg = configOk();
  if (!cfg.ok) return send(res, 500, { error: 'config', missing: cfg.missing });

  const ip = clientIp(req);
  const wait = await lockedFor(ip);
  if (wait > 0) return send(res, 429, { error: 'locked', retryInSec: wait });

  let body;
  try { body = await readJson(req, 2048); } catch (e) { return send(res, 413, { error: 'too_large' }); }
  const pw = body && typeof body.password === 'string' ? body.password : '';

  const a = crypto.createHash('sha256').update(pw).digest();
  const b = crypto.createHash('sha256').update(process.env.APP_PASSWORD!).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    if (await registerFail(ip)) await avisar('Bloqueei um acesso depois de 5 senhas erradas (' + nomeDe(req) + ')');
    await new Promise((r) => setTimeout(r, 600));
    return send(res, 401, { error: 'invalid' });
  }

  await clearFails(ip);
  await avisar('Novo acesso com senha (' + nomeDe(req) + ')');
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(createToken(process.env.SESSION_SECRET!), req) });
}
