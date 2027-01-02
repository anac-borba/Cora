import type { Fixo, Fixos, Mapa, Mensal, Meta, TipoFixo, Tx } from './tipos';
const pad = (n: number): string => String(n).padStart(2, '0');
export const sum = (a: Array<{ amount: number }>): number => a.reduce((s, t) => s + t.amount, 0);

export const addM = (ym: string, n: number): string => { const [y, m] = ym.split('-').map(Number) as [number, number]; const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
export const diffM = (a: string, b: string): number => { const [ya, ma] = a.split('-').map(Number) as [number, number]; const [yb, mb] = b.split('-').map(Number) as [number, number]; return (yb - ya) * 12 + (mb - ma); };

export function parseNum(texto: unknown): number {
  let s = String(texto == null ? '' : texto).trim().replace(/[R$\s]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
  s = s.replace(',', '.');
  const v = parseFloat(s);
  return isFinite(v) && v >= 0 ? v : 0;
}

export function budgetValue(manual: number | null | undefined, avg: number): number {
  if (manual && manual > 0) return manual;
  return avg > 0 ? Math.max(500, Math.ceil((avg * 1.1) / 100) * 100) : 3000;
}

export interface Reajuste { key: string; desc: string; from: number; to: number; pct: number }

export function priceChanges(txs: Tx[], cur: string): Reajuste[] {
  const from = addM(cur, -6);
  const groups: Mapa<Tx[]> = {};
  txs.filter((t) => t.kind === 'expense' && !t.manual && !(t.inst && t.inst.total > 1) && t.date.slice(0, 7) >= from && t.date.slice(0, 7) <= cur)
    .forEach((t) => { (groups[t.key] = groups[t.key] || []).push(t); });
  const out: Reajuste[] = [];
  Object.keys(groups).forEach((k) => {
    const byMonth: Mapa<Tx> = {};
    groups[k]!.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((t) => { byMonth[t.date.slice(0, 7)] = t; });
    const months = Object.keys(byMonth).sort();
    if (months.length < 4) return;
    const last = months[months.length - 1]!;
    if (diffM(last, cur) > 0) return;
    const before = months.slice(0, -1).map((m) => byMonth[m]!.amount);
    const prev = before[before.length - 1]!;
    if (!(prev > 0) || before.slice(-3).some((v) => Math.abs(v - prev) / prev > 0.02)) return;
    const now = byMonth[last]!.amount;
    const diff = now - prev;
    if (Math.abs(diff) < 0.5 || Math.abs(diff) / prev < 0.02) return;
    out.push({ key: k, desc: byMonth[last]!.desc, from: prev, to: now, pct: Math.round((diff / prev) * 100) });
  });
  return out.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
}

export const installment = (P: number, rate: number, n: number): number => (rate > 0 ? (P * rate) / (1 - Math.pow(1 + rate, -n)) : P / n);

/** O dia da conta. O boleto diz o vencimento e o cartão cobra sempre perto do mesmo dia; no Pix e no débito só dá para saber quando a pessoa costuma pagar, pelo dia do meio dos últimos 4 meses. */
export function diaDaConta(compras: Tx[]): { day: number; certo: boolean } {
  const l = compras.slice().sort((a, b) => b.date.localeCompare(a.date)), boleto = l.find((t) => t.due), ult = Number(l[0]!.date.slice(8, 10));
  if (boleto) return { day: Number(boleto.due!.slice(8, 10)), certo: true };
  const meses = Array.from(new Map(l.map((t) => [t.date.slice(0, 7), Number(t.date.slice(8, 10))])).values()).slice(0, 4);
  const difs = meses.map((d) => ((d - ult + 46) % 31) - 15).sort((a, b) => a - b), dia = ult + difs[(difs.length - 1) >> 1]!;
  return { day: ((dia + 30) % 31) + 1, certo: l[0]!.method === 'Cartão' };
}

export function detectFixed(txs: Tx[], cur: string, opts?: { hidden?: Mapa<boolean>; marked?: Mapa<boolean>; monthly?: Mensal[]; days?: Mapa<number> }): Fixos {
  const hidden = (opts && opts.hidden) || {};
  const marked = (opts && opts.marked) || {};
  const items: Fixo[] = [];
  const ym = (t: Tx): string => t.date.slice(0, 7);
  const newest = (a: Tx, b: Tx): number => b.date.localeCompare(a.date);
  const typeOf = (cat: string | null): TipoFixo => (cat === 'Assinaturas' ? 'sub' : cat === 'Contas e planos' ? 'bill' : 'other');
  const isInst = (t: Tx): boolean => !!(t.inst && t.inst.total > 1);

  const ig: Mapa<Tx[]> = {};
  txs.filter((t) => t.kind === 'expense' && isInst(t)).forEach((t) => {
    const k = t.key + '#' + t.inst!.total;
    (ig[k] = ig[k] || []).push(t);
  });
  Object.keys(ig).forEach((k) => {
    if (hidden[k]) return;
    const last = ig[k]!.filter((t) => ym(t) <= cur).sort(newest)[0];
    if (!last || !last.inst || diffM(ym(last), cur) > 1) return;
    const remaining = Math.max(0, last.inst.total - last.inst.n);
    const endOffset = ym(last) === cur ? remaining : remaining - 1;
    if (endOffset < 0) return;
    items.push({ type: 'inst', key: k, desc: last.desc, amount: last.amount, n: last.inst.n, total: last.inst.total, endOffset, day: Number(last.date.slice(8, 10)), certo: true });
  });

  const from = addM(cur, -5);
  const groups: Mapa<Tx[]> = {};
  txs.filter((t) => t.kind === 'expense' && !t.manual && !isInst(t) && ym(t) >= from && ym(t) <= cur)
    .forEach((t) => { (groups[t.key] = groups[t.key] || []).push(t); });
  Object.keys(groups).forEach((k) => {
    if (hidden[k]) return;
    const arr = groups[k]!;
    const months = Array.from(new Set(arr.map(ym))).sort();
    if (months.length < 3) return;
    if (diffM(months[months.length - 1]!, cur) > 1) return;
    if (arr.length > months.length * 1.3) return;
    const amts = arr.map((t) => t.amount).sort((a, b) => a - b);
    const med = amts[Math.floor(amts.length / 2)]!;
    const type = typeOf(arr[0]!.category);
    if (!(med > 0) || (amts[amts.length - 1]! - amts[0]!) / med > (type === 'other' ? 0.15 : 0.35)) return;
    const latest = arr.slice().sort(newest)[0]!;
    items.push({ type, key: k, desc: latest.desc, amount: latest.amount, ...diaDaConta(arr), method: latest.method });
  });

  Object.keys(marked).forEach((k) => {
    if (!marked[k]) return;
    const ex = items.find((x) => x.key === k);
    if (ex) { ex.marked = true; return; }
    const todas = txs.filter((t) => t.kind === 'expense' && t.key === k).sort(newest), latest = todas[0];
    if (!latest) return;
    items.push({ type: typeOf(latest.category), key: k, desc: latest.desc, amount: latest.amount, ...diaDaConta(todas), method: latest.method, marked: true });
  });
  const simples = (x: string): string => ' ' + x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  ((opts && opts.monthly) || []).forEach((m) => {
    const visto = txs.filter((t) => t.kind === 'expense' && ym(t) <= cur && simples(t.desc).includes(simples(m.desc)) && Math.abs(t.amount - m.amount) / m.amount <= 0.3).sort(newest)[0], key = visto ? visto.key : 'mensal:' + m.id;
    if (hidden[key] || items.some((x) => x.key === key)) return;
    items.push({ type: typeOf(visto ? visto.category : null), key, desc: visto ? visto.desc : m.desc, amount: visto ? visto.amount : m.amount, day: m.day, method: visto ? visto.method : 'Anotado por você', mensal: m.id, certo: true });
  });
  const ditos = (opts && opts.days) || {};
  items.forEach((x) => { const d = ditos[x.key]; if (d) { x.day = d; x.certo = true; } });
  return { items, at: (i) => items.reduce((s, x) => (x.type === 'inst' && i > x.endOffset! ? s : s + x.amount), 0) };
}

export function projectPurchase(sc: { start: number; n: number; parcela: number }, variable: number, fixed: Pick<Fixos, 'at'>, budget: number): { totals: number[]; worst: number; gap: number } {
  const totals = Array.from({ length: 13 }, (_, i) => variable + fixed.at(i) + (i >= sc.start && i < sc.start + sc.n ? sc.parcela : 0));
  let worst = 0;
  totals.forEach((v, i) => { if (v > totals[worst]!) worst = i; });
  return { totals, worst, gap: budget - totals[worst]! };
}

export const mRate = (aa: number): number => Math.pow(1 + aa / 100, 1 / 12) - 1;
export function fv(b: number, p: number, aa: number, n: number): number {
  const i = mRate(aa);
  if (!(i > 0)) return b + p * n;
  const g = Math.pow(1 + i, n);
  return b * g + p * ((g - 1) / i);
}
export function monthsTo(target: number, b: number, p: number, aa: number): number | null {
  if (b >= target) return 0;
  for (let n = 1; n <= 600; n++) if (fv(b, p, aa, n) >= target) return n;
  return null;
}

export function overAverage(cats: Array<[string, number]>, avg: Mapa<number>, minExtra?: number): Array<{ c: string; v: number; a: number; extra: number; pct: number }> {
  const min = minExtra == null ? 30 : minExtra;
  return cats
    .map(([c, v]) => ({ c, v, a: avg[c] || 0 }))
    .filter((x) => x.a > 0 && x.v - x.a >= min && x.v > x.a * 1.1)
    .map((x) => ({ c: x.c, v: x.v, a: x.a, extra: x.v - x.a, pct: Math.round((x.v / x.a) * 100) }))
    .sort((x, y) => y.extra - x.extra);
}

export interface Ritmo { done: boolean; late?: boolean; missing: number; months: number; needed: number; onTrack: boolean }

export function goalPace(g: Pick<Meta, 'target' | 'saved' | 'until'> & { monthly?: number } | null | undefined, cur: string): Ritmo | null {
  if (!g || !g.until || !/^\d{4}-\d{2}$/.test(g.until)) return null;
  const missing = Math.max(0, g.target - g.saved);
  if (missing <= 0) return { done: true, missing: 0, months: 0, needed: 0, onTrack: true };
  const months = diffM(cur, g.until);
  if (months < 1) return { done: false, late: true, missing, months: 0, needed: missing, onTrack: false };
  const needed = Math.ceil((missing / months) * 100) / 100;
  return { done: false, late: false, missing, months, needed, onTrack: (g.monthly || 0) >= needed };
}
