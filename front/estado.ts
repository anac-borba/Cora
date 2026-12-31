import type { Categoria, Dados, Estado, Fixos, Guardado, Investment, Mapa, Tx } from './tipos';
import * as armazenamento from './armazenamento';
import * as calc from './calc';
import { addM, detectFixed, sum } from './calc';
import { reconcile, suggestCategory } from './conversa';
import { CUR, TODAY } from './util';

const DEFAULT_CATS: Categoria[] = [
  { id: 'Gatos', name: 'Gatos', color: '#EC4899' },
  { id: 'Alimentação', name: 'Alimentação', color: '#F59E0B' },
  { id: 'Transporte', name: 'Transporte', color: '#0EA5E9' },
  { id: 'Lazer', name: 'Lazer', color: '#8B5CF6' },
  { id: 'Faculdade', name: 'Faculdade', color: '#14B8A6' },
  { id: 'Assinaturas', name: 'Assinaturas', color: '#64748B' },
  { id: 'Saúde', name: 'Saúde', color: '#EF4444' },
  { id: 'Compras', name: 'Compras', color: '#A855F7' },
  { id: 'Contas e planos', name: 'Contas e planos', color: '#0D9488' },
  { id: 'Outros', name: 'Outros', color: '#94A3B8' }
];
export const PALETTE = ['#BE123C', '#E11D48', '#EF4444', '#F43F5E', '#EC4899', '#DB2777', '#EA580C', '#F97316', '#F59E0B', '#EAB308', '#CA8A04', '#A16207', '#84CC16', '#65A30D', '#22C55E', '#16A34A', '#10B981', '#0D9488', '#14B8A6', '#06B6D4', '#0EA5E9', '#0284C7', '#3B82F6', '#2563EB', '#1D4ED8', '#4F46E5', '#6366F1', '#8B5CF6', '#7C3AED', '#A855F7', '#C026D3', '#D946EF', '#64748B', '#94A3B8', '#475569', '#334155', '#78716C', '#A8A29E', '#92400E', '#7F1D1D'];
export const NOCAT = 'Sem categoria';
export const HEX = /^#[0-9a-fA-F]{6}$/;
let CATMAP: Mapa<Categoria> = {};
export const catsList = () => (Array.isArray(STORE.cats) ? STORE.cats : DEFAULT_CATS);
const sanitizeCats = (l: unknown): Categoria[] | null => (Array.isArray(l)
  ? l.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && HEX.test(c.color)).map((c) => ({ id: c.id, name: c.name.slice(0, 24), color: c.color }))
  : null);
function rebuildCats() {
  if (STORE.cats !== null && STORE.cats !== undefined) STORE.cats = sanitizeCats(STORE.cats);
  const m: Mapa<Categoria> = {};
  catsList().forEach((c) => { m[c.id] = c; });
  CATMAP = m;
}
export const catName = (id: string): string => (CATMAP[id] ? CATMAP[id].name : NOCAT);
export const catLabel = (id: string): string => (id === NOCAT ? NOCAT : catName(id));
export const catColor = (id: string): string => (CATMAP[id] && HEX.test(CATMAP[id].color) ? CATMAP[id].color : '#D97706');
export const catOf = (t: Tx): string => t.category || NOCAT;
const defaultStore = armazenamento.defaultStore;
export const state: Estado = { chat: [], tab: 'inicio', month: CUR, dir: 'out', filter: 'all', fl: { methods: [], cats: [], days: [] }, q: '', showAll: false, cal: { off: 0, sort: 'date' }, sim: { valor: '2000', juros: '0', desc: '0', pay: 'card12' } };
export let DATA = null as unknown as Dados;
export let STORE: Guardado = defaultStore();
export let TX: Tx[] = [];
export let KEYCAT: Mapa<string> = {};
export let offlineAt: number | null = null;
let FIX: Fixos | null = null;

export function setData(d: Dados, copiaDe: number | null = null): void { DATA = d; offlineAt = copiaDe; }
export function setStore(s: Partial<Guardado>): void { STORE = armazenamento.withDefaults(s); }
export function buildTx() {
  rebuildCats();
  const rules = STORE.rules || {};
  const hidden = STORE.hidden || {}, hk = STORE.hideKeys || {}, notes = STORE.notes || {};
  const list = DATA.transactions
    .filter((t) => !hidden[t.id] && !(t.kind !== 'internal' && hk[(t.dir === 'in' ? 'in:' : 'out:') + t.key]))
    .map((t) => Object.assign({}, t, { note: notes[t.id] || '' }));
  const merged = reconcile(STORE.manual || [], list);
  (STORE.manual || []).forEach((m) => {
    if (merged[m.id]) {
      const b = list.find((t) => t.id === merged[m.id]);
      if (b && !b.category && !rules[b.key]) b.category = m.category || null;
      if (b && !b.note) b.note = m.note || '';
      return;
    }
    const inc = m.kind === 'income';
    list.push({
      id: m.id, account: 'manual', date: m.date, desc: m.desc, amount: m.amount, dir: inc ? 'in' : 'out', method: m.method || 'Dinheiro',
      category: inc ? null : (m.category || null), kind: inc ? 'income' : 'expense', key: 'manual:' + m.id, status: 'POSTED', inst: null, manual: true, note: m.note || ''
    });
  });
  list.forEach((t) => { if (t.kind === 'expense' && !t.manual && rules[t.key]) t.category = rules[t.key]; });
  list.forEach((t) => { if (t.kind !== 'internal' && t.category && !CATMAP[t.category]) t.category = null; });
  list.sort((a, b) => b.date.localeCompare(a.date));
  TX = list;
  KEYCAT = {};
  list.forEach((t) => { if (t.kind === 'expense' && t.category && !KEYCAT[t.key]) KEYCAT[t.key] = t.category; });
  FIX = null;
}

