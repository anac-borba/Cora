import { DATA } from './estado';
import { enviarAgora } from './dados';
import { $, wait } from './util';

export const LIMITE_MS = 5 * 60_000;
const USO = 'mg-uso', TRAVOU = 'mg-travou', PING_MS = 4 * 60_000;
let ping = Date.now(), saindo = false;

const ler = (): number | null => { try { const v = localStorage.getItem(USO); return v === null ? null : Number(v); } catch { return null; } };
const gravar = (t: number): void => { try { localStorage.setItem(USO, String(t)); } catch { } };
export const vencido = (uso: number | null, agora: number): boolean => uso !== null && agora - uso > LIMITE_MS;
const ligada = (): boolean => !!DATA && !DATA.meta.demo && !$('#app').hidden && !saindo;

export function voltouTravado(): boolean {
  try { const t = sessionStorage.getItem(TRAVOU) === '1'; sessionStorage.removeItem(TRAVOU); return t; } catch { return false; }
}
/** Roda antes de buscar os dados: se passou do tempo, encerra a sessão no servidor. */
export async function conferirAntes(): Promise<void> {
  if (!vencido(ler(), Date.now())) return;
  try { await fetch('/api/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{"travar":true}' }); } catch { return; }
  try { localStorage.removeItem(USO); } catch { }
}
async function travar(): Promise<void> {
  saindo = true;
  $('#app').hidden = true;
  $<HTMLDialogElement>('#dlg').close();
  document.querySelectorAll<HTMLElement>('.cpop,#sheet,#sheetB,#sheetBg,#dock,#pnIn').forEach((e) => { e.hidden = true; });
  await Promise.race([enviarAgora(), wait(4000)]);
  gravar(0);
  try { sessionStorage.setItem(TRAVOU, '1'); } catch { }
  location.reload();
}
export const marcarUso = (): void => { if (ligada()) gravar(Date.now()); };
function conferir(): void {
  if (!ligada()) return;
  const uso = ler();
  if (vencido(uso, Date.now())) { void travar(); return; }
  if (document.visibilityState === 'visible' && Date.now() - ping > PING_MS) {
    ping = Date.now();
    fetch('/api/aparelhos', { credentials: 'same-origin' }).then((r) => { if (r.status === 401) void travar(); }).catch(() => { });
  }
}
let ultima = 0;
const mexeu = (): void => {
  if (Date.now() - ultima < 1000) return;
  ultima = Date.now();
  if (ligada() && vencido(ler(), Date.now())) { void travar(); return; }
  marcarUso();
};
['pointerdown', 'keydown', 'scroll'].forEach((t) => document.addEventListener(t, mexeu, { passive: true, capture: true }));
document.addEventListener('visibilitychange', conferir);
window.addEventListener('pageshow', conferir);
setInterval(conferir, 15_000);
