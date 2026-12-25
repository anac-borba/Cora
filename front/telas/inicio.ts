import * as servicos from '../servicos';
import { mascot } from '../aparencia';
import { sum } from '../calc';
import { agoText, syncing } from '../dados';
import { budgetValue, DATA, daysInfo, expenseIn, fixed, state, subsOf } from '../estado';
import { calItems } from './calendario';
import { $, BRL, CUR, esc, legivel, mName, money, TODAY } from '../util';

let bubT = 0;
export const stopBubble = (): void => clearInterval(bubT);
export function startBubble(): void {
  clearInterval(bubT);
  const el = $('#bub'); if (!el) return;
  const h = new Date().getHours(), sb = subsOf(CUR), unc = expenseIn(CUR).filter((t) => !t.category).length;
  const msgs = [(h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + ', Ana!'];
  if (sb.total > 0) msgs.push('Você paga ' + BRL(sb.total) + ' por mês em assinaturas.');
  if (unc) msgs.push(unc + (unc > 1 ? ' compras estão sem categoria.' : ' compra está sem categoria.'));
  let i = 0;
  el.innerHTML = '<span></span>'; const tx = $('span', el); el.classList.add('on');
  const show = (): void => { tx.classList.remove('on'); setTimeout(() => { if (!el.isConnected) return; tx.textContent = msgs[i % msgs.length]; tx.classList.add('on'); i++; }, 200); };
  show(); if (msgs.length > 1) bubT = window.setInterval(show, 4200);
}
const BANKS: Record<string, string> = { 'Itaú': '#FF6200', 'Nubank': '#820AD1', 'Inter': '#FF7A00', 'C6 Bank': '#2B2B30', 'Santander': '#EC0000', 'Bradesco': '#CC092F', 'Banco do Brasil': '#0038A8', 'Caixa': '#005CA9', 'Mercado Pago': '#00A6DB', 'PicPay': '#11A858', 'PagBank': '#1BA84C', 'Sicredi': '#3FA110', 'Sicoob': '#00535A' };
function banksCard(): string {
  const by = new Map<string, number>();
  (DATA.accounts || []).filter((a) => (a.kind === 'checking' || a.kind === 'savings') && a.balance != null).forEach((a) => { const n = a.bank || a.name; by.set(n, (by.get(n) || 0) + (a.balance || 0)); });
  if (!by.size) return '';
  const l = Array.from(by).sort((a, b) => b[1] - a[1]), tot = l.reduce((s, x) => s + x[1], 0), neg = (v: number): string => (v < 0 ? '− ' : '') + BRL(Math.abs(v));
  return '<section class="bk" aria-label="Saldo nos bancos"><div class="bk-s">' + l.map(([n, v]) => '<div style="background:' + legivel(BANKS[n] || '#3A3A42') + '"><span translate="no">' + esc(n) + '</span><b class="num">' + neg(v) + '</b></div>').join('') + '</div>' +
    '<div class="bk-t"><small>Saldo nos bancos</small><b class="num">' + neg(tot) + '</b><small>' + l.length + (l.length === 1 ? ' banco' : ' bancos') + '</small></div></section>';
}
export function viewInicio(): string {
  const ym = state.month, B = budgetValue(), left = B - sum(expenseIn(ym));
  const isCur = ym === CUR, di = daysInfo(), perDay = isCur ? di.perDay : 0;
  const I = (d: string): string => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const act = (attr: string, svg: string, label: string): string => '<button type="button" class="hact" ' + attr + '><i>' + I(svg) + '</i><span>' + label + '</span></button>';
  const ch = (d: [string, string, string]): string => '<button class="icon-btn flat" type="button" data-act="' + d[0] + '" aria-label="' + d[1] + '">' + I(d[2]) + '</button>';
  const spent = sum(expenseIn(ym)), td = Number(TODAY.slice(8, 10));
  const dimN = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const used = B > 0 ? Math.min(1, spent / B) : 0, over = B > 0 && spent > B;
  const C = 2 * Math.PI * 68;
  const todayTx = isCur ? expenseIn(CUR).filter((t) => t.date === TODAY) : [];
  const nxt = isCur ? calItems(fixed(), 0).filter((x) => !x.paid && x.d >= td)[0] : null;
  const when = nxt ? (nxt.d === td ? 'hoje' : nxt.d === td + 1 ? 'amanhã' : 'dia ' + nxt.d) : '';
  const cap = isCur ? 'dia ' + td + ' de ' + dimN + (B > 0 ? ' · ' + Math.round((spent / B) * 100) + '% do combinado' : '') : 'mês encerrado';
  const rw = (a: string, b: string, c: string): string => '<div class="hh-rw"><span>' + a + '<small>' + b + '</small></span><b class="num">' + c + '</b></div>';
  const rows = '<div class="hh-rows">' +
    (isCur ? rw('Hoje', todayTx.length ? esc(todayTx.slice(0, 2).map((t) => servicos.nameFor(t.desc)).join(', ')) : 'Nada gasto ainda', todayTx.length ? '− ' + BRL(sum(todayTx)) : BRL(0)) : '') +
    (nxt ? rw('Vence ' + when, esc(servicos.nameFor(nxt.desc)), BRL(nxt.amount)) : '') + '</div>';
  const ring = '<div class="hh-ring"><svg viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="68" class="rg-t"/><circle cx="75" cy="75" r="68" class="rg-v' + (over ? ' over' : '') + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - used)).toFixed(1) + '"/></svg>' + mascot(84, 'idle', 'fl') + '</div>';
  return '<div class="dash hh"><div class="hh-l"><div class="hh-bub" id="bub" aria-live="polite"></div>' + ring + '</div><div class="hh-r">' +
    '<div class="hh-m">' + ch(['prev', 'Mês anterior', '<path d="m15 6-6 6 6 6"/>']) + '<span>' + esc(mName(ym)) + '</span>' + ch(['next', 'Próximo mês', '<path d="m9 6 6 6-6 6"/>']) + '</div>' +
    '<p class="hh-k">' + esc(cap) + '</p>' +
    '<div class="big hh-v" data-tick="' + Math.abs(left).toFixed(2) + '">' + money(Math.abs(left)) + '</div><p class="hh-s">' + (left >= 0 ? 'ainda pode gastar' : 'acima do combinado') + (perDay ? ' · ' + BRL(perDay).replace(/,\d\d$/, '') + ' por dia' : '') + '</p>' +
    rows + '<button type="button" class="hh-sync' + (syncing ? ' spin' : '') + '" data-act="sync"' + (syncing ? ' disabled' : '') + '><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.5M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5M20 20v-4h-4"/></svg><span>' + esc(syncing ? 'Buscando no banco…' : agoText()) + '</span></button>' +
    '<div class="hacts">' + act('data-act="add"', '<path d="M12 5v14M5 12h14"/>', 'Registrar') + act('data-tab="fixos"', '<path d="M17 4l3 3-3 3M4 11V9a2 2 0 0 1 2-2h14M7 20l-3-3 3-3M20 13v2a2 2 0 0 1-2 2H4"/>', 'Fixos') + act('data-tab="invest"', '<path d="M3 17l6-6 4 4 8-8"/>', 'Guardado') + '</div>' + banksCard() + '</div></div>';
}
