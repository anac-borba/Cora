import { sessaoAtiva } from '../lib/acesso';
import { send } from '../lib/http';
import type { Req, Res } from '../lib/types';

const MAX = 300 * 1024;
const TIPOS = /^image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon)\b/;

/** Busca o logo pelo servidor, para o Google não ver de qual aparelho veio o pedido. */
export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'GET') return send(res, 405, { error: 'method' });
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });
  const d = new URL(req.url || '/', 'http://cora').searchParams.get('d') || '';
  if (d.length > 80 || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(d)) return send(res, 400, { error: 'bad_request' });
  try {
    const r = await fetch('https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=' + encodeURIComponent('https://' + d), { signal: AbortSignal.timeout(5000) });
    const tipo = r.headers.get('content-type') || '';
    if (!r.ok || !TIPOS.test(tipo)) return send(res, 404, { error: 'not_found' });
    const b = Buffer.from(await r.arrayBuffer());
    if (!b.length || b.length > MAX) return send(res, 404, { error: 'not_found' });
    res.statusCode = 200;
    res.setHeader('Content-Type', tipo);
    res.setHeader('Cache-Control', 'private, max-age=2592000');
    res.end(b);
  } catch (e) {
    return send(res, 502, { error: 'logo' });
  }
}
