import type { Tx } from './tipos';
import * as servicos from './servicos';
import { catColor, catName, isFixedTx, KEYCAT, NOCAT } from './estado';
import { BRL, CHV, dShort, esc, TODAY } from './util';

export const barRow = (label: string, right: string, pct: number, color: string, extra = '', act = ''): string => {
  const inner =
    '<span class="br-top"><span class="br-l">' + esc(label) + '</span><span class="num br-r">' + right + '</span></span>' +
    '<span class="bar br-bar"><i style="width:' + Math.max(0, Math.min(100, pct)) + '%;background:' + color + '"></i></span>' +
    (extra ? '<span class="note br-note">' + extra + '</span>' : '');
  return act ? '<button type="button" class="rowbtn" ' + act + '>' + inner + '</button>' : '<div class="rowbtn static">' + inner + '</div>';
};

export const logosOn = (): boolean => { try { return localStorage.getItem('mg-logos') !== '0'; } catch { return true; } };
const tile = (bg: string, inner: string, size: number): string => '<span class="ci" style="width:' + size + 'px;height:' + size + 'px;background:' + bg + '" aria-hidden="true">' + inner + '</span>';
const glyphSvg = (d: string, size: number): string => '<svg width="' + Math.round(size * 0.56) + '" height="' + Math.round(size * 0.56) + '" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
export interface ComIcone { desc: string; key?: string; kind?: string; category?: string | null }

export function calIcon(x: ComIcone, size: number): string {
  if (x.kind === 'income') return tile('#16A34A', glyphSvg(servicos.GLYPHS.income, size), size);
  const cat = x.category || KEYCAT[x.key || ''] || NOCAT, b = logosOn() ? servicos.brand(x.desc) : null;
  const logo = b && b.src ? '<span class="ci-b ' + b.mode + '" style="background:' + b.bg + '"><img class="lg" src="' + esc(b.src) + '" alt="" decoding="async" referrerpolicy="no-referrer"' + (b.zoom !== 1 ? ' style="transform:scale(' + b.zoom + ')"' : '') + '></span>' : '';
  return tile(catColor(cat), glyphSvg(servicos.glyph(x.desc, cat), size) + logo, size);
}

export const item = (nm: string, ds: string, vl: string, extra = '', marked = false, icon = ''): string =>
  '<div class="item"><div style="min-width:0;display:flex;align-items:center;gap:11px">' + (icon || '') + '<div style="min-width:0"><div class="nm">' + esc(nm) + (marked ? ' <span class="fxb">marcado por você</span>' : '') + '</div><div class="ds">' + ds + '</div></div></div>' +
  '<div style="display:flex;align-items:center;gap:8px;flex:none"><span class="vl">' + vl + '</span>' + (extra || '') + '</div></div>';

export function dayLabel(d: string): string {
  const dt = new Date(String(d).slice(0, 10) + 'T12:00:00'); const t0 = new Date(TODAY + 'T12:00:00');
  const diff = Math.round((t0.getTime() - dt.getTime()) / 86400000);
  return diff === 0 ? 'Hoje' : diff === 1 ? 'Ontem' : dShort(d);
}
export function groupRows(list: Tx[]): string {
  let last = '';
  return list.map((t) => { const k = String(t.date).slice(0, 10); const h = k !== last ? '<div class="dayh">' + esc(dayLabel(k)) + '</div>' : ''; last = k; return h + txRow(t, true); }).join('');
}
function txRow(t: Tx, compact = false): string {
  const income = t.kind === 'income';
  const cat = income ? 'Entrada' : (t.category ? esc(catName(t.category)) : '<span class="amber">Sem categoria</span>');
  const inst = t.inst ? ' · ' + t.inst.n + '/' + t.inst.total : '';
  const note = t.note ? '<span class="tx-note">' + esc(t.note) + '</span>' : '';
  const inner =
    calIcon(t, 40) +
    '<span class="tx-main"><span class="tx-desc" style="display:block">' + esc(t.desc) + '</span>' +
    '<span class="tx-meta">' + (isFixedTx(t) ? '<span class="fxb" title="Gasto fixo">fixo</span>' : '') + '<span>' + cat + '</span>' + (compact ? (inst ? '<span aria-hidden="true">·</span><span>' + inst.slice(3) + '</span>' : '') : '<span aria-hidden="true">·</span><span>' + esc(t.method) + inst + '</span><span aria-hidden="true">·</span><span>' + dShort(t.date) + '</span>') + '</span>' + note + '</span>' +
    '<span class="tx-amt" style="color:' + (income ? 'var(--good)' : 'var(--text)') + '">' + (income ? '+ ' : '− ') + BRL(t.amount) + '</span>';
  return '<button type="button" class="tx" data-act="tx" data-id="' + esc(t.id) + '">' + inner + '</button>';
}
export const slideHtml = (act: string, id: string, label: string): string => '<div class="slide" data-slide="' + act + '" data-id="' + esc(id) + '"><span class="slide-t">' + label + '</span><button type="button" class="slide-k" aria-label="' + esc(label) + '">' + CHV + '</button></div>';
