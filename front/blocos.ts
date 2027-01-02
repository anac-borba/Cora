import type { Tx } from './tipos';
import * as servicos from './servicos';
import { catColor, catName, isFixedTx, KEYCAT, NOCAT } from './estado';
import { BRL, CHV, dShort, esc, TODAY } from './util';

const tile = (bg: string, inner: string, size: number): string => '<span class="ci" style="width:' + size + 'px;height:' + size + 'px;background:' + bg + '" aria-hidden="true">' + inner + '</span>';
const glyphSvg = (d: string, size: number): string => '<svg width="' + Math.round(size * 0.56) + '" height="' + Math.round(size * 0.56) + '" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
/** Logos que já baixaram. Os outros mostram o ícone da categoria e trocam quando chegam, sem quadrado branco. */
const prontos = new Set<string>();
export function logoPronto(img: HTMLImageElement): void { const s = img.getAttribute('src') || ''; prontos.add(s); document.querySelectorAll<HTMLImageElement>('.ci-b:not(.ok) img').forEach((i) => { if (i.getAttribute('src') === s) i.parentElement!.classList.add('ok'); }); }
export function adiantarLogos(l: Array<{ desc: string }>): void {
  new Set(l.map((x) => servicos.brand(x.desc)?.src)).forEach((src) => {
    if (!src || prontos.has(src)) return;
    const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = () => { if (i.naturalWidth >= 48 || /\.svg/.test(src)) { i.setAttribute('src', src); logoPronto(i); } }; i.src = src;
  });
}
export interface ComIcone { desc: string; key?: string; kind?: string; category?: string | null }

export function calIcon(x: ComIcone, size: number): string {
  if (x.kind === 'income') return tile('#16A34A', glyphSvg(servicos.GLYPHS.income, size), size);
  const cat = x.category || KEYCAT[x.key || ''] || NOCAT, b = servicos.brand(x.desc);
  const logo = b && b.src ? '<span class="ci-b ' + b.mode + (prontos.has(b.src) ? ' ok' : '') + '" style="background:' + b.bg + '"><img class="lg" src="' + esc(b.src) + '" alt="" decoding="sync" referrerpolicy="no-referrer"' + (b.zoom !== 1 ? ' style="transform:scale(' + b.zoom + ')"' : '') + '></span>' : '';
  return tile(b && !b.src && b.bg !== '#fff' ? b.bg : catColor(cat), glyphSvg(servicos.glyph(x.desc, cat), size) + logo, size);
}

export function dayLabel(d: string): string {
  const dt = new Date(String(d).slice(0, 10) + 'T12:00:00'); const t0 = new Date(TODAY + 'T12:00:00');
  const diff = Math.round((t0.getTime() - dt.getTime()) / 86400000);
  return diff === 0 ? 'Hoje' : diff === 1 ? 'Ontem' : dShort(d);
}
export function groupRows(list: Tx[]): string {
  let last = '';
  return list.map((t) => { const k = String(t.date).slice(0, 10); const h = k !== last ? '<div class="dayh">' + esc(dayLabel(k)) + '</div>' : ''; last = k; return h + txRow(t, true); }).join('');
}
/** Numa busca cada linha leva a própria data, em vez de um título por dia. */
export const soltas = (list: Tx[]): string => list.map((t) => txRow(t)).join('');
function txRow(t: Tx, compact = false): string {
  const income = t.kind === 'income';
  const cat = income ? 'Entrada' : (t.category ? esc(catName(t.category)) : '<span class="amber">Sem categoria</span>');
  const inst = t.inst ? ' · ' + t.inst.n + '/' + t.inst.total : '';
  const note = t.note ? '<span class="tx-note">' + esc(t.note) + '</span>' : '';
  const inner =
    calIcon(t, 40) +
    '<span class="tx-main"><span class="tx-desc" translate="no" style="display:block">' + esc(servicos.nameFor(t.desc)) + '</span>' +
    '<span class="tx-meta">' + (isFixedTx(t) ? '<span class="fxb" title="Gasto fixo">fixo</span>' : '') + '<span>' + cat + '</span>' + (compact ? (inst ? '<span aria-hidden="true">·</span><span>' + inst.slice(3) + '</span>' : '') : '<span aria-hidden="true">·</span><span>' + esc(t.method) + inst + '</span><span aria-hidden="true">·</span><span>' + dShort(t.date) + '</span>') + '</span>' + note + '</span>' +
    '<span class="tx-amt" style="color:' + (income ? 'var(--good)' : 'var(--text)') + '">' + (income ? '+ ' : '') + BRL(t.amount) + '</span>';
  return '<button type="button" class="tx" data-act="tx" data-id="' + esc(t.id) + '">' + inner + '</button>';
}
export const slideHtml = (act: string, id: string, label: string): string => '<div class="slide" data-slide="' + act + '" data-id="' + esc(id) + '"><span class="slide-t">' + label + '</span><button type="button" class="slide-k" aria-label="' + esc(label) + '">' + CHV + '</button></div>';
