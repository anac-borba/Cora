import type { Aviso } from './tipos';
import { $, $$ } from './util';

const TOAST_MAX = 3;

let toastBox: HTMLElement | null = null;
const relogios = new WeakMap<HTMLElement, number>();
function toastHost(): HTMLElement {
  if (toastBox) return toastBox;
  toastBox = document.createElement('div');
  toastBox.id = 'toasts'; toastBox.setAttribute('role', 'status'); toastBox.setAttribute('aria-live', 'polite');
  try { toastBox.setAttribute('popover', 'manual'); } catch { }
  document.body.appendChild(toastBox);
  return toastBox;
}
function toastLeave(el: HTMLElement): void {
  if (el.dataset.out) return;
  el.dataset.out = '1';
  clearTimeout(relogios.get(el));
  el.style.maxHeight = el.offsetHeight + 'px';
  requestAnimationFrame(() => { el.classList.add('out'); el.style.maxHeight = '0px'; });
  const done = () => { el.remove(); const h = toastBox; if (h && !h.children.length && h.hidePopover) { try { h.hidePopover(); } catch { } } };
  el.addEventListener('transitionend', (ev) => { if (ev.propertyName === 'max-height') done(); });
  setTimeout(done, 700);
}
export function toast(o: Aviso): HTMLElement {
  const box = toastHost();
  if (box.showPopover) { try { box.showPopover(); } catch { } }
  const el = document.createElement('div');
  el.className = 'toast ' + (o.tone || 'default');
  el.innerHTML = '<span class="t-dot" aria-hidden="true"></span><div class="t-tx"><b></b>' + (o.message ? '<span></span>' : '') + '</div>' + (o.action ? '<button type="button" class="t-act"></button>' : '');
  $('b', el).textContent = o.title;
  if (o.message) $('.t-tx span', el).textContent = o.message;
  if (o.action) {
    const acao = o.action, b = $('.t-act', el); b.textContent = acao.label;
    b.addEventListener('click', (ev) => { ev.stopPropagation(); toastLeave(el); try { acao.fn(); } catch { } });
  }
  el.addEventListener('click', () => toastLeave(el));
  box.appendChild(el);
  const live = $$('.toast:not([data-out])', box);
  for (let i = 0; i < live.length - TOAST_MAX; i++) toastLeave(live[i]);
  const d = o.duration === undefined ? 3200 : o.duration;
  if (d > 0) relogios.set(el, window.setTimeout(() => toastLeave(el), d));
  return el;
}
