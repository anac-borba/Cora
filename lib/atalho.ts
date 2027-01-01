import crypto from 'crypto';
import { cifrado, cifrar, decifrar } from './cifra';
import { cmd, type Kv } from './kv';

const CHAVE = 'cora:atalho', STORE = 'meus-gastos:store:v1', REV = 'meus-gastos:store:rev';
export const MAX_HORA = 30;
const resumo = (s: string): string => crypto.createHash('sha256').update('atalho:' + s).digest('base64url');

export async function criar(c: Kv): Promise<string> {
  const k = crypto.randomBytes(24).toString('base64url');
  await cmd(c, ['SET', CHAVE, resumo(k)]);
  return k;
}
export const apagar = async (c: Kv): Promise<void> => { await cmd(c, ['DEL', CHAVE]); };
export const existe = async (c: Kv): Promise<boolean> => !!(await cmd(c, ['EXISTS', CHAVE])).result;
export async function vale(c: Kv, k: string): Promise<boolean> {
  const g = (await cmd(c, ['GET', CHAVE])).result;
  if (!g) return false;
  const a = Buffer.from(String(g)), b = Buffer.from(resumo(k));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const ERROS = (ip: string): string => 'cora:rl:atalho:erro:' + ip, MAX_ERROS = 10;
export const preso = async (c: Kv, ip: string): Promise<boolean> => Number((await cmd(c, ['GET', ERROS(ip)])).result || 0) >= MAX_ERROS;
export async function errou(c: Kv, ip: string): Promise<void> {
  if (Number((await cmd(c, ['INCR', ERROS(ip)])).result) === 1) await cmd(c, ['EXPIRE', ERROS(ip), 3600]);
}
export async function cabe(c: Kv): Promise<boolean> {
  const k = 'cora:rl:atalho:' + Math.floor(Date.now() / 3600_000), n = Number((await cmd(c, ['INCR', k])).result);
  if (n === 1) await cmd(c, ['EXPIRE', k, 3600]);
  return n <= MAX_HORA;
}

const SOMAR = `
local rev = redis.call('GET', KEYS[2]) or '0'
if ARGV[1] ~= rev then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
redis.call('INCR', KEYS[2])
return 1`;
/** Põe lançamentos no fim da lista guardada, sem apagar o que outro aparelho salvar ao mesmo tempo. */
export async function lancar(c: Kv, novos: object[]): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    const [txt, rev] = (await cmd(c, ['MGET', STORE, REV])).result as Array<string | null>;
    const s = txt ? JSON.parse(cifrado(txt) ? decifrar(txt, 'store') : txt) : {};
    s.manual = [...(Array.isArray(s.manual) ? s.manual : []), ...novos];
    if ((await cmd(c, ['EVAL', SOMAR, 2, STORE, REV, rev || '0', cifrar(JSON.stringify(s), 'store')])).result === 1) return true;
  }
  return false;
}
