import type { TipoFixo } from '../tipos';
import { calIcon, item } from '../blocos';
import { addM, sum } from '../calc';
import { avgTotal, budgetValue, expenseIn, fixed, STORE } from '../estado';
import { ill } from '../ilustracoes';
import { BRL, CUR, esc, mName, money, mShort } from '../util';

export function viewFixos(): string {
  const fx = fixed();
  const now = fx.at(0);
  const B = budgetValue();
  const base = avgTotal() || sum(expenseIn(CUR));
  const typeSum = (t: TipoFixo): number => fx.items.filter((x) => x.type === t && (t !== 'inst' || x.endOffset! >= 0)).reduce((s, x) => s + x.amount, 0);
  const sums: Record<TipoFixo, number> = { inst: typeSum('inst'), sub: typeSum('sub'), bill: typeSum('bill'), other: typeSum('other') };
  const names: Record<TipoFixo, string> = { inst: 'Parcelas', sub: 'Assinaturas', bill: 'Contas e planos', other: 'Outros fixos' };
  const colors: Record<TipoFixo, string> = { inst: 'var(--accent)', sub: '#8B5CF6', bill: '#0D9488', other: '#F59E0B' };
  const keys = (Object.keys(sums) as TipoFixo[]).filter((k) => sums[k] > 0);

  const hideBtn = (k: string): string => '<button type="button" class="btn small" data-act="hide-fixed" data-key="' + esc(k) + '">Não é fixo</button>';
  const section = (type: TipoFixo): string => {
    const l = fx.items.filter((x) => x.type === type).sort((a, b) => b.amount - a.amount);
    if (!l.length) return '';
    return '<section class="card" style="gap:4px"><div class="between"><h2>' + names[type] + '</h2><b class="num">' + BRL(sums[type]) + '</b></div>' +
      l.map((x) => item(x.desc,
        x.type === 'inst' ? 'Parcela ' + x.n + ' de ' + x.total + ' · termina em ' + esc(mShort(addM(CUR, x.endOffset!))) + '/' + addM(CUR, x.endOffset!).slice(2, 4) : 'Todo dia ' + x.day + ' · ' + esc(x.method),
        BRL(x.amount), hideBtn(x.key), x.marked, calIcon(x, 38))).join('') + '</section>';
  };

  let drop: number | null = null;
  for (let i = 1; i <= 12; i++) { if (fx.at(i) < fx.at(i - 1) - 0.005) { drop = i; break; } }
  const callout = drop
    ? 'Em ' + mName(addM(CUR, drop)) + ', quando terminam as parcelas, seus fixos caem para ' + BRL(fx.at(drop)) + ' por mês.'
    : 'Seus fixos devem ficar perto de ' + BRL(now) + ' por mês nos próximos meses.';
  const cols = [0, 1, 2, 3, 4].map((i) => ({ m: addM(CUR, i), v: fx.at(i) }));
  const mx = Math.max.apply(null, cols.map((c) => c.v).concat([1]));
  const hiddenN = Object.keys(STORE.fixedHidden || {}).length;

  const head =
    '<section class="card hero tile">' + ill('calendar', 56, 'corner') + '<div><h2 class="eyebrow">Gastos fixos por mês</h2><div class="big" style="margin-top:6px">' + money(now) + '</div>' +
    '<p class="small muted" style="margin-top:8px">' + Math.round((now / B) * 100) + '% do orçamento' + (base > 0 ? ' · ' + Math.round((now / base) * 100) + '% do que você gasta por mês' : '') + '</p></div>' +
    (keys.length ? '<div class="stack-bar" role="img" aria-label="' + esc(keys.map((k) => names[k] + ' ' + Math.round((sums[k] / now) * 100) + '%').join(', ')) + '">' + keys.map((k) => '<div style="flex:' + sums[k] + ' 1 0;background:' + colors[k] + '"></div>').join('') + '</div>' +
      '<div class="keys" style="margin-top:0">' + keys.map((k) => '<span><i style="background:' + colors[k] + ';border-radius:50%"></i>' + names[k] + ' · ' + Math.round((sums[k] / now) * 100) + '%</span>').join('') + '</div>' : '<p class="muted">Ainda não encontrei gastos que se repetem todo mês. Preciso de pelo menos 3 meses de histórico.</p>') + '</section>';

  const side =
    '<section class="card"><div><h2>Fixos nos próximos meses</h2><p class="sub">Caem quando as parcelas terminam</p></div><div class="mini-cols">' +
    cols.map((c, i) => '<div><div class="col"><i class="' + (i === 0 ? 'on' : '') + '" style="height:' + Math.max(4, Math.round((c.v / mx) * 96)) + 'px"></i></div><div class="mo">' + esc(mShort(c.m)) + '</div><div class="mv">' + Math.round(c.v).toLocaleString('pt-BR') + '</div></div>').join('') +
    '</div><div class="callout">' + esc(callout) + '</div>' +
    '<p class="note">O app marca como fixo o que se repete todo mês com valor parecido, e as parcelas em andamento. Se algo não for fixo, toque em “Não é fixo”.</p>' +
    (hiddenN ? '<button type="button" class="btn small" data-act="restore-fixed">Mostrar os ' + hiddenN + ' ocultos de novo</button>' : '') + '</section>';

  return '<div class="page-h"><h2>Fixos</h2><p>Contas que se repetem todo mês e parcelas em andamento</p></div>' + head + '<div class="row-wrap top"><div class="stack" style="flex:2 1 420px">' + (['inst', 'sub', 'bill', 'other'] as const).map(section).join('') + '</div><div class="stack" style="flex:1 1 300px">' + side + '</div></div>';
}
