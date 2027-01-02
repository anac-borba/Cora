import type { Fixo, Fixos, Installment } from '../tipos';
import * as servicos from '../servicos';
import { calIcon } from '../blocos';
import { addM, diffM, sum } from '../calc';
import { expenseIn, fixed, keyOfTx, state, TX } from '../estado';
import { locale as LOC } from '../idioma';
import { render } from '../render';
import { $, $$, BRL, CUR, esc, mName, pad, perto, reduceMotion, TODAY } from '../util';

export type Vencimento = Fixo & { d: number; ym: string; paid: boolean };
interface Item { id?: string; desc: string; key: string; category?: string | null; amount: number; inst: Installment | null; d: number; due?: boolean }
interface Arrasto { sh: HTMLElement; x: number; y: number; id: number; on: boolean; dx: number; w: number; lado: number; v: Virada | null; inicio: number }

export const viewCalendario = (): string => fixedCalendar(fixed());
export function calItems(fx: Fixos, off: number): Vencimento[] {
  const ym = addM(CUR, off);
  const [y, m] = ym.split('-').map(Number);
  const dim = new Date(y, m, 0).getDate();
  const paidKeys = off === 0 ? new Set(expenseIn(CUR).map(keyOfTx)) : new Set();
  return fx.items
    .filter((x) => !(x.type === 'inst' && off > x.endOffset!))
    .map((x) => Object.assign({}, x, { d: Math.min(x.day || 1, dim), ym, paid: paidKeys.has(x.key) }))
    .sort((a, b) => a.d - b.d || b.amount - a.amount);
}
/** As contas que vencem de hoje até daqui a `dias`, mesmo que o mês vire no caminho. */
export function proximas(dias: number): Array<Vencimento & { iso: string }> {
  const [y, m, d] = TODAY.split('-').map(Number), ate = new Date(y, m - 1, d + dias), fim = ate.getFullYear() + '-' + pad(ate.getMonth() + 1) + '-' + pad(ate.getDate());
  return [0, 1].flatMap((off) => calItems(fixed(), off)).filter((x) => !x.paid).map((x) => ({ ...x, iso: x.ym + '-' + pad(x.d) })).filter((x) => x.iso >= TODAY && x.iso <= fim);
}
const calMin = (): number => (TX.length ? Math.max(-60, Math.min(0, diffM(CUR, TX[TX.length - 1].date.slice(0, 7)))) : 0);
function calEntries(fx: Fixos, off: number): Item[] {
  const ym = addM(CUR, off), todayD = Number(TODAY.slice(8, 10));
  const spent: Item[] = off > 0 ? [] : expenseIn(ym).map((t) => ({ id: t.id, desc: t.desc, key: t.key, category: t.category, amount: t.amount, inst: t.inst, d: Number(t.date.slice(8, 10)), due: t.date > TODAY }));
  const due: Item[] = off < 0 ? [] : calItems(fx, off).filter((x) => !x.paid && (off > 0 || x.d >= todayD))
    .map((x) => ({ desc: x.desc, key: x.key, amount: x.amount, inst: x.type === 'inst' ? { n: x.n! + off, total: x.total! } : null, d: x.d, due: true }));
  return spent.concat(due);
}
function fixedCalendar(fx: Fixos): string {
  const c = state.cal, off = c.off, ym = addM(CUR, off);
  const [y, m] = ym.split('-').map(Number);
  const items = calEntries(fx, off), todayD = Number(TODAY.slice(8, 10));
  const spent = sum(items.filter((x) => !x.due)), due = sum(items.filter((x) => x.due));
  const first = new Date(y, m - 1, 1), dim = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const prevDim = new Date(y, m - 1, 0).getDate();
  const cells: Array<{ d: number; out?: boolean }> = [];
  for (let i = 0; i < lead; i++) cells.push({ d: prevDim - lead + 1 + i, out: true });
  for (let d = 1; d <= dim; d++) cells.push({ d });
  while (cells.length % 7 || cells.length < 35) cells.push({ d: cells.length - lead - dim + 1, out: true });
  const byDay: Record<number, Item[]> = {};
  items.forEach((x) => { (byDay[x.d] = byDay[x.d] || []).push(x); });
  const ranked = (its: Item[]): Item[] => its.slice().sort((a, b) => Number(servicos.known(b.desc)) - Number(servicos.known(a.desc)) || b.amount - a.amount);
  const top = Math.max.apply(null, Object.values(byDay).map(sum).concat([1]));
  const heat = (its: Item[]): number => { const k = sum(its) / top; return k >= 0.75 ? 3 : k >= 0.4 ? 2 : k >= 0.15 ? 1 : 0; };
  const cell = (k: { d: number; out?: boolean }): string => {
    if (k.out) return '<div class="cd out"><span>' + k.d + '</span></div>';
    const its = byDay[k.d] || [], isToday = off === 0 && k.d === todayD;
    const tab = isToday || (off !== 0 && k.d === 1) ? 0 : -1;
    const cls = 'cd' + (isToday ? ' today' : '') + (its.length ? ' has' : '') + (off === 0 && its.length && its.every((x) => x.due) ? ' due' : '');
    const inner = its.length
      ? '<span class="cw' + (its.length > 1 ? ' many' : '') + ' h' + heat(its) + '">' + (its.length > 1 ? calIcon(ranked(its)[1], 27) : '') + calIcon(ranked(its)[0], 27) + '<small>' + k.d + '</small></span>'
      : '<span>' + k.d + '</span>';
    return '<button type="button" class="' + cls + '" tabindex="' + tab + '" data-act="cal-day" data-day="' + k.d + '" aria-label="' + k.d + ' de ' + mName(ym) + (its.length ? ', ' + esc(its.map((x) => servicos.nameFor(x.desc) + ' ' + BRL(x.amount)).join(', ')) : ', sem gastos') + '"' + (its.length ? ' aria-haspopup="dialog"' : '') + '>' + inner + '</button>';
  };
  const wk = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const rings = Array.from({ length: 12 }, () => '<i></i>').join('');
  const list = items.slice().sort((a, b) => (c.sort === 'amount' ? b.amount - a.amount : off > 0 ? a.d - b.d : b.d - a.d) || b.amount - a.amount);
  const wd = (x: Item): string => new Date(y, m - 1, x.d).toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
  const linha = (x: Item): string => {
        const inner = calIcon(x, 40) + '<span class="cn"><b translate="no">' + esc(servicos.nameFor(x.desc)) + '</b><span>' + esc(wd(x)) + '</span>' + (x.inst ? '<span>' + x.inst.n + '/' + x.inst.total + '</span>' : '') + '</span><b class="num">' + BRL(x.amount) + '</b>';
        return x.id ? '<button type="button" class="cu" data-act="tx" data-id="' + esc(x.id) + '">' + inner + '</button>' : '<div class="cu">' + inner + '</div>';
      };
  const feitas = list.filter((x) => !x.due), aVencer = list.filter((x) => x.due).sort((a, b) => (c.sort === 'amount' ? b.amount - a.amount : a.d - b.d)), soFuturo = !feitas.length && aVencer.length > 0;
  const rows = list.length
    ? feitas.map(linha).join('') + (feitas.length && aVencer.length ? '<h4 class="cu-t">A vencer</h4>' : '') + aVencer.map(linha).join('')
    : '<p class="muted small" style="padding:12px 0">Nada neste mês.</p>';
  const plus = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const find = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.500 4.500"/></svg>';
  const n = items.filter((x) => !x.due).length;
  return '<section class="fcal" aria-label="Calendário de gastos"><div class="cal-top"><h2>Gastos</h2><div><button type="button" class="ctb" data-act="all-tx">' + find + '<span>Todas as transações</span></button><button type="button" class="ctb dark" data-act="add">' + plus + '<span>Registrar</span></button></div></div>' +
    '<div class="ftot"><div class="num big">' + BRL(off > 0 ? due : spent) + '</div><p>' + (off > 0 ? '<span class="wide">' + items.length + (items.length === 1 ? ' conta' : ' contas') + '</span>' : '<span class="wide">' + n + (n === 1 ? ' compra' : ' compras') + '</span>' + (off === 0 && due > 0 ? '<span>mais ' + BRL(due) + ' a vencer</span>' : '')) + '</p></div>' +
    '<div class="sheet"><div class="rings" aria-hidden="true">' + rings + '</div>' +
    '<div class="ch"><h3 aria-level="2">' + esc(mName(ym).replace(/^./, (a) => a.toUpperCase())) + ' <span>' + y + '</span></h3><div>' + (off ? '<button type="button" class="ctoday" data-act="cal-today">Hoje</button>' : '') + '<button type="button" class="cnav" data-act="cal-prev" aria-label="Mês anterior"' + (off <= calMin() ? ' disabled' : '') + '>&#8249;</button><button type="button" class="cnav" data-act="cal-next" aria-label="Próximo mês"' + (off >= 11 ? ' disabled' : '') + '>&#8250;</button></div></div>' +
    '<div class="cwk">' + wk.map((w) => '<span>' + w + '</span>').join('') + '</div><div class="cg">' + cells.map(cell).join('') + '</div></div>' +
    '<div class="cup"><div class="cup-h"><h3 aria-level="2">' + (off > 0 || soFuturo ? 'Próximas contas' : 'Histórico') + '</h3><div><button type="button" class="csort ic" data-act="all-tx" aria-label="Buscar transação">' + find + '</button><button type="button" class="csort" data-act="cal-sort">' + '<span>' + (c.sort === 'amount' ? 'Por valor' : 'Por data') + '</span><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg></button></div></div><div class="cup-l" tabindex="0" role="region" aria-label="Histórico">' + rows + '</div></div></section>';
}
function reaproveitarLogos(de: Element, para: Element, mover = false): void {
  const prontos = new Map<string, HTMLImageElement[]>();
  de.querySelectorAll<HTMLImageElement>('img.lg').forEach((i) => { if (i.complete && i.naturalWidth) { const l = prontos.get(i.src) || []; l.push(i); prontos.set(i.src, l); } });
  para.querySelectorAll<HTMLImageElement>('img.lg').forEach((i) => {
    const l = prontos.get(i.src);
    if (l && l.length) i.replaceWith(mover && l.length > 1 ? l.pop()! : l[0].cloneNode(true));
  });
}
export function sortCal(): void {
  state.cal.sort = state.cal.sort === 'date' ? 'amount' : 'date';
  const el = document.querySelector('.fcal .cup');
  if (!el) { render(); return; }
  const t = document.createElement('template');
  t.innerHTML = fixedCalendar(fixed());
  const novo = t.content.querySelector('.cup')!, lista = el.querySelector('.cup-l')!;
  reaproveitarLogos(lista, novo, true);
  lista.replaceChildren(...novo.querySelector('.cup-l')!.childNodes);
  lista.scrollTop = 0;
  const rotulo = (r: Element): Element => r.querySelector('[data-act="cal-sort"] span')!;
  rotulo(el).textContent = rotulo(novo).textContent;
}
function dockSomeAoRolar(): void {
  let alvo: EventTarget | null = null, y = 0, volta = 0;
  document.addEventListener('scroll', (e) => {
    const l = e.target;
    if (!(l instanceof HTMLElement) || !l.classList.contains('cup-l')) return;
    if (alvo !== l) { alvo = l; y = 0; }
    const n = Math.max(0, Math.min(l.scrollTop, l.scrollHeight - l.clientHeight)), d = n - y;
    y = n;
    volta = d < 0 ? volta - d : 0;
    if (n < 24 || volta > 12) document.body.classList.remove('dock-off');
    else if (d > 2) document.body.classList.add('dock-off');
  }, { passive: true, capture: true });
  $('#dock').addEventListener('focusin', () => document.body.classList.remove('dock-off'));
}
export function refreshCal(focusDay?: number): void {
  const el = document.querySelector('.fcal');
  if (!el) { render(); return; }
  const t = document.createElement('template');
  t.innerHTML = fixedCalendar(fixed());
  const novo = t.content.firstElementChild!;
  document.body.classList.remove('dock-off');
  $('#view').classList.remove('go');
  reaproveitarLogos(el, novo);
  ['.ftot', '.sheet', '.cup'].forEach((q) => {
    const de = el.querySelector(q)!, para = novo.querySelector(q)!;
    if (de.outerHTML !== para.outerHTML) de.replaceWith(para);
  });
  if (focusDay) { const b = document.querySelector<HTMLElement>('.fcal .cd[data-day="' + focusDay + '"]'); if (b) b.focus({ preventScroll: true }); }
}
interface Virada { mover: (p: number) => void; soltar: (vira: boolean, ja?: boolean) => void }
let virada: Virada | null = null;
const ANGULO = 92, TEMPO = 460;
const folhaDe = (off: number): HTMLElement => {
  const c = state.cal, era = c.off, t = document.createElement('template');
  c.off = off; t.innerHTML = fixedCalendar(fixed()); c.off = era;
  const el = t.content.firstElementChild as HTMLElement, atual = document.querySelector('.fcal');
  if (atual) reaproveitarLogos(atual, el);
  return el;
};
const miolo = (sh: Element): ChildNode[] => Array.from(sh.childNodes).filter((n) => !(n instanceof Element && n.matches('.rings,.fl-p,.fl-s')));

