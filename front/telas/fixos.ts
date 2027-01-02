import { aindaVem } from '../analises';
import { calIcon } from '../blocos';
import { addM } from '../calc';
import { budgetValue, fixed, STORE } from '../estado';
import { linha } from '../linhas';
import { nameFor } from '../servicos';
import { BRL, CUR, esc, mName, money, mShort, TODAY } from '../util';
import { calItems } from './calendario';

/** Os fixos do mês na ordem em que vencem; os que já passaram ficam no fim. */
export function viewFixos(): string {
  const fx = fixed(), agora = fx.at(0), B = budgetValue(), hoje = Number(TODAY.slice(8)), l = calItems(fx, 0), falta = l.filter((x) => !x.paid && aindaVem(x.d, TODAY)), ocultos = Object.keys(STORE.fixedHidden || {}).length;
  const volta = ocultos ? '<button type="button" class="vz" data-act="restore-fixed">Mostrar os ' + ocultos + ' ocultos de novo</button>' : '';
  if (!l.length) return '<div class="tl"><p class="tl-v">Ainda não encontrei gastos que se repetem todo mês. Preciso de pelo menos 3 meses de histórico.</p>' + volta + '</div>';
  const queda = Array.from({ length: 12 }, (_, i) => i + 1).find((i) => fx.at(i) < fx.at(i - 1) - 0.005);
  const quando = (x: (typeof l)[number]): string => (x.paid ? 'pago' : x.d < hoje ? 'era dia ' + x.d + ', ainda não chegou' : x.d === hoje ? 'hoje' : x.d === hoje + 1 ? 'amanhã' : (x.certo ? 'dia ' : 'perto do dia ') + x.d) + (x.type === 'inst' ? ' · parcela ' + x.n + ' de ' + x.total : '');
  return '<div class="tl"><div class="tl-n">' + money(agora) + '</div><p class="tl-s">por mês, ' + Math.round((agora / B) * 100) + '% do combinado</p><div class="lns">' +
    falta.concat(l.filter((x) => !falta.includes(x))).map((x) => linha(calIcon(x, 40), nameFor(x.desc), quando(x), BRL(x.amount), 'data-act="fixo" data-key="' + esc(x.key) + '"', x.paid ? ' foi' : '')).join('') + '</div>' +
    (queda ? '<p class="tl-p">Em ' + mName(addM(CUR, queda)) + ', quando terminam as parcelas, seus fixos caem para ' + BRL(fx.at(queda)) + ' por mês.</p>' : '') + volta + '</div>';
}
export function fixoHtml(key: string): string {
  const x = calItems(fixed(), 0).find((i) => i.key === key);
  if (!x) return '';
  const fim = x.type === 'inst' ? addM(CUR, x.endOffset!) : '';
  return '<div class="fo">' + calIcon(x, 56) + '<h2 class="sh-t" translate="no">' + esc(nameFor(x.desc)) + '</h2><div class="tl-n">' + money(x.amount) + '</div><p class="tl-s">' + (fim ? 'Parcela ' + x.n + ' de ' + x.total + ' · termina em ' + esc(mShort(fim)) + '/' + fim.slice(2, 4) : (x.certo ? 'Todo dia ' + x.day : 'Você costuma pagar perto do dia ' + x.day) + ' · ' + esc(x.method)) + '</p>' +
    (fim ? '' : '<label class="tx-l fo-d"><span>Vencimento</span><select id="fo-dia" class="fi" data-key="' + esc(key) + '">' + (x.certo ? '' : '<option value="" selected>Escolher o dia</option>') + Array.from({ length: 31 }, (_, i) => i + 1).map((n) => '<option value="' + n + '"' + (x.certo && n === x.day ? ' selected' : '') + '>dia ' + n + '</option>').join('') + '</select></label>') +
    '<button type="button" class="vz" data-act="hide-fixed" data-key="' + esc(key) + '">Não é fixo</button></div>';
}
