import type { Account, Guardado, Lancamento, Mapa, Tx } from './tipos';
import { addM } from './calc';
import { reconcile } from './conversa';
import { pagamentosDeFatura } from './pagamentos';

const DIA = 86400000;
const dias = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);
const centavos = (n: number): number => Math.round(n * 100) / 100;

/** Desconta cada estorno da compra que ele devolve: a da mesma loja ou, se o nome não bate, a única com o mesmo valor. Estorno sem compra continua como entrada. */
export function descontarEstornos(txs: Tx[]): Tx[] {
  const out = txs.map((t) => t);
  const acha = (e: Tx): number => {
    const serve = out.map((t, i) => ({ t, i })).filter(({ t }) => { const d = dias(t.date, e.date); return t.kind === 'expense' && t.account === e.account && t.amount >= e.amount - 0.005 && d >= 0 && d <= 120; });
    const loja = serve.filter(({ t }) => t.key === e.key).sort((a, b) => Number(b.t.amount === e.amount) - Number(a.t.amount === e.amount) || b.t.date.localeCompare(a.t.date));
    const iguais = serve.filter(({ t }) => Math.abs(t.amount - e.amount) < 0.005);
    return loja[0]?.i ?? (iguais.length === 1 ? iguais[0]!.i : -1);
  };
  out.map((t, i) => ({ t, i })).filter(({ t }) => t.refund && t.kind === 'income').sort((a, b) => a.t.date.localeCompare(b.t.date)).forEach(({ t: e, i }) => {
    const c = acha(e);
    if (c < 0) return;
    const t = out[c]!, resta = centavos(t.amount - e.amount);
    out[c] = { ...t, amount: resta > 0 ? resta : t.amount, kind: resta > 0 ? 'expense' : 'internal', back: centavos((t.back || 0) + e.amount) };
    out[i] = { ...e, kind: 'internal' };
  });
  return out;
}

function lancado(m: Lancamento, hoje: string): Tx[] {
  const inc = m.kind === 'income', n = m.parc || 1;
  const um = (k: number): Tx => {
    const ym = addM(m.date.slice(0, 7), k), fim = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate();
    return {
      id: k ? m.id + '~' + k : m.id, account: 'manual', date: k ? ym + '-' + String(Math.min(fim, Number(m.date.slice(8)))).padStart(2, '0') : m.date, desc: m.desc, amount: m.amount, dir: inc ? 'in' : 'out', method: m.method || 'Dinheiro',
      category: inc ? null : m.category || null, kind: inc ? 'income' : 'expense', key: 'manual:' + m.id, status: 'POSTED', inst: n > 1 ? { n: k + 1, total: n } : null, manual: true, note: m.note || '', ...(m.total ? { total: m.total } : {})
    };
  };
  return Array.from({ length: n }, (_, k) => um(k)).filter((t, k) => !k || t.date <= hoje);
}

/** Junta o que veio do banco com o que a pessoa mudou: removidas, nomes, categorias, divisões e lançamentos à mão. */
export function montar(transacoes: Tx[], s: Partial<Guardado>, hoje: string, contas: Account[] = []): Tx[] {
  const faturas = pagamentosDeFatura(transacoes, contas, s.bills);
  const fora = s.hidden || {}, chaves = s.hideKeys || {}, notas = s.notes || {}, regras = s.rules || {}, nomes = s.names || {}, partes = s.shares || {}, soEsta = s.onlyCat || {}, manuais = s.manual || [];
  const lista = descontarEstornos(transacoes.filter((t) => !fora[t.id] && !(t.kind !== 'internal' && chaves[(t.dir === 'in' ? 'in:' : 'out:') + t.key])))
    .map((t): Tx => ({ ...t, note: notas[t.id] || '', ...(faturas.has(t.id) && { kind: 'internal' as const, category: null }) }));
  const juntas = reconcile(manuais, lista), porId: Mapa<Tx> = {};
  lista.forEach((t) => { porId[t.id] = t; });
  manuais.forEach((m) => {
    const b = porId[juntas[m.id] || ''];
    if (!b) { lista.push(...lancado(m, hoje)); return; }
    if (!b.category && !regras[b.key] && b.kind === 'expense') b.category = m.category || null;
    if (!b.note) b.note = m.note || '';
    if (m.total && !partes[b.id]) { b.total = b.amount; b.amount = m.amount; }
  });
  lista.forEach((t) => {
    if (t.manual) return;
    if (t.kind === 'expense' && regras[t.key]) t.category = regras[t.key]!;
    if (t.kind === 'expense' && soEsta[t.id]) t.category = soEsta[t.id]!;
    if (nomes[t.key]) { t.orig = t.desc; t.desc = nomes[t.key]!; }
    const p = partes[t.id];
    if (t.kind === 'expense' && p && p < t.amount) { t.total = t.amount; t.amount = p; }
  });
  return lista.sort((a, b) => b.date.localeCompare(a.date));
}
