import { send, readJson, sameOrigin, clientIp } from '../lib/http';
import { configOk, createToken, sessionCookie } from '../lib/session';
import { codigoServe, segredoLigado } from '../lib/codigo';
import { clearFails } from '../lib/ratelimit';
import { errou, presoPor, senhaCerta } from '../lib/senha';
import { nomeDe } from '../lib/acesso';
import { avisar } from '../lib/aviso';
import type { Req, Res } from '../lib/types';

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });

  const cfg = configOk();
  if (!cfg.ok) return send(res, 500, { error: 'config', missing: cfg.missing });

  const wait = await presoPor(req);
  if (wait > 0) return send(res, 429, { error: 'locked', retryInSec: wait });

  let body;
  try { body = await readJson(req, 2048); } catch (e) { return send(res, 413, { error: 'too_large' }); }
  if (!senhaCerta(body && body.password)) { await errou(req); return send(res, 401, { error: 'invalid' }); }

  try {
    const segredo = await segredoLigado();
    if (segredo) {
      const codigo = String(body.codigo || '');
      if (!codigo) return send(res, 401, { error: 'codigo' });
      if (!(await codigoServe(segredo, codigo))) { await errou(req); return send(res, 401, { error: 'codigo_errado' }); }
    }
  } catch (e) { return send(res, 503, { error: 'indisponivel' }); }

  await clearFails(clientIp(req));
  await avisar('Novo acesso com senha (' + nomeDe(req) + ')');
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(createToken(process.env.SESSION_SECRET!), req) });
}
