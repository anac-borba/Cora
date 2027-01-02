import type { Account, Mapa, Meta, Tx } from './tipos';
import { addM, diffM, sum } from './calc';

const mes = (t: Tx): string => t.date.slice(0, 7);
const mediana = (a: number[]): number => { const o = a.slice().sort((x, y) => x - y), n = o.length; return n ? (o[(n - 1) >> 1]! + o[n >> 1]!) / 2 : 0; };
const noMes = (ym: string, d: number): string => ym + '-' + String(Math.min(d, new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate())).padStart(2, '0');
export const distancia = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const proximo = (dia: number, hoje: string): string => { const a = noMes(hoje.slice(0, 7), dia); return a >= hoje ? a : noMes(addM(hoje.slice(0, 7), 1), dia); };

export interface Fatura { cartao: string; valor: number; vence: string; fecha: string; fechada: boolean; limite: number | null; usado: number | null }

/** A fatura que importa agora em cada cartão: a fechada que ainda não foi paga ou, sem ela, a aberta. O banco manda os dias; o valor é a soma das compras do período. */
export function faturas(contas: Account[], txs: Tx[], hoje: string): Fatura[] {
  const cartoes = contas.filter((a) => a.kind === 'card' && a.credit?.dueDate), ids = new Set(cartoes.map((a) => a.id));
  return cartoes.map((a, i): Fatura => {
    const c = a.credit!, so = cartoes.length === 1, minha = (t: Tx): boolean => so || t.card === a.id || (i === 0 && !ids.has(t.card || '')), doCartao = txs.filter((t) => t.account === 'card' && minha(t));
    const vence = Number(c.dueDate!.slice(8)), corte = c.closeDate ? Number(c.closeDate.slice(8)) : ((vence - 7 + 30) % 30) || 1;
    const fecha = proximo(corte, hoje), antes = noMes(addM(fecha.slice(0, 7), -1), corte), maisAntes = noMes(addM(fecha.slice(0, 7), -2), corte);
    const depois = (d: string): string => proximo(vence, new Date(Date.parse(d + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10));
    const soma = (de: string, ate: string): number => sum(doCartao.filter((t) => t.kind === 'expense' && t.date > de && t.date <= ate));
    const limite = c.limit, usado = c.limit != null && c.available != null ? c.limit - c.available : null, valor = soma(maisAntes, antes), vFechada = depois(antes);
    const pagou = (t: Tx): boolean => t.kind === 'internal' && t.date > antes && t.date <= hoje && (t.account === 'card' ? t.dir === 'in' && minha(t) : t.dir === 'out' && !/cofrinho|aplic|cdb|rdb|poupan|invest/i.test(t.desc) && (so || Math.abs(t.amount - valor) <= valor * 0.05));
    if (vFechada >= hoje && !txs.some(pagou) && valor > 0) return { cartao: a.name, valor, vence: vFechada, fecha: antes, fechada: true, limite, usado };
    return { cartao: a.name, valor: soma(antes, hoje), vence: depois(fecha), fecha, fechada: false, limite, usado };
  }).sort((x, y) => x.vence.localeCompare(y.vence));
}
export const fatura = (contas: Account[], txs: Tx[], hoje: string): Fatura | null => faturas(contas, txs, hoje)[0] || null;

export interface Anual { key: string; desc: string; amount: number; proxima: string }

/** Contas que vêm uma vez por ano: as que a pessoa marcou e as que se repetiram com uns 12 meses de distância. */
export function anuais(txs: Tx[], marcadas: Mapa<boolean>, hoje: string): Anual[] {
  const g: Mapa<Tx[]> = {};
  txs.filter((t) => t.kind === 'expense' && t.date <= hoje && !(t.inst && t.inst.total > 1)).forEach((t) => { (g[t.key] ||= []).push(t); });
  return Object.keys(g).flatMap((k): Anual[] => {
    const l = g[k]!.slice().sort((a, b) => b.date.localeCompare(a.date)), u = l[0]!;
    const repetiu = l.length <= 3 && u.amount >= 50 && l.some((t) => { const d = distancia(t.date, u.date); return d >= 335 && d <= 395 && Math.abs(t.amount - u.amount) / u.amount <= 0.4; });
    if (marcadas[k] === false || !(marcadas[k] || repetiu) || distancia(u.date, hoje) > 395) return [];
    const p = noMes(addM(mes(u), 12), Number(u.date.slice(8)));
    return [{ key: k, desc: u.desc, amount: u.amount, proxima: p }];
  }).sort((a, b) => a.proxima.localeCompare(b.proxima));
}

export interface Estranha { tipo: 'repetida' | 'alta'; tx: Tx; normal: number }

/** O que entrou de ontem para cá e foge do costume: a mesma cobrança duas vezes ou um valor bem acima do normal daquela loja. */
export function estranhas(txs: Tx[], hoje: string): Estranha[] {
  const l = txs.filter((t) => t.kind === 'expense' && !t.manual && !t.key.startsWith('id:') && t.date <= hoje);
  return l.filter((t) => distancia(t.date, hoje) <= 2).flatMap((t): Estranha[] => {
    const loja = l.filter((x) => x.key === t.key && x.id !== t.id), antes = loja.filter((x) => x.date < t.date);
    const par = loja.find((x) => x.amount === t.amount && x.date <= t.date && distancia(x.date, t.date) <= 1 && (x.date < t.date || x.id < t.id));
    const costume = antes.some((x) => antes.some((y) => y.id !== x.id && y.amount === x.amount && Math.abs(distancia(x.date, y.date)) <= 1));
    if (par && t.amount >= 10 && !costume && !(t.inst && par.inst && t.inst.n !== par.inst.n)) return [{ tipo: 'repetida', tx: t, normal: t.amount }];
    const normal = mediana(antes.map((x) => x.amount));
    return antes.length >= 3 && t.amount >= 100 && t.amount > normal * 3 ? [{ tipo: 'alta', tx: t, normal }] : [];
  });
}

export interface Fechamento { ym: string; total: number; antes: number | null; anoPassado: number | null; categorias: Array<{ id: string | null; valor: number; antes: number }> }
export function fechamento(txs: Tx[], ym: string): Fechamento | null {
  const de = (m: string): Tx[] => txs.filter((t) => t.kind === 'expense' && mes(t) === m), l = de(ym), a = de(addM(ym, -1)), p = de(addM(ym, -12));
  if (!l.length) return null;
  const porCat = (x: Tx[]): Map<string | null, number> => { const m = new Map<string | null, number>(); x.forEach((t) => m.set(t.category, (m.get(t.category) || 0) + t.amount)); return m; }, antes = porCat(a);
  return { ym, total: sum(l), antes: a.length ? sum(a) : null, anoPassado: p.length ? sum(p) : null, categorias: [...porCat(l)].map(([id, valor]) => ({ id, valor, antes: antes.get(id) || 0 })).sort((x, y) => y.valor - x.valor) };
}

export interface Retrospectiva { ano: string; de: string; ate: string; total: number; media: number; maior: { ym: string; valor: number }; categorias: Array<[string | null, number]>; loja: { desc: string; vezes: number; valor: number } | null }
export function retrospectiva(txs: Tx[], ano: string, hoje: string): Retrospectiva | null {
  const l = txs.filter((t) => t.kind === 'expense' && t.date.slice(0, 4) === ano && t.date <= hoje);
  if (!l.length) return null;
  const meses: Mapa<number> = {}, cats = new Map<string | null, number>(), lojas: Mapa<{ desc: string; vezes: number; valor: number }> = {};
  l.forEach((t) => {
    meses[mes(t)] = (meses[mes(t)] || 0) + t.amount;
    cats.set(t.category, (cats.get(t.category) || 0) + t.amount);
    const x = (lojas[t.key] ||= { desc: t.desc, vezes: 0, valor: 0 }); x.vezes++; x.valor += t.amount;
  });
  const ms = Object.keys(meses).sort(), maior = ms.reduce((a, m) => (meses[m]! > meses[a]! ? m : a), ms[0]!), total = sum(l);
  return { ano, de: ms[0]!, ate: ms[ms.length - 1]!, total, media: total / (diffM(ms[0]!, ms[ms.length - 1]!) + 1), maior: { ym: maior, valor: meses[maior]! }, categorias: [...cats].sort((a, b) => b[1] - a[1]), loja: Object.values(lojas).sort((a, b) => b.vezes - a.vezes || b.valor - a.valor)[0] || null };
}

export const metaVencida = (g: Meta, cur: string): boolean => !!g.until && /^\d{4}-\d{2}$/.test(g.until) && diffM(cur, g.until) < 0 && g.saved < g.target;
