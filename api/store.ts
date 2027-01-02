import { send, readJson, sameOrigin } from '../lib/http';
import { sessaoAtiva } from '../lib/acesso';
import { cifrado, cifrar, decifrar } from '../lib/cifra';
import { kv, cmd, type Kv } from '../lib/kv';
import type { Req, Res } from '../lib/types';

const KEY = 'meus-gastos:store:v1', REV = 'meus-gastos:store:rev';
const MAX = 500 * 1024;

/** Grava só se ninguém gravou depois da versão que o aparelho conhece ('*' = grava sempre, para versões antigas do app). */
const GRAVAR = `
local rev = redis.call('GET', KEYS[2]) or '0'
if ARGV[1] ~= '*' and ARGV[1] ~= rev then return {0, rev, redis.call('GET', KEYS[1]) or ''} end
local antes = redis.call('GET', KEYS[1])
if antes then redis.call('SET', KEYS[3], antes, 'NX', 'EX', ARGV[3]) end
redis.call('SET', KEYS[1], ARGV[2])
return {1, tostring(redis.call('INCR', KEYS[2]))}`;

/** A primeira gravação de cada dia guarda como estava antes dela. */
const COPIA = 'meus-gastos:store:dia:', COPIA_SEG = 30 * 86400;
const hojeBr = (): string => new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
async function copias(c: Kv): Promise<string[]> {
  const dias = Array.from({ length: 31 }, (_, i) => new Date(Date.now() - 3 * 3600_000 - i * 86400_000).toISOString().slice(0, 10));
  const r = (await cmd(c, ['MGET', ...dias.map((d) => COPIA + d)])).result as Array<string | null>;
  return dias.filter((_, i) => r[i]);
}

/** Tranca o que foi gravado antes da criptografia, se ninguém mexeu nesse meio-tempo. */
const TRANCAR = `if redis.call('GET', KEYS[1]) == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]) end return 1`;
const abrir = (v: string) => JSON.parse(cifrado(v) ? decifrar(v, 'store') : v);

export default async function handler(req: Req, res: Res): Promise<void> {
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });
  const c = kv();
  if (!c) return send(res, 200, { mode: 'local' });

  try {
    if (req.method === 'GET') {
      const url = req.url || '', dia = /[?&]copia=(\d{4}-\d{2}-\d{2})(?:&|$)/.exec(url);
      if (/[?&]copias=1/.test(url)) return send(res, 200, { dias: await copias(c) });
      if (dia) { const v = (await cmd(c, ['GET', COPIA + dia[1]])).result; return v ? send(res, 200, { store: abrir(String(v)) }) : send(res, 404, { error: 'nao_ha' }); }
      const [store, rev] = (await cmd(c, ['MGET', KEY, REV])).result as Array<string | null>;
      if (store && !cifrado(store)) await cmd(c, ['EVAL', TRANCAR, 1, KEY, store, cifrar(store, 'store')]);
      return send(res, 200, { store: store ? abrir(store) : null, rev: String(rev || 0) });
    }
    if (req.method === 'PUT') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      let body;
      try { body = await readJson(req, MAX); } catch (e) { return send(res, 413, { error: 'too_large' }); }
      if (!body || typeof body.store !== 'object' || body.store === null || Array.isArray(body.store)) return send(res, 400, { error: 'bad_body' });
      const novo = JSON.stringify(body.store);
      if (Buffer.byteLength(novo) > MAX) return send(res, 413, { error: 'too_large' });
      const esperada = body.rev === undefined ? '*' : body.rev === null ? '-' : String(body.rev);
      const [gravou, rev, atual] = (await cmd(c, ['EVAL', GRAVAR, 3, KEY, REV, COPIA + hojeBr(), esperada, cifrar(novo, 'store'), COPIA_SEG])).result as [number, string, string?];
      if (!gravou) return send(res, 409, { error: 'conflict', rev, store: atual ? abrir(atual) : null });
      return send(res, 200, { ok: true, rev });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 502, { error: 'store' });
  }
}
