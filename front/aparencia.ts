import type { Destaque, Visual } from './tipos';
import { STORE } from './estado';
import { $ } from './util';

const MOON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>';
const SUN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg>';
const SUNPAL: Array<[number, string, string]> = [[5, '#12A8FF', '#FFFFFF'], [11, '#12A8FF', '#FFFFFF'], [17, '#12A8FF', '#FFFFFF'], [20, '#12A8FF', '#FFFFFF']];
function applySun(): void {
  const h = new Date().getHours();
  let c = SUNPAL[SUNPAL.length - 1];
  for (let i = 0; i < SUNPAL.length; i++) if (h >= SUNPAL[i][0] && (i === SUNPAL.length - 1 || h < SUNPAL[i + 1][0])) c = SUNPAL[i];
  if (h < 5) c = SUNPAL[3];
  const r = document.documentElement.style;
  r.setProperty('--sun', c[1]); r.setProperty('--sun-ink', c[2]);
}
applySun(); setInterval(applySun, 600000);
const ACCENTS_OK = (a: unknown): a is Destaque => a === 'blue' || a === 'green' || a === 'violet';
export function applyTheme(t: string): void {
  document.documentElement.dataset.theme = t;
  $('#themeBtn').innerHTML = t === 'dark' ? SUN : MOON;
  try { localStorage.setItem('mg-theme', t); } catch { }
  applyLook();
}
export function initTheme(): void {
  try { const r = JSON.parse(localStorage.getItem('mg-look') || 'null'); if (r && ACCENTS_OK(r.accent)) STORE.look = { accent: r.accent, face: r.face || 'big', body: r.body || 'classic' }; } catch { }
  let t: string | null = null;
  try { t = localStorage.getItem('mg-theme'); } catch { }
  if (t !== 'dark' && t !== 'light') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  applyTheme(t);
}
export const ACCENTS: Record<Destaque, { n: string; c: string }> = { blue: { n: 'Azul', c: '#0A66D9' }, green: { n: 'Verde', c: '#0F7B5F' }, violet: { n: 'Violeta', c: '#6045E0' } };
export const lookNow = (): Visual => Object.assign({ accent: 'blue', face: 'big' }, STORE && STORE.look, { body: 'critter' });
function critterEyes(mood: string): string {
  const e = 'fill:var(--bg)', st = 'fill:none;stroke:var(--bg);stroke-width:5;stroke-linecap:round';
  if (mood === 'happy') return '<path class="eye" style="' + st + '" d="M35 68 Q40.500 57 46 68 M54 68 Q59.500 57 65 68"/>';
  if (mood === 'sleepy') return '<path style="' + st + '" d="M35 66 H46 M54 66 H65"/>';
  if (mood === 'surprised') return '<circle class="eye" style="' + e + '" cx="40.500" cy="64" r="6.500"/><circle class="eye" style="' + e + '" cx="59.500" cy="64" r="6.500"/>';
  const h = mood === 'sad' ? 14 : 20;
  return '<rect class="eye" style="' + e + '" x="36" y="' + (mood === 'sad' ? 62 : 56) + '" width="8" height="' + h + '" rx="4"/><rect class="eye" style="' + e + '" x="56" y="' + (mood === 'sad' ? 62 : 56) + '" width="8" height="' + h + '" rx="4"/>';
}
function bit(mood: string, size: number, float = false): string {
  const vb = [0, 8, 100, 90], w = Math.round((size * 100) / 90);
  return '<svg class="bit' + (float ? ' float' : '') + '" width="' + w + '" height="' + size + '" viewBox="' + vb.join(' ') + '" role="img" aria-label="Mascote Penny"><path class="b" d="M26 44 C22 30 24 16 30 15 C37 14 46 24 48 34 Z"/><path class="b" d="M74 44 C78 30 76 16 70 15 C63 14 54 24 52 34 Z"/><ellipse class="b" cx="50" cy="64" rx="42" ry="33"/>' + critterEyes(mood) + '</svg>';
}
export function corDaBarra(entrando = !document.getElementById('login')!.hidden): void {
  const m = document.getElementById('themeColor') as HTMLMetaElement | null, el = document.documentElement;
  if (m) m.content = getComputedStyle(entrando ? document.getElementById('login')! : el).getPropertyValue(entrando ? '--topo' : '--bg').trim() || '#F5F5F7';
}
export function applyLook(): void {
  const L = lookNow();
  document.documentElement.dataset.accent = L.accent;
  try { localStorage.setItem('mg-look', JSON.stringify(L)); } catch { }
  corDaBarra();
  const bb = document.getElementById('brandBit');
  if (bb) bb.innerHTML = bit('idle', 44, false);
}
export function mascot(size: number, mood: string, cls = ''): string {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2 - Math.PI / 2; const r = 43 * (1 + 0.07 * Math.cos(5 * a + Math.PI)); pts.push([50 + r * Math.cos(a), 52 + r * 0.88 * Math.sin(a)]); }
  const d = pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ') + 'Z';
  const eyes = mood === 'happy'
    ? '<path d="M33 53q5-6 10 0M57 53q5-6 10 0" stroke="#1c1c22" stroke-width="3" fill="none" stroke-linecap="round"/>'
    : '<g class="mq-eye"><ellipse cx="38" cy="52" rx="3.800" ry="6" fill="#16161c"/><ellipse cx="62" cy="52" rx="3.800" ry="6" fill="#16161c"/></g>';
  return '<span class="mq ' + (cls || '') + '" style="--s:' + size + 'px" aria-hidden="true"><svg viewBox="0 0 100 100"><defs><radialGradient id="mqg" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#F3F5FC"/><stop offset="1" stop-color="#BCC7EA"/></radialGradient><clipPath id="mqc"><path d="' + d + '"/></clipPath><filter id="mqb" x="-60%" y="-120%" width="220%" height="340%"><feGaussianBlur stdDeviation="3.500"/></filter></defs>' +
    '<path d="' + d + '" fill="url(#mqg)"/><g clip-path="url(#mqc)"><ellipse cx="37" cy="28" rx="17" ry="8" fill="#fff" opacity=".95" filter="url(#mqb)"/></g>' + eyes + '</svg></span>';
}
