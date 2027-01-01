import { addM, installment, parseNum, projectPurchase } from '../calc';
import { budgetValue, fixed, plannedMonthly, savedTotal, state, varAvg } from '../estado';
import { BRL, CUR, esc, mShort } from '../util';

interface Cenario { id: string; label: string; start: number; n: number; parcela: number; total: number; sub: string; totals: number[]; worst: number; gap: number }

export function simulate(valor = state.sim.valor, n = 0): { P: number; dsc: number; scen: Cenario[]; B: number; cur: Cenario } {
  const P = parseNum(valor);
  const jur = parseNum(state.sim.juros) / 100;
  const dsc = Math.min(parseNum(state.sim.desc), 100);
  const pmt = (n: number): number => installment(P, jur, n);
  const pix = P * (1 - dsc / 100);
  const m1 = addM(CUR, 1), m2 = addM(CUR, 2), N = Math.min(48, Math.max(2, Math.round(n || parseNum(state.sim.n)) || 12)), mN = addM(CUR, N);
  const base = [
    { id: 'pix', label: 'Pix à vista', start: 0, n: 1, parcela: pix, total: pix, sub: dsc > 0 ? 'Sai em ' + mShort(CUR) + ', com ' + dsc + '% de desconto' : 'Sai da conta agora' },
    { id: 'card1', label: 'Cartão à vista', start: 1, n: 1, parcela: P, total: P, sub: 'Cai na fatura de ' + mShort(m1) },
    { id: 'card2', label: 'Cartão em 2x', start: 1, n: 2, parcela: pmt(2), total: pmt(2) * 2, sub: mShort(m1) + ' e ' + mShort(m2) },
    ...(N > 2 ? [{ id: 'card12', label: 'Cartão em ' + N + 'x', start: 1, n: N, parcela: pmt(N), total: pmt(N) * N, sub: mShort(m1) + ' a ' + mShort(mN) + '/' + mN.slice(2, 4) }] : [])
  ];
  const va = varAvg(), fx = fixed(), B = budgetValue();
  const scen: Cenario[] = base.map((sc) => ({ ...sc, ...projectPurchase(sc, va, fx, B) }));
  return { P, dsc, scen, B, cur: scen.find((s) => s.id === state.sim.pay) || scen[scen.length - 1]! };
}
export function viewSimular(): string {
  const S = simulate();
  const cur = S.cur;
  const over = cur.totals.filter((v) => v > S.B).length;
  const maxV = Math.max.apply(null, [S.B].concat(cur.totals)) * 1.08;
  const H = 150;
  const worstYM = addM(CUR, cur.worst);
  const worstName = mShort(worstYM) + (worstYM.slice(0, 4) !== CUR.slice(0, 4) ? '/' + worstYM.slice(2, 4) : '');
  const tip = over === 0
    ? 'Cabe no orçamento em todos os meses. O mês mais apertado é ' + worstName + ', com sobra de ' + BRL(cur.gap) + '.'
    : 'Você passaria do orçamento em ' + over + (over > 1 ? ' meses' : ' mês') + '. O pior é ' + worstName + ': ' + BRL(-cur.gap) + ' acima.';
  const saved = savedTotal();
  const cofLine = S.P > 0 ? (S.P <= saved
    ? 'Pagando à vista com o que você tem guardado (' + BRL(saved) + '), ficariam ' + BRL(saved - S.P) + '.'
    : 'O que você tem guardado (' + BRL(saved) + ') não cobre essa compra.') : '';
  const guarda = plannedMonthly().v, espera = guarda > 0 ? Math.ceil(S.P / guarda) : 0;
  const waitLine = S.P > 0 && espera ? 'Juntando ' + BRL(guarda) + ' por mês, você chega a ' + BRL(S.P) + ' em ' + espera + (espera > 1 ? ' meses' : ' mês') + ', sem juros.' : '';

  const opts = S.scen.map((o) =>
    '<button type="button" class="opt" data-act="pay" data-id="' + o.id + '" aria-pressed="' + (o.id === cur.id) + '"><span class="t">' + o.label + '</span><span class="small muted">' + esc(o.sub) + '</span>' +
    '<span class="p">' + (o.n > 1 ? o.n + 'x de ' + BRL(o.parcela) : BRL(o.parcela)) + '</span><span class="small muted">Total: ' + BRL(o.total) + '</span>' +
    '<span class="f ' + (o.gap < 0 ? 'amber' : 'good') + '">' + (o.gap < 0 ? 'Passa ' : 'Sobra ') + BRL(Math.abs(o.gap)) + ' em ' + mShort(addM(CUR, o.worst)) + '</span></button>').join('');

  const bars = cur.totals.map((v) => '<i style="height:' + Math.max(4, Math.round((v / maxV) * H)) + 'px;background:' + (v > S.B ? '#D97706' : 'var(--accent)') + '"></i>').join('');
  const axis = cur.totals.map((_, i) => '<span>' + esc(mShort(addM(CUR, i))) + '</span>').join('');
  const stat = cur.id === 'pix' ? ['Desconto', BRL(S.P * S.dsc / 100)] : ['Juros', BRL(Math.max(0, cur.total - S.P))];

  return '<section class="card"><div><h2 style="font-size:18px;font-weight:700">Simular uma compra</h2><p class="sub">Veja como a compra mexe no seu orçamento de ' + BRL(S.B) + ', mês a mês.</p></div>' +
    '<div class="form-grid"><div><label class="lbl" for="s-valor">Valor da compra (R$)</label><input id="s-valor" class="input" inputmode="decimal" data-sim="valor" value="' + esc(state.sim.valor) + '"></div>' +
    '<div><label class="lbl" for="s-n">Parcelas</label><input id="s-n" class="input" inputmode="numeric" data-sim="n" value="' + esc(state.sim.n) + '"></div>' +
    '<div><label class="lbl" for="s-juros">Juros do parcelado (% ao mês)</label><input id="s-juros" class="input" inputmode="decimal" data-sim="juros" value="' + esc(state.sim.juros) + '"></div>' +
    '<div><label class="lbl" for="s-desc">Desconto no Pix (%)</label><input id="s-desc" class="input" inputmode="decimal" data-sim="desc" value="' + esc(state.sim.desc) + '"></div></div>' +
    '<p class="note">Juros 0 = sem juros. Confira a taxa real na loja ou no app do Itaú.</p></section>' +
    '<div class="grid-opts">' + opts + '</div>' +
    '<section class="card"><div><h2>Seus próximos 13 meses</h2><p class="sub">' + cur.label + ' · de ' + mShort(CUR) + '/' + CUR.slice(2, 4) + ' a ' + mShort(addM(CUR, 12)) + '/' + addM(CUR, 12).slice(2, 4) + '</p></div>' +
    '<div class="stats"><div><div class="k">Valor por mês</div><div class="v">' + (cur.n > 1 ? cur.n + 'x de ' + BRL(cur.parcela) : BRL(cur.parcela) + ' à vista') + '</div></div>' +
    '<div><div class="k">Total pago</div><div class="v">' + BRL(cur.total) + '</div></div><div><div class="k">' + stat[0] + '</div><div class="v">' + stat[1] + '</div></div>' +
    '<div><div class="k">Meses acima do orçamento</div><div class="v">' + over + '</div></div></div>' +
    '<div><div class="chart" role="img" aria-label="' + esc('Gasto previsto por mês comparado ao orçamento de ' + BRL(S.B) + '. ' + tip) + '"><div class="budget" style="bottom:' + Math.round((S.B / maxV) * H) + 'px"></div>' + bars + '</div><div class="axis">' + axis + '</div>' +
    '<div class="keys"><span><i style="background:var(--accent)"></i>Dentro do orçamento</span><span><i style="background:#D97706"></i>Acima do orçamento</span><span><i style="width:14px;height:0;border-top:2px dashed var(--muted);border-radius:0"></i>Orçamento de ' + BRL(S.B) + '</span></div></div>' +
    '<div class="callout">' + esc(tip) + '</div><div class="small muted" style="line-height:1.5">' + esc(cofLine) + '<br>' + esc(waitLine) + '</div>' +
    '<p class="note">Estimativa com base nos seus gastos fixos e na média dos gastos variáveis dos últimos meses. No cartão, o valor sai no vencimento da fatura do mês seguinte.</p></section>';
}
