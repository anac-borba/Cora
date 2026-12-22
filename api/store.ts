// Guarda lançamentos em dinheiro, categorias, metas e orçamento.
// Com Upstash Redis (grátis, pelo Marketplace da Vercel) sincroniza entre celular e Mac.
// Sem ele, responde { mode: 'local' } e o app guarda tudo só no navegador do aparelho.
import { send, readJson, sameOrigin } from '../lib/http';
import { isAuthed } from '../lib/session';
import { kv, cmd } from '../lib/kv';
import type { Req, Res } from '../lib/types';

const KEY = 'meus-gastos:store:v1';

export default async function handler(req: Req, res: Res): Promise<void> {
  if (!isAuthed(req)) return send(res, 401, { error: 'auth' });
  const c = kv();
  if (!c) return send(res, 200, { mode: 'local' });

  try {
    if (req.method === 'GET') {
      const j = await cmd(c, ['GET', KEY]);
      return send(res, 200, { store: typeof j.result === 'string' ? JSON.parse(j.result) : null });
    }
    if (req.method === 'PUT') {
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      let body;
      try { body = await readJson(req, 200 * 1024); } catch (e) { return send(res, 413, { error: 'too_large' }); }
      if (!body || typeof body.store !== 'object' || body.store === null) return send(res, 400, { error: 'bad_body' });
      await cmd(c, ['SET', KEY, JSON.stringify(body.store)]);
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, 502, { error: 'store' });
  }
}