/** Meses de cinco e seis semanas têm alturas diferentes: a lista desliza até o lugar novo em vez de pular. */
function escorregar(lista: HTMLElement, antes: number): void {
  const pulo = antes - lista.offsetTop;
  if (pulo) lista.animate([{ transform: 'translateY(' + pulo + 'px)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
/** Uma folha presa nas argolas: ao avançar, a atual sobe e mostra a seguinte; ao voltar, a anterior desce por cima. Só gira e muda a opacidade, o que o aparelho anima sem redesenhar a tela. */
function abrirVirada(delta: number): Virada | null {
  virada?.soltar(true, true);
  const c = state.cal, n = Math.min(11, Math.max(calMin(), c.off + delta)), sh = document.querySelector<HTMLElement>('.fcal .sheet'), cup = document.querySelector<HTMLElement>('.fcal .cup');
  if (n === c.off || !sh || !cup) return null;
  closePop();
  const novo = folhaDe(n), deAgora = miolo(sh), doNovo = miolo(novo.querySelector('.sheet')!), altura = sh.offsetHeight, topo = cup.offsetTop;
  const folha = document.createElement('div'), sombra = document.createElement('i'), luz = document.createElement('i'), avanca = delta > 0;
  folha.className = 'fl-p'; folha.inert = true; folha.setAttribute('aria-hidden', 'true'); sombra.className = 'fl-s'; luz.className = 'fl-l';
  if (avanca) { folha.style.height = altura + 'px'; folha.append(...deAgora); sh.append(...doNovo); } else folha.append(...doNovo);
  folha.append(luz); sh.append(sombra, folha);
  const escuro = document.documentElement.dataset.theme === 'dark';
  const quadros = (p: number): [Keyframe, Keyframe, Keyframe] => [{ transform: 'perspective(1500px) rotateX(' + (p * ANGULO).toFixed(2) + 'deg)', opacity: p > 0.86 ? (1 - p) / 0.14 : 1 }, { opacity: escuro ? 0.22 * (1 - p) : 0.07 * (1 - p) }, { opacity: escuro ? 0.3 * p : 0.09 * p }];
  let p = avanca ? 0 : 1, acabou = false, solta: boolean | null = null;
  const por = (v: number): void => { p = v; [folha, sombra, luz].forEach((e, i) => Object.assign(e.style, quadros(v)[i])); };
  let trocou = false;
  const trocarLista = (desliza: boolean): void => {
    const el = document.querySelector('.fcal');
    if (trocou || !el || !cup.isConnected) return;
    trocou = true;
    document.body.classList.remove('dock-off');
    ['.ftot', '.cup'].forEach((q) => { const para = novo.querySelector(q); if (para) el.querySelector(q)?.replaceWith(para); });
    const lista = el.querySelector<HTMLElement>('.cup');
    if (lista && desliza) escorregar(lista, topo);
  };
  const fechar = (ficouNovo: boolean): void => {
    if (acabou) return;
    if (ficouNovo) trocarLista(false);
    acabou = true; virada = null;
    folha.remove(); sombra.remove();
    const fica = document.querySelector<HTMLElement>('.fcal .cup'), antes = fica?.offsetTop || 0;
    miolo(sh).forEach((x) => x.remove());
    sh.append(...(ficouNovo ? doNovo : deAgora));
    if (fica) escorregar(fica, antes);
  };
  por(p);
  virada = {
    mover: (v) => por(avanca ? v : 1 - v),
    soltar: (vira, ja = false) => {
      if (acabou) return;
      if (solta !== null) { if (ja) fechar(solta); return; }
      solta = vira;
      const fim = vira === avanca ? 1 : 0, dura = ja ? 0 : Math.max(160, TEMPO * Math.abs(fim - p)), passos = [0, 0.25, 0.5, 0.75, 0.86, 1].map((k) => p + (fim - p) * k);
      if (vira) {
        c.off = n;
        if (ja) trocarLista(false); else setTimeout(() => trocarLista(true), 48);
      }
      if (ja) { fechar(vira); return; }
      const opcoes: KeyframeAnimationOptions = { duration: dura, easing: p === 0 || p === 1 ? 'cubic-bezier(.45,.05,.3,1)' : 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' };
      const a = [folha, sombra, luz].map((e, i) => e.animate(passos.map((v) => quadros(v)[i]!), opcoes));
      a[0]!.onfinish = () => fechar(vira);
    }
  };
  return virada;
}
export function calGo(delta: number): boolean {
  if (reduceMotion()) {
    const c = state.cal, n = Math.min(11, Math.max(calMin(), c.off + delta));
    if (n === c.off) return false;
    closePop(); c.off = n; refreshCal();
    return true;
  }
  const v = abrirVirada(delta);
  v?.soltar(true);
  return !!v;
}
let pop: { el: HTMLElement; day: number } | null = null;
export function closePop(back = false): void {
  if (!pop) return;
  const p = pop; pop = null;
  p.el.classList.remove('on');
  $$('.fcal .cd.sel').forEach((b) => b.classList.remove('sel'));
  if (back) { const b = document.querySelector<HTMLElement>('.fcal .cd[data-day="' + p.day + '"]'); if (b) b.focus({ preventScroll: true }); }
  setTimeout(() => p.el.remove(), reduceMotion() ? 0 : 240);
}
export function openPop(day: number): void {
  closePop();
  const its = calEntries(fixed(), state.cal.off).filter((x) => x.d === day).sort((a, b) => b.amount - a.amount);
  const cell = document.querySelector('.fcal .cd[data-day="' + day + '"]');
  if (!its.length || !cell) return;
  const ym = addM(CUR, state.cal.off), at = (cell.querySelector('.ci') || cell).getBoundingClientRect();
  const title = new Date(ym + '-' + pad(day) + 'T12:00:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'long' });
  const el = document.createElement('div');
  el.className = 'cpop';
  el.innerHTML = '<div class="cp-bg" data-act="cal-close"></div><div class="cp-in" role="dialog" aria-label="Gastos de ' + day + ' de ' + esc(mName(ym)) + '" tabindex="-1"><div class="cp-h"><span>' + esc(title) + '</span>' + (its.length > 1 ? '<span class="num">' + BRL(sum(its)) + '</span>' : '') + '</div><div class="cp-l">' +
    its.map((i) => { const inner = calIcon(i, 24) + '<span class="cp-n" translate="no">' + esc(servicos.nameFor(i.desc)) + '</span><b class="num">' + BRL(i.amount) + '</b>'; return i.id ? '<button type="button" class="cp-r" data-act="tx" data-id="' + esc(i.id) + '">' + inner + '</button>' : '<div class="cp-r">' + inner + '</div>'; }).join('') + '</div></div>';
  document.body.appendChild(el);
  const box = $('.cp-in', el), w = box.offsetWidth, h = box.offsetHeight, x = at.left + at.width / 2;
  const left = Math.min(window.innerWidth - w - 12, Math.max(12, x - w / 2)), below = at.top - 9 - h < 8;
  const px = Math.min(w - 18, Math.max(18, x - left));
  box.style.cssText = 'left:' + left + 'px;top:' + (below ? at.bottom + 11 : at.top - 9 - h) + 'px;--px:' + px + 'px;transform-origin:' + px + 'px ' + (below ? '-7px' : 'calc(100% + 7px)');
  box.classList.toggle('below', below);
  cell.classList.add('sel');
  pop = { el, day };
  void el.offsetWidth;
  el.classList.add('on');
  box.focus({ preventScroll: true });
}
function calKey(e: KeyboardEvent): void {
  const c = state.cal;
  if (e.key === 'PageDown' || e.key === 'PageUp') { e.preventDefault(); calGo(e.key === 'PageDown' ? 1 : -1); const nb = document.querySelector<HTMLElement>('.fcal .cd[tabindex="0"]'); if (nb) nb.focus({ preventScroll: true }); return; }
  const passos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }, step = passos[e.key];
  const cur = perto(e, '.cd[data-day]');
  if (!step || !cur) return;
  e.preventDefault();
  const [y, m] = addM(CUR, c.off).split('-').map(Number), dim = new Date(y, m, 0).getDate();
  const next = Math.min(dim, Math.max(1, Number(cur.dataset.day) + step));
  $$('.fcal .cd[tabindex="0"]').forEach((b) => { b.tabIndex = -1; });
  const b = document.querySelector<HTMLElement>('.fcal .cd[data-day="' + next + '"]');
  if (b) { b.tabIndex = 0; b.focus(); }
}
export function calDrag(): void {
  dockSomeAoRolar();
  let st: Arrasto | null = null, moved = false;
  const root = $('#scroll');
  root.addEventListener('pointerdown', (e) => {
    const sh = perto(e, '.fcal .sheet');
    if (!sh || e.button > 0 || reduceMotion() || perto(e, '.cnav')) return;
    st = { sh, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, dx: 0, w: sh.offsetWidth, lado: 0, v: null, inicio: 0 };
  });
  root.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (Math.abs(dy) > 10) st = null; return; }
      st.on = true; try { st.sh.setPointerCapture(e.pointerId); } catch { }
      st.sh.style.transition = 'none'; st.inicio = performance.now();
    }
    st.dx = dx;
    const lado = dx < 0 ? 1 : -1;
    if (st.lado !== lado) { st.v?.soltar(false, true); st.lado = lado; st.v = abrirVirada(lado); }
    const t = Math.min(1, Math.abs(dx) / (st.w * 0.85));
    if (st.v) st.v.mover(t); else st.sh.style.transform = 'translate3d(' + dx * 0.12 + 'px,0,0)';
  });
  const end = (): void => {
    if (!st) return;
    const { sh, on, dx, w, v, inicio } = st; st = null;
    if (!on) return;
    moved = true; setTimeout(() => { moved = false; }, 60);
    if (v) { v.soltar(Math.abs(dx) > w * 0.3 || (Math.abs(dx) > 24 && Math.abs(dx) / (performance.now() - inicio) > 0.35)); return; }
    sh.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)'; sh.style.transform = '';
    sh.addEventListener('transitionend', () => { sh.style.transition = ''; }, { once: true });
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
  document.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('scroll', (e) => { if (!perto(e, '.cpop')) closePop(); }, { passive: true, capture: true });
  window.addEventListener('resize', () => closePop());
  document.addEventListener('keydown', (e) => {
    if (pop && e.key === 'Escape') { e.preventDefault(); closePop(true); return; }
    if (perto(e, '.fcal')) calKey(e);
  });
}
