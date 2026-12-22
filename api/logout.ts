import { send, sameOrigin } from '../lib/http';
import { sessionCookie } from '../lib/session';
import type { Req, Res } from '../lib/types';

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
  send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', req, true) });
}
