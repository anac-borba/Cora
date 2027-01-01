import { bankOf, normalizeAccount, normalizeInvestment, normalizeTx, semRepetir } from './normalize';
import { comHistorico, ler, type Historico } from './historico';
import { kv } from './kv';
import * as pluggy from './pluggy';
import type { Account, AppData, Investment, Page, PluggyAccount, PluggyInvestment, Tx } from './types';

function isoDate(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

const MESES = 7, TUDO = 13;

/** O que o banco manda mais o histórico guardado. Na primeira vez, pede ao banco tudo o que ele ainda tem. */
export async function carregar(c: pluggy.Creds): Promise<AppData> {
  const redis = kv();
  let h: Historico | null = null;
  if (redis) try { h = await ler(redis); } catch { console.error('histórico não lido'); }
  const primeira = h !== null && !Object.keys(h.meses).length;
  const atual = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 7);
  return comHistorico(redis, await doBanco(c, primeira ? TUDO : MESES), h, atual);
}

async function doBanco(c: pluggy.Creds, meses: number): Promise<AppData> {
  const now = new Date();
  const from = isoDate(new Date(now.getFullYear(), now.getMonth() - meses, 1));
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
