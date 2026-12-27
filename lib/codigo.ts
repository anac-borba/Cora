import crypto from 'crypto';
import { cifrar, decifrar } from './cifra';
import { cmd, kv } from './kv';

const KEY = 'cora:codigo', ULTIMO = 'cora:codigo:ultimo';
const PASSO = 30;
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(b: Buffer): string {
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) || []).map((g) => LETRAS[parseInt(g.padEnd(5, '0'), 2)]).join('');
}
function deBase32(s: string): Buffer {
  const bits = Array.from(s, (c) => LETRAS.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) || []).map((x) => parseInt(x, 2)));
}

/** TOTP da RFC 6238: SHA-1, 6 dígitos, 30 segundos. */
export function codigoEm(segredo: string, passo: number): string {
  const n = Buffer.alloc(8);
  n.writeBigUInt64BE(BigInt(passo));
  const h = crypto.createHmac('sha1', deBase32(segredo)).update(n).digest(), i = h[19]! & 15;
  return String((h.readUInt32BE(i) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export const passoDe = (ms: number): number => Math.floor(ms / 1000 / PASSO);

export function passoCerto(segredo: string, codigo: string, agora = Date.now()): number | null {
  if (!/^\d{6}$/.test(codigo)) return null;
  let achado: number | null = null;
  for (const p of [passoDe(agora) - 1, passoDe(agora), passoDe(agora) + 1]) {
    if (crypto.timingSafeEqual(Buffer.from(codigoEm(segredo, p)), Buffer.from(codigo))) achado = p;
  }
  return achado;
}

export const novoSegredo = (): string => base32(crypto.randomBytes(20));
export const disponivel = (): boolean => !!kv();

/** Devolve o segredo se o código está ligado. Lança erro se não der para saber, e aí ninguém entra só com a senha. */
export async function segredoLigado(): Promise<string | null> {
  const c = kv();
  if (!c || process.env.CODIGO_DESLIGADO === '1') return null;
  const v = (await cmd(c, ['GET', KEY])).result;
  return v ? decifrar(String(v), 'codigo') : null;
}

const USAR = `
if tonumber(ARGV[1]) <= tonumber(redis.call('GET', KEYS[1]) or '0') then return 0 end
redis.call('SET', KEYS[1], ARGV[1])
return 1`;

/** Cada código vale uma vez só. */
export async function codigoServe(segredo: string, codigo: string): Promise<boolean> {
  const p = passoCerto(segredo, codigo), c = kv();
  if (p === null || !c) return false;
  return Number((await cmd(c, ['EVAL', USAR, 1, ULTIMO, p])).result) === 1;
}

export async function ligar(segredo: string): Promise<boolean> {
  return (await cmd(kv()!, ['SET', KEY, cifrar(segredo, 'codigo'), 'NX'])).result === 'OK';
}
export async function desligar(): Promise<void> { await cmd(kv()!, ['DEL', KEY]); }
