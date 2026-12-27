import crypto from 'crypto';
import type { Req } from './types';
import { cmd, kv } from './kv';
import { configOk, COOKIE, lerToken, parseCookies, sign } from './session';
import type { StoredKey } from './webauthn';

export const PK_COOKIE = 'mg_pk';
const H = 'cora:acesso';
const REVER_MS = 60 * 1000;
export const INATIVO_MS = 15 * 60 * 1000;

export type Passkey = StoredKey & { t?: number };
export interface Aparelho { id: string; nome: string; visto: number; exp: number; pk?: string; travada?: boolean }
interface Corte { t: number; id: string; pk: string | null }

const idDe = (token: string): string => crypto.createHash('sha256').update('sessao:' + token).digest('base64url').slice(0, 22);
const ler = <T>(v: unknown): T | null => { try { return v ? JSON.parse(String(v)) as T : null; } catch (e) { return null; } };

/** Nome curto do aparelho, tirado do navegador. É só para reconhecer na lista, não serve de prova. */
export function nomeDe(req: Req): string {
  const ua = String(req.headers['user-agent'] || '');
  const onde = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Aparelho desconhecido';
  const com = /Edg\//.test(ua) ? 'Edge' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /AppleWebKit/.test(ua) ? 'Safari' : '';
  return com ? onde + ' · ' + com : onde;
}

export function passkeyDe(req: Req): Passkey | null {
  const [p, sig, extra] = String(parseCookies(req.headers.cookie)[PK_COOKIE] || '').split('.');
  if (!p || !sig || extra !== undefined) return null;
  const e = Buffer.from(sign(p, process.env.SESSION_SECRET!)), g = Buffer.from(sig);
  if (e.length !== g.length || !crypto.timingSafeEqual(e, g)) return null;
  const o = ler<Passkey>(Buffer.from(p, 'base64url').toString('utf8'));
  return o && o.id && o.jwk ? o : null;
}

/** Devolve o id da sessão, ou null se ela não vale, venceu ou foi encerrada de outro aparelho. */
export async function sessaoAtiva(req: Req): Promise<string | null> {
  if (!configOk().ok) return null;
  const token = parseCookies(req.headers.cookie)[COOKIE];
  const s = lerToken(token, process.env.SESSION_SECRET);
  if (!s) return null;
  const id = idDe(token!), c = kv();
  if (!c) return id;
  try {
    const [fim, corteTxt, eu] = (await cmd(c, ['HMGET', H, 'x:' + id, 'corte', 's:' + id])).result as Array<string | null>;
    const corte = ler<Corte>(corteTxt);
    if (fim || (corte && corte.id !== id && s.iat <= corte.t)) return null;
    const antes = ler<Aparelho>(eu);
    if (antes?.travada || Date.now() - (antes?.visto ?? s.iat) > INATIVO_MS) return null;
    const pk = passkeyDe(req)?.id || antes?.pk;
    if (!antes || Date.now() - antes.visto > REVER_MS || antes.pk !== pk) {
      await cmd(c, ['HSET', H, 's:' + id, JSON.stringify({ id, nome: nomeDe(req), visto: Date.now(), exp: s.exp, pk } satisfies Aparelho)]);
    }
  } catch (e) { return id; }
  return id;
}

export async function passkeyVale(k: Passkey): Promise<boolean> {
  const c = kv();
  if (!c) return true;
  try {
    const [fim, corteTxt] = (await cmd(c, ['HMGET', H, 'p:' + k.id, 'corte'])).result as Array<string | null>;
    const corte = ler<Corte>(corteTxt);
    return !fim && !(corte && corte.pk !== k.id && (k.t || 0) <= corte.t);
  } catch (e) { return true; }
}

export async function listar(): Promise<Aparelho[] | null> {
  const c = kv();
  if (!c) return null;
  const tudo = (await cmd(c, ['HGETALL', H])).result as string[], vivos: Aparelho[] = [], velhos: string[] = [];
  const mapa = new Map<string, string>();
  for (let i = 0; i < tudo.length; i += 2) mapa.set(tudo[i]!, tudo[i + 1]!);
  for (const [k, v] of mapa) {
    if (k.startsWith('x:') && Number(v) < Date.now()) velhos.push(k);
    if (!k.startsWith('s:')) continue;
    const a = ler<Aparelho>(v);
    if (!a || a.exp < Date.now() || mapa.has('x:' + a.id)) velhos.push(k); else vivos.push(a);
  }
  vivos.sort((a, b) => b.visto - a.visto);
  const paradas = vivos.filter((a, i) => Date.now() - a.visto > INATIVO_MS && (!a.pk || vivos.findIndex((x) => x.pk === a.pk) < i));
  velhos.push(...paradas.map((a) => 's:' + a.id));
  if (velhos.length) await cmd(c, ['HDEL', H, ...velhos]);
  return vivos.filter((a) => !paradas.includes(a));
}

/** Encerra a sessão. Com `passkey`, o Face ID daquele aparelho também deixa de valer. */
export async function encerrar(id: string, passkey: boolean): Promise<boolean> {
  const c = kv();
  if (!c) return false;
  const a = ler<Aparelho>((await cmd(c, ['HGET', H, 's:' + id])).result);
  if (!a) return false;
  await cmd(c, ['HSET', H, 'x:' + id, a.exp, ...(passkey && a.pk ? ['p:' + a.pk, Date.now()] : [])]);
  await cmd(c, ['HDEL', H, 's:' + id]);
  return true;
}

/** Sessão parada: deixa de valer, mas o aparelho continua na lista para dar para desligar o Face ID dele. */
export async function travar(id: string): Promise<void> {
  const c = kv();
  if (!c) return;
  const a = ler<Aparelho>((await cmd(c, ['HGET', H, 's:' + id])).result);
  if (a) await cmd(c, ['HSET', H, 's:' + id, JSON.stringify({ ...a, travada: true } satisfies Aparelho)]);
}

export async function encerrarPasskey(id: string): Promise<void> {
  const c = kv();
  if (c) { try { await cmd(c, ['HSET', H, 'p:' + id, Date.now()]); } catch (e) { return; } }
}

/** Derruba todos menos este, inclusive sessões antigas que ainda não apareceram na lista. */
export async function encerrarOutros(id: string, pk: string | null): Promise<boolean> {
  const c = kv();
  if (!c) return false;
  await cmd(c, ['HSET', H, 'corte', JSON.stringify({ t: Date.now(), id, pk } satisfies Corte)]);
  const outros = ((await cmd(c, ['HKEYS', H])).result as string[]).filter((k) => k.startsWith('s:') && k !== 's:' + id);
  if (outros.length) await cmd(c, ['HDEL', H, ...outros]);
  return true;
}
