import { readJson, send, sameOrigin } from '../lib/http';
import { encerrar, sessaoAtiva, travar } from '../lib/acesso';
import { sessionCookie } from '../lib/session';
import type { Req, Res } from '../lib/types';

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
  let body;
  try { body = await readJson(req, 256); } catch (e) { body = null; }
  try { const id = await sessaoAtiva(req); if (id) await (body && body.travar === true ? travar(id) : encerrar(id, false)); } catch (e) { /* o cookie é apagado de qualquer forma */ }
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', req, true) });
}
