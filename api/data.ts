import { send, sameOrigin } from '../lib/http';
import { sessaoAtiva } from '../lib/acesso';
import * as pluggy from '../lib/pluggy';
import { carregar } from '../lib/carregar';
import { demoData } from '../lib/demo';
import type { AppData, Req, Res } from '../lib/types';

let cache: { at: number; data: AppData } | null = null;
const CACHE_MS = 5 * 60 * 1000;

async function syncItems(req: Req, res: Res, c: pluggy.Creds): Promise<void> {
  if (req.method === 'POST') {
    if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
    const codes: number[] = [];
    for (const id of c.items) { try { codes.push(await pluggy.patchItem(id)); } catch (e) { codes.push(0); } }
    return send(res, 200, { started: codes.some((x) => x >= 200 && x < 300), busy: codes.some((x) => x === 409 || x === 429) });
  }
  let status = 'UPDATED';
  let updatedAt: string | null = null;
  for (const id of c.items) {
    try {
      const it = await pluggy.get<{ status?: string; lastUpdatedAt?: string | null }>('/items/' + encodeURIComponent(id));
      const s = String((it && it.status) || 'UPDATED');
      if (s === 'UPDATING' || s === 'WAITING_USER_INPUT' || s === 'LOGIN_ERROR' || s === 'OUTDATED') status = s;
      if (it && it.lastUpdatedAt && (!updatedAt || it.lastUpdatedAt < updatedAt)) updatedAt = it.lastUpdatedAt;
    } catch (e) { status = 'UNKNOWN'; }
  }
  return send(res, 200, { status, updatedAt });
}

let taxa: { at: number; v: number } | null = null;
/** CDI ao ano, série 4389 do Banco Central. Passa pelo servidor porque o app só fala com o próprio endereço. */
async function cdiHoje(): Promise<number | null> {
  if (taxa && Date.now() - taxa.at < 12 * 3600_000) return taxa.v;
  try {
    const r = await fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json', { signal: AbortSignal.timeout(6000) });
    const v = Number((await r.json() as Array<{ valor?: string }>)[0]?.valor);
    if (v > 0 && v < 100) taxa = { at: Date.now(), v };
  } catch { return taxa?.v ?? null; }
  return taxa?.v ?? null;
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const sync = /(^|[?&])sync=(start|status)/.test(req.url || '');
  if (req.method !== 'GET' && !(sync && req.method === 'POST')) return send(res, 405, { error: 'method' });
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });

  if (process.env.DEMO === '1') return send(res, 200, sync ? { started: true, status: 'UPDATED', updatedAt: new Date().toISOString() } : demoData());

  if (/(^|[?&])taxa=1/.test(req.url || '')) return send(res, 200, { cdi: await cdiHoje() });

  const c = pluggy.creds();
  if (c.missing.length) return send(res, 500, { error: 'config', missing: c.missing });

  if (sync) return syncItems(req, res, c);

  const refresh = /(^|[?&])refresh=1/.test(req.url || '');
  if (!refresh && cache && Date.now() - cache.at < CACHE_MS) return send(res, 200, cache.data);

  try {
    const data = await carregar(c);
    cache = { at: Date.now(), data };
    send(res, 200, data);
  } catch (e) {
    const p = e instanceof pluggy.PluggyError ? e : null;
    send(res, 502, { error: 'pluggy', status: p ? p.status : null, step: p ? p.step : null });
  }
}
