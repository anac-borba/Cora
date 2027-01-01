import type { Aba } from './tipos';
import { applyLook, lookNow } from './aparencia';
import { DATA, expenseIn, offlineAt, state, TX } from './estado';
import { locale as LOC } from './idioma';
import { closePop, viewCalendario } from './telas/calendario';
import { viewConfig } from './telas/config';
import { viewFixos } from './telas/fixos';
import { viewGastos } from './telas/gastos';
import { startBubble, stopBubble, viewInicio } from './telas/inicio';
import { viewInvest } from './telas/invest';
import { PQ, viewPenny } from './telas/penny';
import { viewSimular } from './telas/simular';
import { $, $$, CUR, esc, mLong, money, mShort, reduceMotion, TODAY } from './util';

function moveInd(): void {
  const row = document.querySelector<HTMLElement>('.tabs-in'); if (!row) return;
  let ind = row.querySelector<HTMLElement>('.tab-ind');
  if (!ind) { ind = document.createElement('i'); ind.className = 'tab-ind'; ind.setAttribute('aria-hidden', 'true'); row.prepend(ind); }
  const a = row.querySelector<HTMLElement>('.tab[aria-current="page"]'); if (!a) return;
  ind.style.width = a.offsetWidth + 'px'; ind.style.height = a.offsetHeight + 'px';
  ind.style.transform = 'translate(' + a.offsetLeft + 'px,' + a.offsetTop + 'px)';
}
window.addEventListener('resize', moveInd);
function renderBanner(): void {
  const parts: string[] = [];
  if (offlineAt) parts.push('<div class="callout warn">Sem internet: mostrando a última leitura, de ' + esc(new Date(offlineAt).toLocaleString(LOC(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '. Alterações só valem com internet.</div>');
  if (DATA.meta.demo) parts.push('<div class="callout warn">Modo demonstração: todos os valores são fictícios.</div>');
  const exp = DATA.meta.consentExpiresAt;
  if (exp) {
    const days = Math.ceil((new Date(exp + 'T00:00:00').getTime() - Date.now()) / 86400000);
    if (days <= 30) parts.push('<div class="callout warn">A autorização do Open Finance ' + (days > 0 ? 'vence em ' + days + (days > 1 ? ' dias' : ' dia') : 'venceu') + '. Renove no Meu Pluggy para não perder a sincronização.</div>');
  }
  $('#banner').innerHTML = parts.join('');
}
const TELAS: Record<Aba, string> = { inicio: 'Início', gastos: 'Transações', simular: 'Simular uma compra', penny: 'Penny', fixos: 'Fixos', calendario: 'Gastos', invest: 'Investimentos', config: 'Configurações' };
let lastTab: Aba | null = null, lastLook = '';
let tickLast: { key: string; to: number; from: number; t0: number } | null = null;
function tickNumbers(root: ParentNode): void {
  const el = root.querySelector<HTMLElement>('[data-tick]');
  if (!el) { return; }
  const to = parseFloat(el.dataset.tick!), key = state.tab + state.month, dur = 700, now = performance.now();
  if (tickLast && tickLast.key === key && tickLast.to === to && now - tickLast.t0 < dur) { }
  else tickLast = { key, to, from: tickLast ? (tickLast.key === key ? tickLast.to : 0) : to, t0: now };
  const T = tickLast!;
  if (T.from === T.to || reduceMotion()) return;
  const step = (t: number): void => {
    if (!el.isConnected || T !== tickLast) return;
    const p = Math.min(1, (t - T.t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.innerHTML = money(T.from + (T.to - T.from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function render(): void {
  { const lk = JSON.stringify(lookNow()); if (lk !== lastLook) { lastLook = lk; applyLook(); } }
  if (!DATA) return;
  closePop();
  const principal = (t: Aba): boolean => t === 'inicio' || t === 'penny' || t === 'calendario';
  if (lastTab && lastTab !== state.tab && principal(lastTab) && !principal(state.tab)) state.volta = lastTab;
  const shown = state.tab === 'simular' ? 'config' : state.tab;
  $$('.tab').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === shown ? 'page' : 'false'));
  moveInd();
  $('#monthLabel').textContent = state.month.slice(0, 4) === TODAY.slice(0, 4) ? mLong(state.month).replace(/( de)? \d{4}$/, '') : mShort(state.month).replace(/^./, (a) => a.toUpperCase()) + ' ' + state.month.slice(0, 4);
  const mt = state.tab === 'gastos';
  $('.month').hidden = !mt;
  const dockT = state.tab === 'inicio' || state.tab === 'penny' || state.tab === 'calendario';
  { const hb = $('.h-back'), sub = state.tab === 'gastos'; hb.hidden = dockT; hb.dataset.tab = state.volta; hb.textContent = sub ? '‹' : '‹ ' + TELAS[state.volta]; hb.classList.toggle('mini', sub); hb.setAttribute('aria-label', 'Voltar para ' + TELAS[state.volta]); $('#hTitle').hidden = state.tab !== 'calendario'; } $('#dock').hidden = false; $('#sky').hidden = true;
  document.body.classList.remove('dock-off'); document.body.classList.toggle('on-home', state.tab === 'inicio'); document.body.classList.toggle('on-penny', state.tab === 'penny'); document.body.classList.toggle('on-cal', state.tab === 'calendario'); document.body.classList.toggle('on-cfg', state.tab === 'config');
  $$('#dock [data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === (shown === 'gastos' ? 'calendario' : shown) ? 'page' : 'false'));
  $('#pnIn').hidden = state.tab !== 'penny';
  $('#pnChips').innerHTML = (TX.some((t) => t.kind === 'expense' && !t.category) ? [PQ[0]!, ['uncat', 'Arrumar categorias'] as [string, string], ...PQ.slice(1)] : PQ).map((q) => '<button type="button" class="chip-q" data-act="ask" data-id="' + q[0] + '">' + q[1] + '</button>').join('');
  { const un = expenseIn(CUR).filter((t) => !t.category).length; $('#bellDot').hidden = !un; }
  $('#subtitle').textContent = DATA.meta.demo ? 'Dados de exemplo' : 'Itaú';
  const views: Record<Aba, () => string> = { inicio: viewInicio, gastos: viewGastos, simular: viewSimular, penny: viewPenny, fixos: viewFixos, calendario: viewCalendario, invest: viewInvest, config: viewConfig };
  const vw = $('#view'); vw.innerHTML = views[state.tab]();
  $('#tela').textContent = TELAS[state.tab];
  tickNumbers(vw);
  if (lastTab === null) lastTab = state.tab;
  if (state.tab !== lastTab) { vw.classList.remove('go'); void vw.offsetWidth; vw.classList.add('go'); lastTab = state.tab; }
  renderBanner();
  if (state.tab === 'inicio') startBubble(); else stopBubble();
}
