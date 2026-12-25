import { encerrar, encerrarOutros, listar, passkeyDe, sessaoAtiva } from '../lib/acesso';
import { readJson, sameOrigin, send } from '../lib/http';
import type { Req, Res } from '../lib/types';

export default async function handler(req: Req, res: Res): Promise<void> {
  const eu = await sessaoAtiva(req);
  if (!eu) return send(res, 401, { error: 'auth' });
  try {
    if (req.method === 'GET') {
      const l = await listar();
      if (!l) return send(res, 200, { mode: 'local' });
      return send(res, 200, { aparelhos: l.map((a) => ({ id: a.id, nome: a.nome, visto: a.visto, este: a.id === eu, faceId: !!a.pk })) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
    let body;
    try { body = await readJson(req, 1024); } catch (e) { return send(res, 413, { error: 'too_large' }); }
    if (body && body.outros === true) return send(res, 200, { ok: await encerrarOutros(eu, passkeyDe(req)?.id || null) });
    if (!body || typeof body.id !== 'string' || !/^[\w-]{22}$/.test(body.id) || body.id === eu) return send(res, 400, { error: 'bad_request' });
    return (await encerrar(body.id, true)) ? send(res, 200, { ok: true }) : send(res, 404, { error: 'not_found' });
  } catch (e) {
    return send(res, 502, { error: 'store' });
  }
}
