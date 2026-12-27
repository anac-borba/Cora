import { toast } from './avisos';
import { DATA, state } from './estado';
import { get as lingua } from './idioma';
import { render } from './render';

export let avisosOn = false, avisosPode = false, avisosBusy = false;
let chave = '';
const suporta = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pedir = async (body: object): Promise<boolean> => (await fetch('/api/avisos', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).ok;
const bytes = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
const mesma = (s: PushSubscription): boolean => { const k = s.options.applicationServerKey; return !k || String(new Uint8Array(k)) === String(bytes(chave)); };
const redesenhar = (): void => { if (state.tab === 'config') render(); };

async function inscrever(novo: boolean): Promise<boolean> {
  const reg = await navigator.serviceWorker.ready;
  let s = await reg.pushManager.getSubscription();
  if (s && !mesma(s)) { await s.unsubscribe(); s = null; }
  s = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
  return pedir({ acao: 'ligar', sub: s.toJSON(), lingua: lingua(), novo });
}
const limparNumero = (): void => { if (document.visibilityState === 'visible' && 'clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => { }); };
document.addEventListener('visibilitychange', limparNumero);

export async function avisosStatus(): Promise<void> {
  limparNumero();
  if (!suporta() || !DATA || DATA.meta.demo) return;
  try {
    const r = await fetch('/api/avisos', { credentials: 'same-origin' });
    if (!r.ok) return;
    chave = (await r.json()).chave || '';
    avisosPode = !!chave;
    redesenhar();
    if (!chave || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    if (await reg.pushManager.getSubscription()) { avisosOn = await inscrever(false); redesenhar(); }
  } catch { return; }
}
export async function mudarAvisos(): Promise<void> {
  if (avisosBusy) return;
  const ligar = !avisosOn, permissao = ligar ? Notification.requestPermission() : null;
  avisosBusy = true;
  try {
    if (permissao) {
      if (await permissao !== 'granted') toast({ title: 'O iPhone bloqueou os avisos', message: 'Libere em Ajustes → Notificações → Cora.', duration: 5000 });
      else if (await inscrever(true)) avisosOn = true;
      else toast({ title: 'Não consegui agora. Tente de novo.', duration: 3200 });
    } else {
      const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (s) { await pedir({ acao: 'desligar', endpoint: s.endpoint }); await s.unsubscribe(); }
      avisosOn = false;
    }
  } catch { toast({ title: 'Não consegui agora. Tente de novo.', duration: 3200 }); }
  avisosBusy = false;
  redesenhar();
}
