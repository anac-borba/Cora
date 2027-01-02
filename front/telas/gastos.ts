import type { Grupo, Tx } from '../tipos';
import { groupRows, soltas } from '../blocos';
import { sum } from '../calc';
import { catLabel, catOf, state, TX } from '../estado';
import { nameFor } from '../servicos';
import { esc, money, strip, TODAY } from '../util';

const QUICK_OUT = [['all', 'Todas'], ['Cartão', 'Cartão'], ['Pix', 'Pix'], ['Boleto', 'Boletos'], ['parc', 'Parcelas'], ['Dinheiro', 'Dinheiro'], ['Outros', 'Outros'], ['uncat', 'Sem categoria']];
const QUICK_IN = [['all', 'Todas'], ['Pix', 'Pix'], ['Dinheiro', 'Dinheiro'], ['Outros', 'Outros']];
export const METHODS = ['Cartão', 'Pix', 'Boleto', 'Transferência', 'Débito', 'Dinheiro', 'Parcelado'];
const isParc = (t: Tx): boolean => !!(t.inst && t.inst.total > 1);
const flCount = (): number => state.fl.methods.length + state.fl.cats.length + state.fl.days.length;
function matchQuick(t: Tx, f: string): boolean {
  if (f === 'all') return true;
  if (f === 'parc') return isParc(t);
  if (f === 'Outros') return !['Cartão', 'Pix', 'Dinheiro', 'Boleto'].includes(t.method);
  if (f === 'uncat') return t.kind === 'expense' && !t.category;
  return t.method === f;
}
export function filteredTx(): Tx[] {
  const want = state.dir === 'in' ? 'income' : 'expense';
  let l = TX.filter((t) => t.kind === want && (state.q.trim() ? t.date <= TODAY : t.date.slice(0, 7) === state.month));
  l = l.filter((t) => matchQuick(t, state.filter));
  const fl = state.fl;
  if (fl.methods.length) l = l.filter((t) => fl.methods.some((m) => (m === 'Parcelado' ? isParc(t) : t.method === m)));
  if (fl.cats.length && want === 'expense') l = l.filter((t) => fl.cats.includes(catOf(t)));
  if (fl.days.length) l = l.filter((t) => fl.days.includes(t.date.slice(8, 10)));
  if (state.q) { const q = strip(state.q).trim(); l = l.filter((t) => strip([t.desc, t.orig, nameFor(t.desc), t.note].join(' ')).includes(q)); }
  return l;
}
function pillsHtml(): string {
  const fl = state.fl;
  const p: string[] = [];
  const pill = (g: Grupo, v: string, label: string): string => '<button type="button" class="pill-x" data-act="fl" data-g="' + g + '" data-v="' + esc(v) + '" aria-label="Remover filtro ' + esc(label) + '">' + esc(label) + ' <span aria-hidden="true">✕</span></button>';
  fl.methods.forEach((m) => p.push(pill('methods', m, m)));
  if (state.dir === 'out') fl.cats.forEach((c) => p.push(pill('cats', c, catLabel(c))));
  fl.days.forEach((d) => p.push(pill('days', d, 'Dia ' + Number(d))));
  return p.length ? '<div class="pills">' + p.join('') + '<button type="button" class="pill-x clear" data-act="fl-clear">Limpar filtros</button></div>' : '';
}
/** O total e a lista do que está filtrado. Com uma busca, vale o histórico inteiro. */
export function txListHtml(): string {
  const l = filteredTx(), isIn = state.dir === 'in', busca = !!state.q.trim(), meses = new Set(l.map((t) => t.date.slice(0, 7))).size;
  if (!l.length) return '<p class="tl-v">' + (busca ? 'Nada encontrado em nenhum mês.' : flCount() || state.filter !== 'all' ? 'Nada encontrado com esses filtros neste mês.' : isIn ? 'Nenhuma entrada neste mês.' : 'Nenhum gasto neste mês.') + '</p>';
  const n = l.length + (isIn ? (l.length > 1 ? ' entradas' : ' entrada') : l.length > 1 ? ' compras' : ' compra'), shown = state.showAll ? l : l.slice(0, 30);
  return '<div class="tl-n menor">' + money(sum(l)) + '</div><p class="tl-s">' + n + (busca && meses > 1 ? ' em ' + meses + ' meses' : '') + '</p>' + (busca ? soltas(shown) : groupRows(shown)) + (l.length > shown.length ? '<button type="button" class="vz" data-act="more">Ver mais ' + (l.length - shown.length) + '</button>' : '');
}
const FUNNEL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 8h14M8 12.500h8M10.500 17h3"/></svg>';

export function viewGastos(): string {
  const isIn = state.dir === 'in', n = flCount();
  const quick = (isIn ? QUICK_IN : QUICK_OUT).map(([id, l]) => '<button type="button" class="chip" data-act="filter" data-id="' + id + '" aria-pressed="' + (state.filter === id) + '">' + l + '</button>').join('');
  return '<div class="tl" id="txcard"><div class="gs-b"><label class="sr-only" for="q">Buscar transação</label><input id="q" type="search" placeholder="Buscar em todos os meses" value="' + esc(state.q) + '" autocomplete="off">' +
    '<button type="button" data-act="filter-open" aria-label="Filtros avançados' + (n ? ', ' + n + ' ativos' : '') + '">' + FUNNEL + (n ? '<span class="badge">' + n + '</span>' : '') + '</button></div>' +
    '<div class="chips"><div class="seg" role="group" aria-label="Tipo de transação"><button type="button" data-act="dir" data-id="out" aria-pressed="' + !isIn + '">Saídas</button><button type="button" data-act="dir" data-id="in" aria-pressed="' + isIn + '">Entradas</button></div>' + quick + '</div>' + pillsHtml() + '<div id="txlist">' + txListHtml() + '</div>' +
    (isIn ? '<button type="button" class="vz" data-act="add-in">Lançar entrada</button>' : '') + '</div>';
}
