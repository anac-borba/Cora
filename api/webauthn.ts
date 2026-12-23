import crypto from 'crypto';
import { send, readJson, sameOrigin, clientIp } from '../lib/http';
import { configOk, createToken, isAuthed, sessionCookie, sign, parseCookies } from '../lib/session';
import { lockedFor, registerFail, clearFails } from '../lib/ratelimit';
import { kv, cmd } from '../lib/kv';
import { parseRegistration, verifyAssertion, type StoredKey } from '../lib/webauthn';
import type { Req, Res } from '../lib/types';

const PK_COOKIE = 'mg_pk';
const PK_MAX_AGE = 60 * 60 * 24 * 365; // 1 ano
const CH_TTL_MS = 5 * 60 * 1000;
const used = new Map<string, number>();   // desafios já usados (plano B, na memória da instância)

const secret = () => process.env.SESSION_SECRET!;
const isLocal = (req: Req) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
const hostOf = (req: Req) => String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0]!.trim();
const rpIdOf = (req: Req) => hostOf(req).replace(/:\d+$/, '');
const originOf = (req: Req) => (isLocal(req) ? 'http://' : 'https://') + hostOf(req);

// Cada tipo de token assina com um prefixo próprio. Sem isso, o token do desafio
// (entregue antes da biometria) tinha o mesmo formato da sessão e servia como login.
type Purpose = '' | 'challenge:';

function packSigned(obj: unknown, purpose: Purpose): string {
  const p = Buffer.from(JSON.stringify(obj)).toString('base64url');
  return p + '.' + sign(purpose + p, secret());
}
function unpackSigned(tok: unknown, purpose: Purpose): any {
  const [p, sig, extra] = String(tok || '').split('.');
  if (!p || !sig || extra !== undefined) return null;
  const e = Buffer.from(sign(purpose + p, secret())), g = Buffer.from(sig);
  if (e.length !== g.length || !crypto.timingSafeEqual(e, g)) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch (x) { return null; }
}
function newChallenge(kind: 'reg' | 'auth') {
  const c = crypto.randomBytes(32).toString('base64url');
  return { challenge: c, token: packSigned({ k: kind, c, exp: Date.now() + CH_TTL_MS }, 'challenge:') };
}
// Cada desafio vale uma vez só. Com Redis, SET NX garante isso entre instâncias da função;
// sem Redis (ou se ele falhar), vale só dentro da instância, como antes.
async function takeChallenge(token: unknown, kind: 'reg' | 'auth'): Promise<string | null> {
  const o = unpackSigned(token, 'challenge:');
  if (!o || o.k !== kind || !(o.exp > Date.now())) return null;
  const c = kv();
  if (c) {
    try {
      const r = await cmd(c, ['SET', 'lumiere:ch:' + o.c, '1', 'NX', 'EX', Math.ceil(CH_TTL_MS / 1000) + 60]);
      return r.result === 'OK' ? o.c : null;
    } catch (e) { /* Redis fora do ar: cai para a memória */ }
  }
  if (used.has(o.c)) return null;
  used.set(o.c, o.exp);
  for (const [k, v] of used) if (v < Date.now()) used.delete(k);
  return o.c;
}
function pkCookie(value: string, req: Req, clear?: boolean): string {
  const parts = [PK_COOKIE + '=' + (clear ? '' : value), 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=' + (clear ? 0 : PK_MAX_AGE)];
  if (!isLocal(req)) parts.push('Secure');
  return parts.join('; ');
}
function storedKey(req: Req): StoredKey | null {
  const o = unpackSigned(parseCookies(req.headers.cookie)[PK_COOKIE], '');
  return o && o.id && o.jwk ? o : null;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const cfg = configOk();
  if (!cfg.ok) return send(res, 500, { error: 'config' });

  // Este aparelho já tem Face ID ativado?
  if (req.method === 'GET') return send(res, 200, { enabled: !!storedKey(req) });
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });

  let body;
  try { body = await readJson(req, 8 * 1024); } catch (e) { return send(res, 413, { error: 'too_large' }); }
  if (!body || typeof body.step !== 'string') return send(res, 400, { error: 'bad_request' });
  const rpId = rpIdOf(req), origin = originOf(req);

  try {
    if (body.step === 'reg-options') {
      if (!isAuthed(req)) return send(res, 401, { error: 'auth' });
      const ch = newChallenge('reg');
      return send(res, 200, { token: ch.token, publicKey: {
        challenge: ch.challenge, rp: { name: 'Meus Gastos', id: rpId },
        user: { id: Buffer.from('meus-gastos').toString('base64url'), name: 'meus-gastos', displayName: 'Meus Gastos' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
        timeout: 60000, attestation: 'none'
      } });
    }

    if (body.step === 'reg-verify') {
      if (!isAuthed(req)) return send(res, 401, { error: 'auth' });
      const c = await takeChallenge(body.token, 'reg');
      if (!c) return send(res, 400, { error: 'challenge' });
      const k = parseRegistration(String(body.attestationObject), String(body.clientDataJSON), c, origin, rpId);
      return send(res, 200, { ok: true }, { 'Set-Cookie': pkCookie(packSigned({ id: k.id, jwk: k.jwk }, ''), req) });
    }

    if (body.step === 'auth-options') {
      const k = storedKey(req);
      if (!k) return send(res, 404, { error: 'not_enabled' });
      const ch = newChallenge('auth');
      return send(res, 200, { token: ch.token, publicKey: { challenge: ch.challenge, rpId, allowCredentials: [{ type: 'public-key', id: k.id }], userVerification: 'required', timeout: 60000 } });
    }

    if (body.step === 'auth-verify') {
      const ip = clientIp(req);
      const wait = await lockedFor(ip);
      if (wait > 0) return send(res, 429, { error: 'locked', retryInSec: wait });
      const k = storedKey(req);
      const c = k && await takeChallenge(body.token, 'auth');
      let ok = false;
      if (k && c) {
        try { ok = verifyAssertion({ id: String(body.id), clientDataJSON: String(body.clientDataJSON), authenticatorData: String(body.authenticatorData), signature: String(body.signature) }, k, c, origin, rpId); } catch (e) { ok = false; }
      }
      if (!ok) {
        await registerFail(ip);
        return send(res, 401, { error: 'invalid' });
      }
      await clearFails(ip);
      return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(createToken(secret()), req) });
    }

    if (body.step === 'remove') {
      if (!isAuthed(req)) return send(res, 401, { error: 'auth' });
      return send(res, 200, { ok: true }, { 'Set-Cookie': pkCookie('', req, true) });
    }
  } catch (e) {
    return send(res, 400, { error: 'invalid' });
  }
  return send(res, 400, { error: 'bad_request' });
}
