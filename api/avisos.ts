import { sessaoAtiva } from '../lib/acesso';
import { readJson, sameOrigin, send } from '../lib/http';
import { apagar, desinscrever, inscrever, inscritos } from '../lib/inscritos';
import { kv } from '../lib/kv';
import { chavePublica, enviar, inscricaoOk } from '../lib/push';
import type { Req, Res } from '../lib/types';

const LIGADOS = { pt: { titulo: 'Avisos ligados', texto: 'Eles chegam de manhã, só quando houver algo.' }, en: { titulo: 'Notifications are on', texto: 'They arrive in the morning, only when there is something to say.' } };

export default async function handler(req: Req, res: Res): Promise<void> {
  const eu = await sessaoAtiva(req);
  if (!eu) return send(res, 401, { error: 'auth' });
  const c = kv();
  if (req.method === 'GET') return send(res, 200, c ? { chave: chavePublica() } : { chave: null });
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
  if (!c) return send(res, 409, { error: 'sem_redis' });
  let body;
  try { body = await readJson(req, 4096); } catch (e) { return send(res, 413, { error: 'too_large' }); }
  try {
    if (body && body.acao === 'desligar' && typeof body.endpoint === 'string') { await desinscrever(c, body.endpoint); return send(res, 200, { ok: true }); }
    if (!body || body.acao !== 'ligar' || !inscricaoOk(body.sub)) return send(res, 400, { error: 'bad_request' });
    const { endpoint, keys } = body.sub, lingua = body.lingua === 'en' ? 'en' : 'pt';
    if (!(await inscrever(c, { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } }, lingua, eu))) return send(res, 409, { error: 'limite' });
    if (body.novo === true) {
      const i = (await inscritos(c)).find((x) => x.sub.endpoint === endpoint);
      if (i && !(await enviar(i.sub, { ...LIGADOS[i.lingua], tag: 'ligados' }))) await apagar(c, i);
    }
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 502, { error: 'store' });
  }
}
