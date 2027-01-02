import type { Meta } from '../tipos';
import { addM, fv, goalPace, mRate, sum } from '../calc';
import { avgTotal, DATA, expenseIn, holdings, invCfg, investTotals, plannedMonthly, STORE } from '../estado';
import { anel, linha } from '../linhas';
import { BRL, CUR, esc, money, mShort } from '../util';

export const pct2 = (n: number): string => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
const inteiro = (v: number): string => BRL(v).replace(/,\d\d$/, '');
function situacao(g: Meta): string {
  const falta = Math.max(0, g.target - g.saved), p = goalPace(g, CUR);
  if (!falta) return 'meta atingida';
  if (!p) return 'faltam ' + BRL(falta);
  return p.late ? 'o prazo passou, faltam ' + BRL(falta) : 'guarde ' + BRL(p.needed) + ' por mês até ' + mShort(g.until!) + '/' + g.until!.slice(2, 4);
}
export function viewInvest(): string {
  const tem = holdings(), taxa = invCfg().rate, P = plannedMonthly(), rende = tem * mRate(taxa), metas = STORE.goals || [], inv = (DATA.investments || []).slice().sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const aMao = investTotals().cofrinho == null, base = avgTotal() || sum(expenseIn(CUR)), alvo = base * 6, cobre = base > 0 ? tem / base : 0;
  const numero = aMao ? '<button type="button" class="tl-n" data-act="cofrinho" aria-label="Mudar o saldo do Cofrinho">' + money(tem) + '</button>' : '<div class="tl-n">' + money(tem) + '</div>';
  return '<div class="tl">' + numero + '<p class="tl-s">' + (tem > 0 ? 'rende uns ' + inteiro(rende) + ' por mês' : 'toque para informar o que você já guardou') + '</p><div class="lns">' +
    metas.map((g) => linha(anel(g.target > 0 ? (g.saved / g.target) * 100 : 0, '#8B5CF6'), g.name, situacao(g), inteiro(g.target), 'data-act="goal" data-id="' + esc(g.id) + '"')).join('') +
    (base > 0 ? linha(anel((tem / alvo) * 100, '#0A8FDB'), 'Reserva', 'cobre ' + (cobre >= 10 ? String(Math.round(cobre)) : cobre.toFixed(1).replace('.', ',')) + ' meses de gastos, o ideal são 6', inteiro(alvo)).replace('<b translate="no">', '<b>') : '') + '</div>' +
    '<div class="tl-2"><button type="button" data-act="aporte"><small>Guardando</small><b>' + inteiro(P.v) + ' por mês</b></button><button type="button" data-act="rate"><small>Em ' + esc(mShort(addM(CUR, 12))) + '/' + addM(CUR, 12).slice(2, 4) + '</small><b>' + inteiro(fv(tem, P.v, taxa, 12)) + '</b></button></div>' +
    (inv.length ? '<h2 class="tl-h">Onde está</h2><div class="lns">' + inv.map((i) => linha('', i.name, esc(i.subtype || i.type || 'Investimento') + (i.rate ? ' · ' + i.rate + '%' : ''), BRL(i.balance != null ? i.balance : i.amount))).join('') + '</div>' : '') +
    '<button type="button" class="vz" data-act="goal">Nova meta</button><p class="tl-p">Previsão bruta, a ' + pct2(taxa) + ' ao ano. O rendimento real varia, e há imposto.</p></div>';
}
