// Limite de tentativas erradas de login por IP: 5 erros bloqueiam por 15 minutos.
// Com Redis o contador sobrevive à troca de instância da função; sem Redis (ou se ele falhar),
// usa a memória da instância, que é uma proteção de melhor esforço.
import { kv, cmd } from './kv';

export const MAX_FAILS = 5;
export const LOCK_SEC = 15 * 60;

const mem = new Map<string, { n: number; until: number }>();
const key = (ip: string) => 'lumiere:rl:auth:' + ip;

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

export async function registerFail(ip: string): Promise<void> {
  const c = kv();
  if (c) {
    try {
      const n = Number((await cmd(c, ['INCR', key(ip)])).result);
      if (n === 1 || n >= MAX_FAILS) await cmd(c, ['EXPIRE', key(ip), LOCK_SEC]);
      return;
    } catch (e) { /* cai para a memória */ }
  }
  const rec = mem.get(ip) || { n: 0, until: 0 };
  rec.n += 1;
  if (rec.n >= MAX_FAILS) { rec.until = Date.now() + LOCK_SEC * 1000; rec.n = 0; }
  mem.set(ip, rec);
}

export async function clearFails(ip: string): Promise<void> {
  mem.delete(ip);
  const c = kv();
  if (c) { try { await cmd(c, ['DEL', key(ip)]); } catch (e) { /* ignorado */ } }
}
