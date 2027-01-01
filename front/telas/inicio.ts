import * as servicos from '../servicos';
import { mascot } from '../aparencia';
import { addM, sum } from '../calc';
import { agoText, syncing } from '../dados';
import { budgetValue, daysInfo, expenseIn, saldoEmConta, state, subsOf, TX } from '../estado';
import { preverFimDoMes } from '../previsao';
import { proximas } from './calendario';
import { $, BRL, CUR, esc, mName, money, oculto, TODAY, ymdOf } from '../util';

let bubT = 0;
export const stopBubble = (): void => clearInterval(bubT);
export function startBubble(): void {
  clearInterval(bubT);
  const el = $('#bub'); if (!el) return;
  const h = new Date().getHours(), sb = subsOf(CUR), unc = expenseIn(CUR).filter((t) => !t.category).length;
  const msgs = [(h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + ', Ana!'];
  const fim = oculto ? null : preverFimDoMes(saldoEmConta(), TX, TODAY), inteiro = (v: number): string => BRL(v).replace(/,\d\d$/, '');
  if (fim) msgs.push('No fim do mês, sua conta deve ter ' + inteiro(fim.valor) + '. Pode variar ' + inteiro(fim.erro) + '.');
  if (CUR.slice(0, 7) === TODAY.slice(0, 7) && Number(TODAY.slice(8)) <= 7 && expenseIn(addM(CUR, -1)).length) msgs.push('Quer ver como foi ' + mName(addM(CUR, -1)) + '? Me pergunte na Penny.');
  if (sb.total > 0) msgs.push('Você paga ' + BRL(sb.total) + ' por mês em assinaturas.');
  if (unc) msgs.push(unc + (unc > 1 ? ' compras estão sem categoria.' : ' compra está sem categoria.'));
  let i = 0;
  el.innerHTML = '<span></span>'; const tx = $('span', el); el.classList.add('on');
  const show = (): void => { tx.classList.remove('on'); setTimeout(() => { if (!el.isConnected) return; tx.textContent = msgs[i % msgs.length]; tx.classList.add('on'); i++; }, 200); };
  show(); if (msgs.length > 1) bubT = window.setInterval(show, 4200);
}
export function viewInicio(): string {
  const ym = state.month, B = budgetValue(), left = B - sum(expenseIn(ym));
  const isCur = ym === CUR, di = daysInfo(), perDay = isCur ? di.perDay : 0;
  const I = (d: string): string => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ch = (d: [string, string, string]): string => '<button class="icon-btn flat" type="button" data-act="' + d[0] + '" aria-label="' + d[1] + '">' + I(d[2]) + '</button>';
  const spent = sum(expenseIn(ym)), td = Number(TODAY.slice(8, 10));
  const dimN = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const used = B > 0 ? Math.min(1, spent / B) : 0, over = B > 0 && spent > B;
  const C = 2 * Math.PI * 68;
  const todayTx = isCur ? expenseIn(CUR).filter((t) => t.date === TODAY) : [];
  const nxt = isCur ? proximas(31)[0] : null;
  const when = nxt ? (nxt.iso === TODAY ? 'hoje' : nxt.iso === ymdOf(new Date(Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7)) - 1, td + 1)) ? 'amanhã' : 'dia ' + nxt.d) : '';
  const cap = isCur ? 'dia ' + td + ' de ' + dimN + (B > 0 ? ' · ' + Math.round((spent / B) * 100) + '% do combinado' : '') : 'mês encerrado';
  const rw = (a: string, b: string, c: string): string => '<div class="hh-rw"><span>' + a + '<small>' + b + '</small></span><b class="num">' + c + '</b></div>';
  const rows = '<div class="hh-rows">' +
    (isCur ? rw('Hoje', todayTx.length ? esc(todayTx.slice(0, 2).map((t) => servicos.nameFor(t.desc)).join(', ')) : 'Nada gasto ainda', todayTx.length ? '− ' + BRL(sum(todayTx)) : BRL(0)) : '') +
    (nxt ? rw('Vence ' + when, esc(servicos.nameFor(nxt.desc)), BRL(nxt.amount)) : '') + '</div>';
  const ring = '<div class="hh-ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="68" class="rg-t"/><circle cx="75" cy="75" r="68" class="rg-v' + (over ? ' over' : '') + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - used)).toFixed(1) + '"/></svg>' + mascot(84, 'idle', 'fl') + '</div>';
  return '<div class="dash hh"><div class="hh-l"><div class="hh-bub" id="bub" aria-live="polite"></div>' + ring + '</div><div class="hh-r">' +
    '<div class="hh-m">' + ch(['prev', 'Mês anterior', '<path d="m15 6-6 6 6 6"/>']) + '<span>' + esc(mName(ym)) + '</span>' + ch(['next', 'Próximo mês', '<path d="m9 6 6 6-6 6"/>']) + '</div>' +
    (isCur ? '<button type="button" class="hh-k" data-act="budget">' + esc(cap) + '</button>' : '<p class="hh-k">' + esc(cap) + '</p>') +
    '<button type="button" class="big hh-v" data-act="ocultar" aria-label="' + (oculto ? 'Mostrar valores' : BRL(Math.abs(left)) + '. Esconder valores') + '" data-tick="' + Math.abs(left).toFixed(2) + '">' + money(Math.abs(left)) + '</button><p class="hh-s">' + (left < 0 ? 'acima do combinado' : isCur ? 'ainda pode gastar' : 'sobrou') + (perDay ? ' · ' + BRL(perDay).replace(/,\d\d$/, '') + ' por dia' : '') + '</p>' +
    rows + '<button type="button" class="hh-sync' + (syncing ? ' spin' : '') + '" data-act="sync"' + (syncing ? ' disabled' : '') + '><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.5M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5M20 20v-4h-4"/></svg><span>' + esc(syncing ? 'Buscando no banco…' : agoText()) + '</span></button>' +
    '</div></div>';
}
