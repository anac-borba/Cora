import crypto from 'crypto';
import { Readable } from 'stream';
import type { Req, Res } from '../lib/types';

export const HOST = 'lumiere.test';
export const ORIGIN = 'https://' + HOST;
export const PASSWORD = 'senha-de-teste';

export function setEnv(): void {
  process.env.APP_PASSWORD = PASSWORD;
  process.env.SESSION_SECRET = 'x'.repeat(48);
  process.env.DEMO = '1';
  for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) delete process.env[k];
}

type Handler = (req: Req, res: Res) => Promise<void>;
export interface Reply { status: number; json: any; cookies: string[]; headers: Record<string, unknown> }

// Chama uma função da API como a Vercel chamaria, sem abrir porta de rede.
export async function call(h: Handler, method: string, opts: { body?: unknown; headers?: Record<string, string>; url?: string } = {}): Promise<Reply> {
  const req = Readable.from(opts.body === undefined ? [] : [Buffer.from(JSON.stringify(opts.body))]) as unknown as Req;
  Object.assign(req, { method, url: opts.url || '/', headers: { host: HOST, origin: ORIGIN, 'x-forwarded-for': '10.0.0.1', ...opts.headers } });
  const headers: Record<string, unknown> = {};
  let text = '';
  const res = { statusCode: 200, setHeader: (k: string, v: unknown) => { headers[k.toLowerCase()] = v; }, end: (b?: string) => { text = b || ''; } };
  await h(req, res as unknown as Res);
  const c = headers['set-cookie'];
  return { status: res.statusCode, json: text ? JSON.parse(text) : null, cookies: c ? [String(c)] : [], headers };
}
export const cookiePair = (r: Reply): string => r.cookies[0]!.split(';')[0]!;

/* ---- Autenticador falso: faz o papel do Face ID ---- */

function cbor(v: unknown): Buffer {
  const head = (major: number, n: number) => (n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]));
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...Array.from(v).flatMap(([k, x]) => [cbor(k), cbor(x)])]);
  throw new Error('tipo');
}
const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest();

export class FakeDevice {
  private keys = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  readonly id = crypto.randomBytes(32);

  private authData(flags: number, rpId: string, extra = Buffer.alloc(0)) {
    return Buffer.concat([sha(rpId), Buffer.from([flags, 0, 0, 0, 1]), extra]);
  }
  private client(type: string, challenge: string, origin: string) {
    return Buffer.from(JSON.stringify({ type, challenge, origin }));
  }
  register(challenge: string, o: { origin?: string; rpId?: string; flags?: number } = {}) {
    const j = this.keys.publicKey.export({ format: 'jwk' });
    const cose = cbor(new Map<number, unknown>([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(j.x!, 'base64url')], [-3, Buffer.from(j.y!, 'base64url')]]));
    const cred = Buffer.concat([Buffer.alloc(16), Buffer.from([0, this.id.length]), this.id, cose]);
    const att = cbor(new Map<string, unknown>([['fmt', 'none'], ['attStmt', new Map()], ['authData', this.authData(o.flags ?? 0x45, o.rpId ?? HOST, cred)]]));
    return { attestationObject: att.toString('base64url'), clientDataJSON: this.client('webauthn.create', challenge, o.origin ?? ORIGIN).toString('base64url') };
  }
  assert(challenge: string, o: { origin?: string; rpId?: string; flags?: number; type?: string } = {}) {
    const cd = this.client(o.type ?? 'webauthn.get', challenge, o.origin ?? ORIGIN);
    const ad = this.authData(o.flags ?? 0x05, o.rpId ?? HOST);
    const signature = crypto.sign('sha256', Buffer.concat([ad, sha(cd)]), this.keys.privateKey);
    return { id: this.id.toString('base64url'), clientDataJSON: cd.toString('base64url'), authenticatorData: ad.toString('base64url'), signature: signature.toString('base64url') };
  }
}
