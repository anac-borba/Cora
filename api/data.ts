import { send } from '../lib/http';
import { isAuthed } from '../lib/session';
import * as pluggy from '../lib/pluggy';
import { normalizeAccount, normalizeTx, normalizeInvestment } from '../lib/normalize';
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
  let consentExpiresAt: string | null = null;

  for (const itemId of c.items) {
    try {
      const item = await pluggy.get<{ consentExpiresAt?: string | null }>('/items/' + encodeURIComponent(itemId));
      if (item && item.consentExpiresAt) {
        const d = String(item.consentExpiresAt).slice(0, 10);
        if (!consentExpiresAt || d < consentExpiresAt) consentExpiresAt = d;
      }
    } catch (e) { /* opcional */ }

    const accRes = await pluggy.get<Page<PluggyAccount>>('/accounts', { itemId });
    const accs = ((accRes && accRes.results) || []).map(normalizeAccount);
    accounts.push(...accs);

    for (const acc of accs) {
      const rows = await pluggy.listTransactions(acc.id, from, to);
      rows.forEach((t) => transactions.push(normalizeTx(t, acc)));
    }

    try {
      const inv = await pluggy.get<Page<PluggyInvestment>>('/investments', { itemId });
      ((inv && inv.results) || []).forEach((i) => investments.push(normalizeInvestment(i)));
    } catch (e) { /* o item pode não ter investimentos */ }
  }

  return {
    meta: { demo: false, generatedAt: new Date().toISOString(), consentExpiresAt },
    accounts,
    transactions,
    investments
  };
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'GET') return send(res, 405, { error: 'method' });
  if (!isAuthed(req)) return send(res, 401, { error: 'auth' });

  if (process.env.DEMO === '1') return send(res, 200, demoData());

  const c = pluggy.creds();
  if (c.missing.length) return send(res, 500, { error: 'config', missing: c.missing });

  const refresh = /(^|[?&])refresh=1/.test(req.url || '');
  if (!refresh && cache && Date.now() - cache.at < CACHE_MS) return send(res, 200, cache.data);

  try {
    const data = await loadAll(c);
    cache = { at: Date.now(), data };
    send(res, 200, data);
  } catch (e) {
    // Não devolve detalhes (nem do erro nem das chaves), só o código HTTP da Pluggy.
    const p = e instanceof pluggy.PluggyError ? e : null;
    send(res, 502, { error: 'pluggy', status: p ? p.status : null, step: p ? p.step : null });
  }
}