export const expenseIn = (ym: string): Tx[] => TX.filter((t) => t.kind === 'expense' && t.date.slice(0, 7) === ym);
export const incomeIn = (ym: string): Tx[] => TX.filter((t) => t.kind === 'income' && t.date.slice(0, 7) === ym);
export function byCat(list: Tx[]): Array<[string, number]> {
  const m: Mapa<number> = {};
  list.forEach((t) => { const c = catOf(t); m[c] = (m[c] || 0) + t.amount; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}
function prevMonths(n: number): Array<{ ym: string; list: Tx[]; total: number }> {
  const out: Array<{ ym: string; list: Tx[]; total: number }> = [];
  for (let i = 1; i <= n; i++) {
    const ym = addM(CUR, -i);
    const list = expenseIn(ym);
    if (list.length) out.push({ ym, list, total: sum(list) });
  }
  return out;
}
export function avgTotal(): number { const p = prevMonths(3); return p.length ? p.reduce((s, x) => s + x.total, 0) / p.length : 0; }
export function avgByCat(): Mapa<number> {
  const p = prevMonths(3);
  const m: Mapa<number> = {};
  p.forEach((x) => byCat(x.list).forEach(([c, v]) => { m[c] = (m[c] || 0) + v / p.length; }));
  return m;
}
export function budgetValue(): number {
  return calc.budgetValue(STORE.budget, avgTotal());
}
export function investTotals(): { all: number; cofrinho: number | null } {
  const inv = DATA.investments || [];
  const cof = inv.filter((i) => /cofrinho/i.test(i.name));
  const val = (l: Investment[]): number => l.reduce((s, i) => s + (i.balance != null ? i.balance : (i.amount || 0)), 0);
  return { all: val(inv), cofrinho: cof.length ? val(cof) : null };
}
export function holdings(): number { const t = investTotals(); return t.all + (t.cofrinho == null ? STORE.cofrinho || 0 : 0); }
export function savedTotal(): number {
  const t = investTotals();
  if (t.cofrinho != null) return t.cofrinho;
  if (STORE.cofrinho && STORE.cofrinho > 0) return STORE.cofrinho;
  return t.all;
}

export function fixed(): Fixos {
  if (!FIX) FIX = detectFixed(TX, CUR, { hidden: STORE.fixedHidden, marked: STORE.fixedMarked });
  return FIX;
}
export function varAvg(): number {
  const a = avgTotal();
  const base = a > 0 ? a : sum(expenseIn(CUR));
  return Math.max(0, base - fixed().at(0));
}
export const keyOfTx = (t: Tx): string => (t.inst && t.inst.total > 1 ? t.key + '#' + t.inst.total : t.key);
export const isFixedTx = (t: Tx): boolean => t.kind === 'expense' && fixed().items.some((i) => i.key === keyOfTx(t));
const isSub = (t: Tx): boolean => /assinatura/i.test(catLabel(t.category || ''));
export function subsOf(ym: string): { items: Array<{ d: string; v: number }>; total: number } {
  const g: Mapa<{ d: string; v: number }> = {};
  expenseIn(ym).filter(isSub).forEach((t) => { const k = t.key || t.desc; (g[k] = g[k] || { d: t.desc, v: 0 }); g[k].v += t.amount; });
  const items = Object.values(g).sort((a, b) => b.v - a.v);
  return { items, total: items.reduce((a, x) => a + x.v, 0) };
}
export function monthsBack(n: number): string[] { const o: string[] = []; for (let i = n - 1; i >= 0; i--) o.push(addM(CUR, -i)); return o; }
export function daysInfo(): { B: number; left: number; daysLeft: number; perDay: number } {
  const nowD = new Date(TODAY + 'T12:00:00'), dim = new Date(Number(CUR.slice(0, 4)), Number(CUR.slice(5, 7)), 0).getDate();
  const B = budgetValue(), left = B - sum(expenseIn(CUR)), daysLeft = Math.max(1, dim - nowD.getDate() + 1);
  return { B, left, daysLeft, perDay: left > 0 ? left / daysLeft : 0 };
}
/** O que há nas contas agora, sem cartão nem investimento. Nulo quando o banco não mandou. */
export function saldoEmConta(): number | null {
  const s = (DATA.accounts || []).filter((a) => a.kind === 'checking' && a.balance != null).map((a) => a.balance!);
  return s.length ? s.reduce((a, v) => a + v, 0) : null;
}
export const guessCat = (desc: string): string => suggestCategory(desc, TX, (id) => !!CATMAP[id]) || '';
export const invCfg = (): Guardado['invest'] => Object.assign({ rate: 13, monthly: null }, STORE.invest || {});
export function surplusAvg(): number | null {
  const rows: number[] = [];
  for (let i = 1; i <= 3; i++) {
    const ym = addM(CUR, -i);
    const e = expenseIn(ym);
    if (e.length) rows.push(sum(incomeIn(ym)) - sum(e));
  }
  return rows.length ? rows.reduce((s, v) => s + v, 0) / rows.length : null;
}
export function plannedMonthly(): { v: number; auto: boolean } {
  const c = invCfg();
  if (c.monthly != null && c.monthly >= 0) return { v: c.monthly, auto: false };
  const s = surplusAvg();
  return { v: s != null && s > 0 ? Math.floor(s / 10) * 10 : 0, auto: true };
}
