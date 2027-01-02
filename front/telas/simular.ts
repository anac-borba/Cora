import { addM, installment, parseNum, projectPurchase } from '../calc';
import { budgetValue, fixed, plannedMonthly, savedTotal, state, varAvg } from '../estado';
import { BRL, CUR, esc, largura, mName, mShort } from '../util';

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
const VEZES = [0, 1, 2, 3, 6, 12];
/** Zero é Pix; um é o cartão à vista. */
function forma(n: number): Cenario {
  const S = simulate(state.sim.valor, Math.max(2, n)), base = n < 2 ? S.scen[n]! : S.scen.find((x) => x.n === n)!;
  return base;
}
export function saidaSimulador(): string {
  const P = parseNum(state.sim.valor), n = Number(state.sim.pay) || 0, B = budgetValue();
  if (!(P > 0)) return '<p class="tl-v">Escreva o valor da compra.</p>';
  const c = forma(n), sem = c.totals.map((v, i) => v - (i >= c.start && i < c.start + c.n ? c.parcela : 0)), meses = c.totals.slice(0, 9), topo = Math.max(B, ...meses) * 1.06, pior = addM(CUR, c.worst), cabe = c.gap >= 0;
  const como = n === 0 ? 'no Pix' : n === 1 ? 'no cartão' : 'em ' + n + 'x', nome = mName(pior);
  const primeira = [0, 1, 2, 3, 6, 10, 12, 18, 24].filter((k) => k > n).find((k) => forma(k).gap >= 0), guarda = plannedMonthly().v, espera = guarda > 0 ? Math.ceil(P / guarda) : 0, tem = savedTotal();
  const dica = cabe ? '' : primeira ? 'Em ' + primeira + 'x cabe: ' + BRL(forma(primeira).parcela) + ' por mês.' : espera ? 'Juntando ' + BRL(guarda) + ' por mês, você chega lá em ' + espera + (espera > 1 ? ' meses.' : ' mês.') : '';
  return '<h2 class="sm-t ' + (cabe ? 'bom' : 'ruim') + '">' + (cabe ? 'Cabe ' : 'Não cabe ') + como + '</h2><p class="sm-p">' + (c.n > 1 ? BRL(c.parcela) + ' por mês. ' : '') + (cabe ? 'No mês mais apertado, ' + nome + ', ainda sobram ' + BRL(c.gap) + '.' : 'Em ' + nome + ', passa ' + BRL(-c.gap) + ' do combinado.') + (dica ? ' ' + dica : '') + '</p>' +
    '<div class="sm-g" role="img" aria-label="' + esc('Gasto previsto por mês comparado ao combinado de ' + BRL(B)) + '"><i class="sm-b" style="bottom:' + ((B / topo) * 100).toFixed(1) + '%"></i>' + meses.map((v, i) => '<div' + (v > B ? ' class="passa"' : '') + '><i style="height:' + (((v - sem[i]!) / topo) * 100).toFixed(1) + '%"></i><i style="height:' + ((sem[i]! / topo) * 100).toFixed(1) + '%"></i></div>').join('') + '</div><div class="sm-m" aria-hidden="true">' + meses.map((_, i) => '<span>' + esc(mShort(addM(CUR, i))) + '</span>').join('') + '</div>' +
    (P <= tem ? '<p class="tl-p">Com o que você tem guardado dá para pagar à vista, e ficariam ' + BRL(tem - P) + '.</p>' : '');
}
export function viewSimular(): string {
  const n = Number(state.sim.pay) || 0, op = VEZES.includes(n) ? VEZES : [...VEZES, n], campoDe = (k: 'juros' | 'desc' | 'pay', rotulo: string, v: string): string => '<label><span>' + rotulo + '</span><input class="input" inputmode="decimal" data-sim="' + k + '" value="' + esc(v) + '"></label>';
  return '<div class="tl sm"><label class="sm-v"><span>R$</span><input id="s-valor" data-largo style="width:' + largura(state.sim.valor) + '" inputmode="decimal" autocomplete="off" data-sim="valor" placeholder="0" aria-label="Valor da compra (R$)" value="' + esc(state.sim.valor) + '"></label>' +
    '<div class="sm-o" role="group" aria-label="Forma de pagamento">' + op.map((k) => '<button type="button" data-act="pay" data-id="' + k + '" aria-pressed="' + (k === n) + '">' + (k ? k + 'x' : 'Pix') + '</button>').join('') + '</div><div id="s-out">' + saidaSimulador() + '</div>' +
    '<details class="sm-d"><summary>Juros, desconto e mais parcelas</summary><div>' + campoDe('juros', 'Juros do parcelado (% ao mês)', state.sim.juros) + campoDe('desc', 'Desconto no Pix (%)', state.sim.desc) + campoDe('pay', 'Número de parcelas', String(n)) + '</div></details></div>';
}
