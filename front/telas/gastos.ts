import type { Grupo, Mapa, Tx } from '../tipos';
import { barRow, groupRows, item } from '../blocos';
import { sum } from '../calc';
import { avgByCat, byCat, catColor, catLabel, catOf, expenseIn, incomeIn, state, TX } from '../estado';
import { pennyNote } from './penny';
import { nameFor } from '../servicos';
import { BRL, esc, mName, strip, TODAY } from '../util';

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
export function txListHtml(): string {
  const l = filteredTx();
  const isIn = state.dir === 'in';
  const head = '<div class="sum-line"><span>' + l.length + (l.length === 1 ? ' transação' : ' transações') + '</span><b class="num">' + (isIn ? '+ ' : '− ') + BRL(sum(l)) + '</b></div>';
  if (!l.length) return head + '<p class="muted" style="padding:16px 0">' + (state.q.trim() ? 'Nada encontrado em nenhum mês.' : flCount() || state.filter !== 'all' ? 'Nada encontrado com esses filtros neste mês.' : isIn ? 'Nenhuma entrada neste mês.' : 'Nenhum gasto neste mês.') + '</p>';
  const shown = state.showAll ? l : l.slice(0, 30);
  return head + groupRows(shown) + (l.length > shown.length ? '<button type="button" class="btn block soft" style="margin-top:8px" data-act="more">Ver mais ' + (l.length - shown.length) + '</button>' : '');
}
const FUNNEL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z"/></svg>';

export function viewGastos(): string {
  const isIn = state.dir === 'in';
  const quick = (isIn ? QUICK_IN : QUICK_OUT).map(([id, l]) => '<button type="button" class="chip" data-act="filter" data-id="' + id + '" aria-pressed="' + (state.filter === id) + '">' + l + '</button>').join('');
  const n = flCount();
  const seg = '<div class="seg" role="group" aria-label="Tipo de transação"><button type="button" data-act="dir" data-id="out" aria-pressed="' + !isIn + '">Saídas</button><button type="button" data-act="dir" data-id="in" aria-pressed="' + isIn + '">Entradas</button></div>';

  let side: string;
  if (isIn) {
    const inc = incomeIn(state.month), incT = sum(inc), outT = sum(expenseIn(state.month));
    const big = inc.slice().sort((a, b) => b.amount - a.amount)[0];
    side = '<section class="card"><div><h2>Resumo de ' + esc(mName(state.month)) + '</h2><p class="sub">O que entrou e o que saiu</p></div><div>' +
      item('Entrou', inc.length + (inc.length === 1 ? ' entrada' : ' entradas'), '<span class="good">+ ' + BRL(incT) + '</span>') +
      item('Saiu', 'Total de gastos', '− ' + BRL(outT)) +
      item('Saldo do mês', big ? 'Maior entrada: ' + esc(big.desc) : '', '<b class="' + (incT - outT >= 0 ? 'good' : 'amber') + '">' + (incT - outT < 0 ? '− ' : '') + BRL(Math.abs(incT - outT)) + '</b>') + '</div>' +
      '<p class="note">Toque em uma entrada para anotar de onde veio (por exemplo, “meu pai me emprestou”) ou para remover o que não é seu, como Pix de clientes da sua mãe.</p>' +
      '<button type="button" class="btn soft" data-act="add-in">+ Lançar entrada</button></section>';
  } else {
    const list = expenseIn(state.month);
    const avg = avgByCat();
    const cur: Mapa<number> = {};
    byCat(list).forEach(([c, v]) => { cur[c] = v; });
    const names = Object.keys(cur).sort((a, b) => Math.max(cur[b] || 0, avg[b] || 0) - Math.max(cur[a] || 0, avg[a] || 0)).slice(0, 8);
    const cmp = names.length
      ? names.map((c) => {
          const v = cur[c] || 0, a = avg[c] || 0;
          const over = a > 0 && v > a;
          return barRow(catLabel(c), BRL(v) + (a > 0 ? ' <span class="muted">de ' + BRL(a) + '</span>' : ''), a > 0 ? (v / a) * 100 : (v > 0 ? 100 : 0), catColor(c), a > 0 ? (over ? '<span class="amber">' + Math.round((v / a) * 100) + '% da sua média · acima</span>' : Math.round((v / a) * 100) + '% da sua média') : 'Sem histórico para comparar', 'data-act="gocat" data-cat="' + esc(c) + '"');
        }).join('')
      : '<p class="muted">Sem dados ainda.</p>';
    side = !names.length ? '' : '<section class="card"><div><h2>Comparado com sua média</h2><p class="sub">Média dos últimos 3 meses · toque para filtrar</p></div><div class="list" style="gap:12px">' + cmp + '</div></section>';
  }

  return '<div class="page-h"><h2>Transações</h2></div>' + pennyNote('gastos') + '<div class="row-wrap top"><section class="card wide" id="txcard"><div class="split" style="align-items:center">' + seg + '</div>' +
    '<div class="search-row"><div style="flex:1 1 auto"><label class="sr-only" for="q">Buscar transação</label><input id="q" class="input" type="search" placeholder="Buscar em todos os meses" value="' + esc(state.q) + '" autocomplete="off"></div>' +
    '<button type="button" class="icon-btn filt" data-act="filter-open" aria-label="Filtros avançados' + (n ? ', ' + n + ' ativos' : '') + '">' + FUNNEL + (n ? '<span class="badge">' + n + '</span>' : '') + '</button></div>' +
    '<div class="chips">' + quick + '</div>' + pillsHtml() + '<div id="txlist">' + txListHtml() + '</div></section>' + side + '</div>';
}
