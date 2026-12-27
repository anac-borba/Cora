import { send, readJson, sameOrigin } from '../lib/http';
import { sessaoAtiva } from '../lib/acesso';
import { cifrado, cifrar, decifrar } from '../lib/cifra';
import { kv, cmd } from '../lib/kv';
import type { Req, Res } from '../lib/types';

const KEY = 'meus-gastos:store:v1', REV = 'meus-gastos:store:rev';
const MAX = 200 * 1024;

/** Grava só se ninguém gravou depois da versão que o aparelho conhece ('*' = grava sempre, para versões antigas do app). */
const GRAVAR = `
local rev = redis.call('GET', KEYS[2]) or '0'
if ARGV[1] ~= '*' and ARGV[1] ~= rev then return {0, rev, redis.call('GET', KEYS[1]) or ''} end
redis.call('SET', KEYS[1], ARGV[2])
return {1, tostring(redis.call('INCR', KEYS[2]))}`;

/** Tranca o que foi gravado antes da criptografia, se ninguém mexeu nesse meio-tempo. */
const TRANCAR = `if redis.call('GET', KEYS[1]) == ARGV[1] then redis.call('SET', KEYS[1], ARGV[2]) end return 1`;
const abrir = (v: string) => JSON.parse(cifrado(v) ? decifrar(v, 'store') : v);

export default async function handler(req: Req, res: Res): Promise<void> {
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });
  const c = kv();
  if (!c) return send(res, 200, { mode: 'local' });

  try {
    if (req.method === 'GET') {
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
      const [gravou, rev, atual] = (await cmd(c, ['EVAL', GRAVAR, 2, KEY, REV, esperada, cifrar(novo, 'store')])).result as [number, string, string?];
      if (!gravou) return send(res, 409, { error: 'conflict', rev, store: atual ? abrir(atual) : null });
      return send(res, 200, { ok: true, rev });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 502, { error: 'store' });
  }
}
