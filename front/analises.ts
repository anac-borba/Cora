import type { Divida, Fixos, Mapa, Tx } from './tipos';
import { addM, overAverage, priceChanges, sum } from './calc';
import { distancia } from './planos';

const mes = (t: Tx): string => t.date.slice(0, 7);
const dia = (t: Tx): number => Number(t.date.slice(8, 10));
const gastos = (txs: Tx[], ate: string): Tx[] => txs.filter((t) => t.kind === 'expense' && t.date <= ate);
const mais = (iso: string, n: number): string => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const semanaDoAno = (iso: string): number => (new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7;
const chaveDe = (t: Tx): string => (t.inst && t.inst.total > 1 ? t.key + '#' + t.inst.total : t.key);
const simples = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const porCategoria = (l: Tx[]): Array<[string, number]> => { const m: Mapa<number> = {}; l.forEach((t) => { m[t.category || ''] = (m[t.category || ''] || 0) + t.amount; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };

/** Dias de tolerância para a cobrança de uma conta que já venceu aparecer no banco. */
export const CARENCIA = 5;
export const aindaVem = (dia: number, hoje: string): boolean => dia >= Number(hoje.slice(8)) - CARENCIA;
/** As contas fixas que ainda vão sair neste mês: o dinheiro está lá, mas já tem dono. */
export function contasAVencer(fx: Fixos, txs: Tx[], hoje: string): number {
  const cur = hoje.slice(0, 7), fim = new Date(Number(cur.slice(0, 4)), Number(cur.slice(5)), 0).getDate(), pagas = new Set(txs.filter((t) => t.kind === 'expense' && mes(t) === cur).map(chaveDe));
  return sum(fx.items.filter((x) => !(x.type === 'inst' && x.endOffset! < 0) && !pagas.has(x.key) && aindaVem(Math.min(x.day || 1, fim), hoje)));
}

export interface Assinatura { key: string; desc: string; amount: number; dia: number; paga: boolean; antes: number | null }
/** Todas as assinaturas, cobradas ou não neste mês, com o preço antigo quando mudou. */
export function assinaturas(txs: Tx[], fx: Fixos, cur: string): Assinatura[] {
  const doMes = txs.filter((t) => t.kind === 'expense' && mes(t) === cur && t.category === 'Assinaturas'), era = new Map(priceChanges(txs, cur).map((p) => [p.key, p.from]));
  const certas = fx.items.filter((x) => x.type === 'sub').map((x): Assinatura => ({ key: x.key, desc: x.desc, amount: x.amount, dia: x.day, paga: doMes.some((t) => t.key === x.key), antes: era.get(x.key) ?? null }));
  const novas = new Map<string, Assinatura>();
  doMes.filter((t) => !certas.some((x) => x.key === t.key)).forEach((t) => { const x = novas.get(t.key); if (x) x.amount += t.amount; else novas.set(t.key, { key: t.key, desc: t.desc, amount: t.amount, dia: dia(t), paga: true, antes: null }); });
  return [...certas, ...novas.values()].sort((a, b) => b.amount - a.amount);
}

/** A média gasta em cada dia da semana nos últimos 90 dias, sem contas fixas, que caem em qualquer dia. Começa na segunda. */
export function porDiaDaSemana(txs: Tx[], fx: Fixos, hoje: string): { medias: number[]; maior: number } | null {
  const fixos = new Set(fx.items.map((x) => x.key)), todos = gastos(txs, hoje), de = [mais(hoje, -90), ...todos.map((t) => t.date).sort().slice(0, 1)].sort().pop()!;
  const l = todos.filter((t) => t.date >= de && !fixos.has(chaveDe(t)) && !(t.inst && t.inst.total > 1));
  if (l.length < 10 || distancia(de, hoje) < 21) return null;
  const soma = Array<number>(7).fill(0), vezes = Array<number>(7).fill(0);
  for (let d = de; d <= hoje; d = mais(d, 1)) vezes[semanaDoAno(d)]!++;
  l.forEach((t) => { soma[semanaDoAno(t.date)]! += t.amount; });
  const medias = soma.map((v, i) => v / Math.max(1, vezes[i]!));
  return { medias, maior: medias.indexOf(Math.max(...medias)) };
}

export interface Motivo { ym: string; parcial: boolean; total: number; normal: number; categorias: Array<{ id: string; valor: number; normal: number }> }
/** Compara o mês com a média dos três anteriores. Nos primeiros dias não há o que comparar, então olha o mês que fechou. */
export function porQue(txs: Tx[], hoje: string): Motivo | null {
  const d = Number(hoje.slice(8)), cur = hoje.slice(0, 7), parcial = d > 5, ym = parcial ? cur : addM(cur, -1), ate = parcial ? d : 31;
  const l = gastos(txs, hoje), de = (m: string): Tx[] => l.filter((t) => mes(t) === m && dia(t) <= ate), antes = [1, 2, 3].map((i) => de(addM(ym, -i))).filter((x) => x.length), agora = de(ym);
  if (!antes.length || !agora.length) return null;
  const normal: Mapa<number> = {}, valor = Object.fromEntries(porCategoria(agora));
  antes.forEach((x) => porCategoria(x).forEach(([c, v]) => { normal[c] = (normal[c] || 0) + v / antes.length; }));
  const categorias = [...new Set([...Object.keys(valor), ...Object.keys(normal)])].map((id) => ({ id, valor: valor[id] || 0, normal: normal[id] || 0 }));
  return { ym, parcial, total: sum(agora), normal: antes.reduce((a, x) => a + sum(x), 0) / antes.length, categorias };
}

/** Comida de casa, remédio e combustível não são sugestão de corte. */
const ESSENCIAL = /mercad(?!o ?livre)|supermerc|atacad|assai|carrefour|hortifruti|acougue|farmac|drog|hospital|clinica|posto|combust/;
export interface Corte { tipo: 'categoria' | 'loja'; id: string; desc: string; vezes: number; poupa: number }
/** Onde dá para gastar menos sem mexer nas contas fixas: categorias acima do normal e lojas de toda semana. */
export function ondeCortar(txs: Tx[], fx: Fixos, hoje: string): Corte[] {
  const cur = hoje.slice(0, 7), fixos = new Set(fx.items.map((x) => x.key)), l = gastos(txs, hoje).filter((t) => !fixos.has(chaveDe(t)) && !(t.inst && t.inst.total > 1));
  const fechados = [1, 2, 3, 4].map((i) => l.filter((t) => mes(t) === addM(cur, -i))), ultimo = fechados[0]!, antes = fechados.slice(1).filter((x) => x.length);
  if (!ultimo.length || !antes.length) return [];
  const media: Mapa<number> = {};
  antes.forEach((x) => porCategoria(x).forEach(([c, v]) => { media[c] = (media[c] || 0) + v / antes.length; }));
  const cats = overAverage(porCategoria(ultimo).filter(([c]) => c), media).slice(0, 3).map((x): Corte => ({ tipo: 'categoria', id: x.c, desc: '', vezes: 0, poupa: x.extra }));
  const tres = fechados.slice(0, 3).filter((x) => x.length), lojas = new Map<string, { desc: string; cat: string; n: number; v: number }>();
  tres.flat().filter((t) => !t.key.startsWith('manual:') && !t.key.startsWith('id:') && !ESSENCIAL.test(simples((t.orig || '') + ' ' + t.desc))).forEach((t) => { const x = lojas.get(t.key) || { desc: t.desc, cat: t.category || '', n: 0, v: 0 }; x.n++; x.v += t.amount; lojas.set(t.key, x); });
  const frequentes = [...lojas].map(([id, x]) => ({ id, ...x, n: x.n / tres.length, v: x.v / tres.length })).filter((x) => x.n >= 3 && x.v >= 40 && !cats.some((c) => c.id === x.cat)).sort((a, b) => b.v - a.v).slice(0, 2);
  return [...cats, ...frequentes.map((x): Corte => ({ tipo: 'loja', id: x.id, desc: x.desc, vezes: Math.round(x.n), poupa: x.v / 2 }))].sort((a, b) => b.poupa - a.poupa);
}

export interface Semana { de: string; ate: string; dias: number[]; total: number; antes: number; topo: string | null }
/** Os últimos sete dias. No domingo, vale a semana que terminou no sábado, a mesma do aviso. */
export function semana(txs: Tx[], hoje: string): Semana {
  const ate = semanaDoAno(hoje) === 6 ? mais(hoje, -1) : hoje, de = mais(ate, -6), l = gastos(txs, ate), agora = l.filter((t) => t.date >= de);
  const dias = Array.from({ length: 7 }, (_, i) => sum(agora.filter((t) => t.date === mais(de, i))));
  return { de, ate, dias, total: sum(agora), antes: sum(l.filter((t) => t.date >= mais(de, -7) && t.date < de)), topo: porCategoria(agora)[0]?.[0] || null };
}

export interface Salario { desc: string; valor: number; dia: number; recebido: string | null }
/** A entrada que se repete: a maior entre as que vieram em pelo menos dois dos três últimos meses fechados. */
export function salario(txs: Tx[], hoje: string): Salario | null {
  const cur = hoje.slice(0, 7), meses = [1, 2, 3].map((i) => addM(cur, -i)), g = new Map<string, Tx[]>();
  txs.filter((t) => t.kind === 'income' && !t.key.startsWith('id:') && t.date <= hoje && mes(t) >= meses[2]!).forEach((t) => g.set(t.key, [...(g.get(t.key) || []), t]));
  const l = [...g.values()].map((x) => x.sort((a, b) => b.date.localeCompare(a.date))).filter((x) => meses.filter((m) => x.some((t) => mes(t) === m)).length >= 2).sort((a, b) => b[0]!.amount - a[0]!.amount)[0];
  if (!l) return null;
  const dias = l.map(dia).sort((a, b) => a - b);
  return { desc: l[0]!.desc, valor: l[0]!.amount, dia: dias[(dias.length - 1) >> 1]!, recebido: l.find((t) => mes(t) === cur)?.date || null };
}

export interface Conta extends Divida { pix: string | null }
/** Quem ainda deve. Uma entrada do mesmo valor, com o nome da pessoa, quita a dívida sozinha. */
export function dividas(l: Divida[], txs: Tx[]): Conta[] {
  const usados = new Set<string>();
  return l.slice().sort((a, b) => a.date.localeCompare(b.date)).map((d) => {
    const t = d.paid ? undefined : txs.find((x) => x.dir === (d.eu ? 'out' : 'in') && x.kind !== 'internal' && !usados.has(x.id) && x.date >= d.date && Math.abs(x.amount - d.amount) < 0.01 && (' ' + simples((x.orig || '') + ' ' + x.desc).replace(/[^a-z0-9]+/g, ' ') + ' ').includes(' ' + simples(d.who) + ' '));
    if (t) usados.add(t.id);
    return { ...d, paid: d.paid || !!t, pix: t ? t.date : null };
  });
}
