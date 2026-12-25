import type { Page, PluggyTx } from './types';

const BASE = 'https://api.pluggy.ai';

let cachedKey: { key: string; at: number } | null = null;
const KEY_TTL_MS = 100 * 60 * 1000;

export interface Creds { id?: string; secret?: string; items: string[]; missing: string[] }

export class PluggyError extends Error {
  constructor(message: string, readonly status: number, readonly step: string) { super(message); }
}

export function creds(): Creds {
  const id = process.env.PLUGGY_CLIENT_ID;
  const secret = process.env.PLUGGY_CLIENT_SECRET;
  const items = String(process.env.PLUGGY_ITEM_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const missing: string[] = [];
  if (!id) missing.push('PLUGGY_CLIENT_ID');
  if (!secret) missing.push('PLUGGY_CLIENT_SECRET');
  if (!items.length) missing.push('PLUGGY_ITEM_IDS');
  return { id, secret, items, missing };
}

const ESPERA_MS = 15000;

/** Uma consulta com prazo, refeita uma vez se a Pluggy estiver sobrecarregada ou a rede cair. */
async function buscar(url: string, init: RequestInit): Promise<Response> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...init, signal: AbortSignal.timeout(ESPERA_MS) });
      if (i > 0 || (r.status !== 429 && r.status < 500)) return r;
    } catch (e) {
      if (i > 0) throw new PluggyError('pluggy_network', 0, new URL(url).pathname);
    }
    await new Promise((ok) => setTimeout(ok, 700));
  }
}

async function getApiKey(force: boolean): Promise<string> {
  if (!force && cachedKey && Date.now() - cachedKey.at < KEY_TTL_MS) return cachedKey.key;
  const c = creds();
  const r = await buscar(BASE + '/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ clientId: c.id, clientSecret: c.secret })
  });
  if (!r.ok) throw new PluggyError('pluggy_auth', r.status, '/auth');
  const j = await r.json() as { apiKey: string };
  cachedKey = { key: j.apiKey, at: Date.now() };
  return cachedKey.key;
}

type Params = Record<string, string | number | null | undefined>;

export async function get<T = unknown>(path: string, params?: Params): Promise<T> {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  });
  const url = BASE + path + (qs.toString() ? '?' + qs.toString() : '');
  for (let attempt = 0; attempt < 2; attempt++) {
    const key = await getApiKey(attempt > 0);
    const r = await buscar(url, { headers: { 'X-API-KEY': key, Accept: 'application/json' } });
    if ((r.status === 401 || r.status === 403) && attempt === 0) continue;
    if (!r.ok) throw new PluggyError('pluggy_http', r.status, path.split('?')[0]!);
    return await r.json() as T;
  }
  throw new PluggyError('pluggy_http', 401, path.split('?')[0]!);
}

export async function listTransactions(accountId: string, dateFrom: string, dateTo?: string): Promise<PluggyTx[]> {
  const out: PluggyTx[] = [];
  let first: Params = { accountId, dateFrom };
  if (dateTo) first.dateTo = dateTo;
  let j: Page<PluggyTx>;
  try {
    j = await get<Page<PluggyTx>>('/v2/transactions', first);
  } catch (e) {
    if (e instanceof PluggyError && e.status === 400 && dateTo) {
      first = { accountId, dateFrom };
      j = await get<Page<PluggyTx>>('/v2/transactions', first);
    } else {
      throw e;
    }
  }
  for (let i = 0; i < 40; i++) {
    out.push(...((j && j.results) || []));
    const next = j && j.next;
    if (!next) break;
    j = await get<Page<PluggyTx>>('/v2/transactions' + next);
  }
  return out;
}

export async function patchItem(itemId: string): Promise<number> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const key = await getApiKey(attempt > 0);
    const r = await fetch(BASE + '/items/' + encodeURIComponent(itemId), {
      method: 'PATCH',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: '{}'
    });
    if ((r.status === 401 || r.status === 403) && attempt === 0) continue;
    return r.status;
  }
  return 401;
}
