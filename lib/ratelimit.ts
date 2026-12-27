import { kv, cmd } from './kv';

export const MAX_FAILS = 5;
export const LOCK_SEC = 15 * 60;

const mem = new Map<string, { n: number; until: number }>();
const key = (ip: string) => 'cora:rl:auth:' + ip;

/** Segundos que faltam para liberar este IP (0 = liberado). */
export async function lockedFor(ip: string): Promise<number> {
  const c = kv();
  if (c) {
    try {
      const n = Number((await cmd(c, ['GET', key(ip)])).result || 0);
      if (n < MAX_FAILS) return 0;
      return Math.max(1, Number((await cmd(c, ['TTL', key(ip)])).result) || LOCK_SEC);
    } catch (e) { /* Redis fora do ar: cai para a memória */ }
  }
  const rec = mem.get(ip);
  return rec && rec.until > Date.now() ? Math.ceil((rec.until - Date.now()) / 1000) : 0;
}

/** Conta um erro e diz se foi ele que bloqueou o IP. */
export async function registerFail(ip: string): Promise<boolean> {
  const c = kv();
  if (c) {
    try {
      const n = Number((await cmd(c, ['INCR', key(ip)])).result);
      if (n === 1 || n >= MAX_FAILS) await cmd(c, ['EXPIRE', key(ip), LOCK_SEC]);
      return n === MAX_FAILS;
    } catch (e) { /* cai para a memória */ }
  }
  const rec = mem.get(ip) || { n: 0, until: 0 };
  rec.n += 1;
  const bloqueou = rec.n >= MAX_FAILS;
  if (bloqueou) { rec.until = Date.now() + LOCK_SEC * 1000; rec.n = 0; }
  mem.set(ip, rec);
  return bloqueou;
}

const GERAL = 'cora:rl:geral';
export const MAX_GERAL = 30;
const GERAL_SEC = 60 * 60;
let geral = { n: 0, ate: 0 };

/** Segundos até liberar a entrada com senha, somando os erros de todos os endereços. */
export async function geralPreso(): Promise<number> {
  const c = kv();
  if (c) {
    try {
      if (Number((await cmd(c, ['GET', GERAL])).result || 0) < MAX_GERAL) return 0;
      const t = Number((await cmd(c, ['TTL', GERAL])).result);
      if (t === -1) await cmd(c, ['EXPIRE', GERAL, GERAL_SEC]);
      return t > 0 ? t : 1;
    } catch (e) { /* Redis fora do ar: cai para a memória */ }
  }
  return geral.n >= MAX_GERAL && geral.ate > Date.now() ? Math.ceil((geral.ate - Date.now()) / 1000) : 0;
}

export async function registrarGeral(): Promise<boolean> {
  const c = kv();
  if (c) {
    try {
      const n = Number((await cmd(c, ['INCR', GERAL])).result);
      if (n === 1) await cmd(c, ['EXPIRE', GERAL, GERAL_SEC]);
      return n === MAX_GERAL;
    } catch (e) { /* cai para a memória */ }
  }
  if (geral.ate < Date.now()) geral = { n: 0, ate: Date.now() + GERAL_SEC * 1000 };
  geral.n += 1;
  return geral.n === MAX_GERAL;
}

export async function clearFails(ip: string): Promise<void> {
  mem.delete(ip);
  const c = kv();
  if (c) { try { await cmd(c, ['DEL', key(ip)]); } catch (e) { /* ignorado */ } }
}
