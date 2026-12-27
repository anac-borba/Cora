import type { Botao } from './tipos';
import { actions, removeTx } from './acoes';
import { syncNow } from './dados';
import { parseNum } from './calc';
import { state, TX } from './estado';
import { closeSheet, dlg } from './janelas';
import { saveOut, simOut, tellPenny } from './telas/penny';
import { $, BRL, campo, perto } from './util';

let deslize: { r: HTMLElement; x: number; y: number; dx: number; on: boolean } | null = null;
document.addEventListener('pointerdown', (e) => {
  const r = perto(e, '.tx');
  if (!r || e.pointerType === 'mouse') return;
  deslize = { r, x: e.clientX, y: e.clientY, dx: 0, on: false };
});
document.addEventListener('pointermove', (e) => {
  if (!deslize) return;
  const s = deslize, dx = e.clientX - s.x, dy = e.clientY - s.y;
  if (!s.on) {
    if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    s.on = true;
    s.r.classList.add('swiping');
    prende(s.r, e.pointerId);
  }
  s.dx = Math.min(0, dx);
  s.r.style.transform = 'translateX(' + s.dx + 'px)';
  s.r.style.setProperty('--sw', String(Math.min(1, -s.dx / 90)));
});
function soltaDeslize(): void {
  const s = deslize;
  deslize = null;
  if (!s || !s.on) return;
  s.r.classList.remove('swiping');
  s.r.dataset.swiped = '1';
  setTimeout(() => { delete s.r.dataset.swiped; }, 80);
  s.r.style.transform = '';
  s.r.style.setProperty('--sw', '0');
  const t = s.dx < -90 ? TX.find((x) => x.id === s.r.dataset.id) : undefined;
  if (t) removeTx(t);
}
document.addEventListener('pointerup', soltaDeslize);
document.addEventListener('pointercancel', soltaDeslize);
document.addEventListener('click', (e) => { if (perto(e, '.tx')?.dataset.swiped) { e.stopPropagation(); e.preventDefault(); } }, true);

function prende(el: HTMLElement, ponteiro: number): void {
  try { el.setPointerCapture(ponteiro); } catch { return; }
}
const confirma = (caixa: HTMLElement): void => { actions[caixa.dataset.slide || '']?.(caixa as unknown as Botao); };

let trava: { k: HTMLElement; box: HTMLElement; x: number; max: number; d: number } | null = null;
document.addEventListener('pointerdown', (e) => {
  const k = perto(e, '.slide-k'), box = k?.parentElement;
  if (!k || !box) return;
  trava = { k, box, x: e.clientX, max: box.clientWidth - k.offsetWidth - 8, d: 0 };
  box.classList.add('drag');
  prende(k, e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!trava) return;
  trava.d = Math.max(0, Math.min(trava.max, e.clientX - trava.x));
  trava.k.style.transform = 'translateX(' + trava.d + 'px)';
  trava.box.style.setProperty('--p', String(trava.d / trava.max));
});
function soltaTrava(): void {
  const s = trava;
  trava = null;
  if (!s) return;
  s.box.classList.remove('drag');
  if (s.d < s.max * 0.9) {
    s.k.style.transform = '';
    s.box.style.setProperty('--p', '0');
    return;
  }
  s.box.classList.add('done');
  s.k.style.transform = 'translateX(' + s.max + 'px)';
  setTimeout(() => confirma(s.box), 160);
}
document.addEventListener('pointerup', soltaTrava);
document.addEventListener('pointercancel', soltaTrava);

document.addEventListener('input', (e) => {
  const barra = e.target as HTMLInputElement;
  if (barra.dataset.pv !== undefined) {
    const n = Array.from(document.querySelectorAll('[data-pv]')).indexOf(barra), r = state.chat.flatMap((m) => (m.r?.type === 'sim' ? [m.r] : []))[n];
    if (r) r.amount = parseNum(barra.value) || null;
    $('.pv-o', barra.closest('.pc')!).innerHTML = simOut(barra.value);
    return;
  }
  if (barra.id !== 'sv') return;
  const m = Number(barra.value);
  $('#sv-out').innerHTML = saveOut(m);
  $('#sv-m').textContent = BRL(m).replace(/,00$/, '') + ' por mês';
});
document.addEventListener('submit', (e) => {
  if ((e.target as HTMLElement).id !== 'pnIn') return;
  e.preventDefault();
  const q = campo('#pnq'), t = q.value.trim();
  if (!t) return;
  q.value = '';
  tellPenny(t);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#sheetB').hidden) closeSheet();
  const caixa = perto(e, '.slide-k')?.parentElement;
  if (caixa && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); confirma(caixa); }
});

let puxador: HTMLElement | null = null, puxando: { y: number; d: number } | null = null, atualizando = false;
function noPuxador(): HTMLElement {
  if (puxador) return puxador;
  puxador = document.createElement('div');
  puxador.id = 'ptr';
  puxador.setAttribute('aria-hidden', 'true');
  puxador.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v11M7 12l5 5 5-5"/></svg>';
  document.body.appendChild(puxador);
  return puxador;
}
function mostraPuxador(p: number): void {
  const n = noPuxador();
  n.style.setProperty('--p', String(p));
  n.classList.toggle('ready', p >= 1);
}
async function puxaParaAtualizar(): Promise<void> {
  if (atualizando) return;
  atualizando = true;
  const n = noPuxador();
  n.classList.add('spin');
  await syncNow(false);
  n.classList.remove('spin');
  mostraPuxador(0);
  atualizando = false;
}
const area = $('#scroll');
area.addEventListener('touchstart', (e) => {
  const livre = area.scrollTop <= 0 && e.touches.length === 1 && !dlg().open && !perto(e, '.cup-l,.cpop');
  puxando = livre ? { y: e.touches[0]!.clientY, d: 0 } : null;
}, { passive: true });
area.addEventListener('touchmove', (e) => {
  if (!puxando || atualizando) return;
  if (area.scrollTop > 0 || deslize?.on) { puxando = null; mostraPuxador(0); return; }
  puxando.d = Math.max(0, e.touches[0]!.clientY - puxando.y);
  mostraPuxador(Math.min(1, puxando.d / 90));
}, { passive: true });
area.addEventListener('touchend', () => {
  if (!puxando) return;
  const d = puxando.d;
  puxando = null;
  if (d >= 90) void puxaParaAtualizar(); else mostraPuxador(0);
});
