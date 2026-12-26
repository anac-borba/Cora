import { send, sameOrigin } from '../lib/http';
import { sessaoAtiva } from '../lib/acesso';
import * as pluggy from '../lib/pluggy';
import { bankOf, normalizeAccount, normalizeTx, normalizeInvestment, semRepetir } from '../lib/normalize';
import { demoData } from '../lib/demo';
import type { Account, AppData, Investment, Page, PluggyAccount, PluggyInvestment, Req, Res, Tx } from '../lib/types';

let cache: { at: number; data: AppData } | null = null;
const CACHE_MS = 5 * 60 * 1000;

function isoDate(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function loadAll(c: pluggy.Creds): Promise<AppData> {
  const now = new Date();
  const from = isoDate(new Date(now.getFullYear(), now.getMonth() - 7, 1));
  const to = isoDate(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));

  const accounts: Account[] = [];
  const transactions: Tx[] = [];
  const investments: Investment[] = [];
  const vistos = { contas: new Set<string>(), compras: new Set<string>(), investimentos: new Set<string>() };
  let consentExpiresAt: string | null = null;
  let itemUpdatedAt: string | null = null;

  for (const itemId of c.items) {
    let connector: string | null = null;
    try {
      const item = await pluggy.get<{ connector?: { name?: string | null } | null; consentExpiresAt?: string | null; lastUpdatedAt?: string | null }>('/items/' + encodeURIComponent(itemId));
      connector = (item && item.connector && item.connector.name) || null;
      if (item && item.lastUpdatedAt && (!itemUpdatedAt || item.lastUpdatedAt < itemUpdatedAt)) itemUpdatedAt = item.lastUpdatedAt;
      if (item && item.consentExpiresAt) {
        const d = String(item.consentExpiresAt).slice(0, 10);
        if (!consentExpiresAt || d < consentExpiresAt) consentExpiresAt = d;
      }
    } catch (e) { /* opcional */ }

    const accRes = await pluggy.get<Page<PluggyAccount>>('/accounts', { itemId });
    const raw = semRepetir(accRes && accRes.results, vistos.contas), bank = bankOf(connector, raw);
    const accs = raw.map((a) => normalizeAccount(a, bank));
    accounts.push(...accs);

    for (const acc of accs) {
      const rows = await pluggy.listTransactions(acc.id, from, to);
      semRepetir(rows, vistos.compras).forEach((t) => transactions.push(normalizeTx(t, acc)));
    }

    try {
      const inv = await pluggy.get<Page<PluggyInvestment>>('/investments', { itemId });
      semRepetir(inv && inv.results, vistos.investimentos).forEach((i) => investments.push(normalizeInvestment(i)));
    } catch (e) { /* o item pode não ter investimentos */ }
  }

  return {
    meta: { demo: false, generatedAt: new Date().toISOString(), consentExpiresAt, itemUpdatedAt },
    accounts,
    transactions,
    investments
  };
}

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

export default async function handler(req: Req, res: Res): Promise<void> {
  const sync = /(^|[?&])sync=(start|status)/.test(req.url || '');
  if (req.method !== 'GET' && !(sync && req.method === 'POST')) return send(res, 405, { error: 'method' });
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });

  if (process.env.DEMO === '1') return send(res, 200, sync ? { started: true, status: 'UPDATED', updatedAt: new Date().toISOString() } : demoData());

  const c = pluggy.creds();
  if (c.missing.length) return send(res, 500, { error: 'config', missing: c.missing });

  if (sync) return syncItems(req, res, c);

  const refresh = /(^|[?&])refresh=1/.test(req.url || '');
  if (!refresh && cache && Date.now() - cache.at < CACHE_MS) return send(res, 200, cache.data);

  try {
    const data = await loadAll(c);
    cache = { at: Date.now(), data };
    send(res, 200, data);
  } catch (e) {
    const p = e instanceof pluggy.PluggyError ? e : null;
    send(res, 502, { error: 'pluggy', status: p ? p.status : null, step: p ? p.step : null });
  }
}
