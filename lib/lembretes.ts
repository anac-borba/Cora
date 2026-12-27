import { addM, budgetValue, detectFixed, diffM, priceChanges, sum } from '../front/calc';
import { reconcile } from '../front/conversa';
import { nameFor } from '../front/servicos';
import type { Guardado, Tx } from '../front/tipos';
import type { AppData } from './types';

export type Lingua = 'pt' | 'en';
export interface Lembrete { id: string; titulo: Record<Lingua, string>; texto: Record<Lingua, string> }

const reais = (n: number): string => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mes = (t: Tx): string => t.date.slice(0, 7);

function transacoes(d: AppData, s: Partial<Guardado>): Tx[] {
  const fora = s.hidden || {}, chaves = s.hideKeys || {}, regras = s.rules || {}, manuais = s.manual || [];
  const lista = d.transactions.filter((t) => !fora[t.id] && !(t.kind !== 'internal' && chaves[(t.dir === 'in' ? 'in:' : 'out:') + t.key])).map((t): Tx => ({ ...t, category: regras[t.key] || t.category }));
  const juntas = reconcile(manuais, lista);
  manuais.filter((m) => !juntas[m.id] && m.kind !== 'income').forEach((m) => lista.push({ id: m.id, date: m.date, desc: m.desc, amount: m.amount, dir: 'out', method: m.method, category: m.category || null, kind: 'expense', key: 'manual:' + m.id, inst: null, manual: true }));
  return lista.filter((t) => t.kind === 'expense');
}

/** Tudo o que vale avisar em `hoje` (AAAA-MM-DD). Quem chama descarta os que já foram enviados. */
export function lembretes(d: AppData, s: Partial<Guardado>, hoje: string): Lembrete[] {
  const tx = transacoes(d, s), cur = hoje.slice(0, 7), out: Lembrete[] = [];
  const [ano, m, dia] = hoje.split('-').map(Number) as [number, number, number];
  const am = new Date(Date.UTC(ano, m - 1, dia + 1)).toISOString().slice(0, 10), dAm = Number(am.slice(8));
  const ultimo = new Date(Date.UTC(Number(am.slice(0, 4)), Number(am.slice(5, 7)), 0)).getUTCDate();
  const pagas = new Set(diffM(cur, am.slice(0, 7)) ? [] : tx.filter((t) => mes(t) === cur).map((t) => t.key));

  const contas = detectFixed(tx, cur, { hidden: s.fixedHidden, marked: s.fixedMarked }).items
    .filter((x) => x.type !== 'inst' && Math.min(x.day || 1, ultimo) === dAm && !pagas.has(x.key))
    .sort((a, b) => b.amount - a.amount);
  if (contas.length) {
    const nomes = contas.map((x) => nameFor(x.desc)), total = reais(sum(contas)), n = contas.length;
    out.push({
      id: 'conta:' + am,
      titulo: n > 1 ? { pt: n + ' contas vencem amanhã', en: n + ' bills due tomorrow' } : { pt: nomes[0] + ' vence amanhã', en: nomes[0] + ' is due tomorrow' },
      texto: n > 1 ? { pt: nomes.join(', ') + ': ' + total, en: nomes.join(', ') + ': ' + total } : { pt: total, en: total }
    });
  }

  priceChanges(tx, cur).filter((p) => p.to > p.from && tx.some((t) => t.key === p.key && mes(t) === cur)).slice(0, 2).forEach((p) => out.push({
    id: 'reajuste:' + p.key + ':' + p.to,
    titulo: { pt: nameFor(p.desc) + ' subiu ' + p.pct + '%', en: nameFor(p.desc) + ' went up ' + p.pct + '%' },
    texto: { pt: 'De ' + reais(p.from) + ' para ' + reais(p.to), en: 'From ' + reais(p.from) + ' to ' + reais(p.to) }
  }));

  const antes = [1, 2, 3].map((i) => sum(tx.filter((t) => mes(t) === addM(cur, -i)))).filter((v) => v > 0);
  const teto = budgetValue(s.budget, antes.length ? antes.reduce((a, v) => a + v, 0) / antes.length : 0);
  const gasto = sum(tx.filter((t) => mes(t) === cur)), pct = Math.floor((gasto / teto) * 100);
  if (pct >= 100) out.push({
    id: 'orcamento:' + cur + ':100',
    titulo: { pt: 'Você passou do combinado', en: 'You are over budget' },
    texto: { pt: 'Saíram ' + reais(gasto) + ' de ' + reais(teto) + ' neste mês.', en: reais(gasto) + ' of ' + reais(teto) + ' spent this month.' }
  });
  else if (pct >= 80) out.push({
    id: 'orcamento:' + cur + ':80',
    titulo: { pt: 'Restam ' + reais(teto - gasto) + ' neste mês', en: reais(teto - gasto) + ' left this month' },
    texto: { pt: 'Você já usou ' + pct + '% do combinado.', en: 'You have used ' + pct + '% of your budget.' }
  });
  return out;
}
