import { locale as LOC } from './idioma';

export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T => r.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => Array.from(r.querySelectorAll<T>(s));
export const campo = (s: string): HTMLInputElement => $<HTMLInputElement>(s);
export const reais = (n: number | null | undefined): string => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export let oculto = (() => { try { return localStorage.getItem('mg-oculto') === '1'; } catch { return false; } })();
export function esconder(sim: boolean): void { oculto = sim; try { localStorage.setItem('mg-oculto', sim ? '1' : ''); } catch { return; } }
export const semValor = (s: string): string => (oculto ? s.replace(/R\$\s?[\d.]+(?:,\d+)?/g, 'R$ ••••') : s);
export const BRL = (n: number | null | undefined): string => (oculto ? 'R$ ••••' : reais(n));
export const esc = (s: unknown): string => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
export const strip = (s: string | null | undefined): string => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const pad = (n: number): string => String(n).padStart(2, '0');
export const ymdOf = (d: Date): string => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const TODAY = ymdOf(new Date());
export const CUR = TODAY.slice(0, 7);
export const mLong = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const mName = (ym: string): string => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOC(), { month: 'long' }); };
/** O mês sozinho na tela, com maiúscula. No meio de uma frase vale o mName. */
export const mTitulo = (ym: string): string => mName(ym).replace(/^./, (a) => a.toUpperCase());
export const mShort = (ym: string): string => { const [y, m] = ym.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString(LOC(), { month: 'short' }).replace('.', ''); };
export const dShort = (d: string): string => d.slice(8, 10) + ' ' + mShort(d.slice(0, 7));
export const money = (n: number): string => {
  if (oculto) return '<span class="cur">R$</span>••••';
  const parts = Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split(',');
  return '<span class="cur">R$</span>' + (n < 0 ? '−' : '') + parts[0] + '<span class="cents">,' + parts[1] + '</span>';
};
const luz = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function legivel(hex: string, noEscuro = false): string {
  const canais = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), alvo = noEscuro ? 255 : 0, fundo = noEscuro ? luz('#26221D') : 1;
  const mistura = (k: number): string => '#' + canais.map((c) => Math.round(c + (alvo - c) * k).toString(16).padStart(2, '0')).join('');
  for (let k = 0; k < 1; k += 0.04) {
    const cor = mistura(k), [a, b] = [luz(cor), fundo].sort((x, y) => y - x) as [number, number];
    if ((a + 0.05) / (b + 0.05) >= 4.6) return cor;
  }
  return mistura(1);
}
export const perto = (e: Event, s: string): HTMLElement | null => (e.target instanceof Element ? e.target.closest<HTMLElement>(s) : null);
/** Largura de um campo de valor, para ele ficar centralizado com o R$. */
export const largura = (v: string): string => Math.max(1, v.length) + 'ch';
export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const CHV = '<svg class="cv" width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>';
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
