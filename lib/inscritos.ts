import crypto from 'crypto';
import { viva } from './acesso';
import { cifrar, decifrar } from './cifra';
import { cmd, type Kv } from './kv';
import type { Lingua } from './lembretes';
import type { Inscricao } from './push';

const H = 'cora:avisos', MAX = 10;
export interface Inscrito { campo: string; sub: Inscricao; lingua: Lingua; sessao: string }
const campoDe = (endpoint: string): string => crypto.createHash('sha256').update(endpoint).digest('base64url').slice(0, 22);

export async function inscrever(c: Kv, sub: Inscricao, lingua: Lingua, sessao: string): Promise<boolean> {
  const campo = campoDe(sub.endpoint), tem = (await cmd(c, ['HEXISTS', H, campo])).result;
  if (!tem && Number((await cmd(c, ['HLEN', H])).result) >= MAX) return false;
  await cmd(c, ['HSET', H, campo, cifrar(JSON.stringify({ sub, lingua, sessao }), 'avisos')]);
  return true;
}
export const desinscrever = async (c: Kv, endpoint: string): Promise<void> => { await cmd(c, ['HDEL', H, campoDe(endpoint)]); };
export const apagar = async (c: Kv, i: Inscrito): Promise<void> => { await cmd(c, ['HDEL', H, i.campo]); };

/** Quem saiu, ou teve o aparelho encerrado, deixa de receber. */
export async function inscritos(c: Kv): Promise<Inscrito[]> {
  const tudo = (await cmd(c, ['HGETALL', H])).result as string[], out: Inscrito[] = [];
  for (let i = 0; i < tudo.length; i += 2) {
    const campo = tudo[i]!;
    let x: Inscrito;
    try { x = { ...JSON.parse(decifrar(tudo[i + 1]!, 'avisos')), campo }; } catch (e) { await cmd(c, ['HDEL', H, campo]); continue; }
    if (await viva(c, x.sessao)) out.push(x); else await apagar(c, x);
  }
  return out;
}
