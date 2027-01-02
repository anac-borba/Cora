import type { Dados, Falha, Lancamento, Tx } from './tipos';
import * as armazenamento from './armazenamento';
import { apagarInstantaneo, guardarInstantaneo, lerInstantaneo } from './instantaneo';
import { igual, Nuvem } from './sincronia';
import { toast } from './avisos';
import { seenFor } from './conversa';
import { show, showProblem } from './entrar';
import { buildTx, catsList, DATA, offlineAt, setCdi, setData, setStore, state, STORE } from './estado';
import { closeDlg } from './janelas';
import { render } from './render';
import { $, TODAY, wait, ymdOf } from './util';

['mg-offline', 'mg-cofre', 'mg-snap'].forEach((k) => { try { localStorage.removeItem(k); } catch { } });
let storeMode: 'server' | 'local' = 'local', saveTimer = 0, ultimoErro = 0;
let abertoDe = 0;
export let syncing = false, lastAutoSync = 0;
export function agoText(): string {
  const m = DATA && DATA.meta; if (!m) return '';
  if (m.demo) return 'Dados de demonstração';
  const t = Date.parse(m.itemUpdatedAt || m.generatedAt); if (!t) return '';
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  return 'Atualizado ' + (min < 1 ? 'agora' : min < 60 ? 'há ' + min + ' min' : min < 1440 ? 'há ' + Math.round(min / 60) + ' h' : 'há ' + Math.round(min / 1440) + ' d');
}
function syncUI(): void {
  const b = document.querySelector<HTMLButtonElement>('.hh-sync'); if (!b) return;
  b.classList.toggle('spin', syncing);
  $('span', b).textContent = syncing ? 'Buscando no banco…' : agoText();
  b.disabled = syncing;
}
export async function syncNow(silent: boolean): Promise<void> {
  if (syncing || !DATA) return;
  syncing = true; syncUI();
  const before = DATA.transactions.length;
  try {
    let r = await fetch('/api/data?sync=start', { method: 'POST', credentials: 'same-origin' });
    if (r.status === 401) { show('login'); return; }
    let status = 'UPDATED';
    if (r.ok) {
      const t0 = Date.now();
      await wait(3000);
      while (Date.now() - t0 < 70000) {
        const s = await (await fetch('/api/data?sync=status', { credentials: 'same-origin' })).json();
        status = s.status || 'UPDATED';
        if (status !== 'UPDATING') break;
        await wait(3000);
      }
    }
    if (await fetchData(true)) {
      buildTx(); render(); guardarParaAbrir();
      const n = DATA.transactions.length - before;
      if (status === 'LOGIN_ERROR' || status === 'WAITING_USER_INPUT') toast({ title: 'O banco pediu autorização', message: 'Entre no Meu Pluggy e autorize o Itaú de novo.', tone: 'error' });
      else if (n > 0) toast({ title: n === 1 ? '1 transação nova' : n + ' transações novas', tone: 'success', duration: 2600 });
      else if (!silent) toast({ title: 'Tudo em dia', message: 'Nenhuma transação nova.', tone: 'success', duration: 2200 });
    }
  } catch (e) {
    if (!silent) toast({ title: 'Sem conexão', message: 'Tente de novo em instantes.', tone: 'error' });
  } finally { syncing = false; syncUI(); }
}
export function autoSync(): void {
  if (!DATA || DATA.meta.demo || syncing || Date.now() - lastAutoSync < 10 * 60000) return;
  const t = Date.parse(DATA.meta.itemUpdatedAt || DATA.meta.generatedAt) || 0;
  if (Date.now() - t < 20 * 60000) return;
  lastAutoSync = Date.now(); syncNow(true);
}
/** O dia de hoje é lido ao abrir. Se o app atravessou a meia-noite aberto, ele recarrega, depois de salvar e sem interromper o que está sendo escrito. */
async function trocarDeDia(): Promise<boolean> {
  if (!DATA || ymdOf(new Date()) === TODAY) return false;
  const aberta = document.querySelector<HTMLDialogElement>('#dlg[open]');
  if (aberta) { aberta.addEventListener('close', () => { void trocarDeDia(); }, { once: true }); return true; }
  if (document.querySelector<HTMLInputElement>('#pnq')?.value) return true;
  await enviarAgora(); guardarParaAbrir();
  location.reload();
  return true;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('#scroll')) void trocarDeDia().then((trocou) => { if (!trocou) autoSync(); }); });
window.setInterval(() => { if (document.visibilityState === 'visible') void trocarDeDia(); }, 60000);
export async function buscarTaxa(): Promise<void> {
  if (DATA.meta.demo) return;
  try { const v = Number((await (await fetch('/api/data?taxa=1', { credentials: 'same-origin' })).json()).cdi); if (v > 0) setCdi(v); } catch { return; }
}
export async function fetchData(refresh: boolean): Promise<boolean> {
  let r: Response;
  try { r = await fetch('/api/data' + (refresh ? '?refresh=1' : ''), { credentials: 'same-origin' }); } catch (e) {
    if (abertoDe) { setData(DATA, abertoDe); return true; }
    throw e;
  }
  if (r.status === 401) { abertoDe = 0; await apagarInstantaneo(); show('login'); return false; }
  let j: unknown = null;
  try { j = await r.json(); } catch { }
  if (!r.ok) {
    if (!abertoDe) { showProblem(r.status, j as Falha | null); return false; }
    toast({ title: 'Não consegui atualizar agora', message: 'Mostrando a última leitura.', duration: 3200 });
    return true;
  }
  setData(j as Dados);
  return true;
}
/** Abre na hora com a última leitura, e o que é novo entra em seguida. */
export async function abrirRapido(): Promise<boolean> {
  const i = await lerInstantaneo();
  if (!i) return false;
  storeMode = 'server'; abertoDe = i.at;
  setData(i.data);
  setStore(nuvem.abrir(armazenamento.withDefaults(i.store), i.rev)); fotografar(true);
  if (!state.chat.length && Array.isArray(i.chat)) state.chat = i.chat.filter((m) => m.r?.type !== 'receipt' || m.r.stage === 'ask');
  return true;
}
const essencial = (): unknown => ({ ...DATA, meta: { ...DATA.meta, generatedAt: '', itemUpdatedAt: '' }, store: STORE, offline: offlineAt });
export const mudouDesde = (antes: unknown): boolean => !igual(antes, JSON.parse(JSON.stringify(essencial())));
export const foto = (): unknown => JSON.parse(JSON.stringify(essencial()));
export function guardarParaAbrir(): void {
  if (storeMode === 'server' && !offlineAt) void guardarInstantaneo({ data: DATA, store: STORE, rev: nuvem.versao, at: Date.now(), chat: state.chat.slice(-30) });
}
export { syncUI };
const saveFailed = (motivo: 'rede' | 'tamanho'): void => {
  if (Date.now() - ultimoErro <= 8000) return;
  ultimoErro = Date.now();
  toast({ title: 'Não consegui salvar na nuvem', message: motivo === 'tamanho' ? 'Seus dados passaram do limite de tamanho.' : 'Guardei neste aparelho e tento de novo quando a conexão voltar.', tone: 'error', duration: 5000 });
};
const nuvem = new Nuvem({
  buscar: (...a) => fetch(...a), guardar: localStorage, atual: () => STORE, falhou: saveFailed,
  trocar: (s) => { setStore(s); fotografar(true); buildTx(); render(); }
});
export async function loadStore(): Promise<void> {
  const antes = nuvem.versao, r = await armazenamento.load(fetch, localStorage);
  if (abertoDe && (r.falhou || r.mode === 'local' || nuvem.versao !== antes)) return;
  storeMode = r.mode;
  if (!r.falhou) armazenamento.gravarModo(localStorage, r.mode);
  if (r.mode === 'local') { setStore(r.store); fotografar(true); return; }
  const pendente = nuvem.temPendente();
  setStore(nuvem.abrir(r.store, r.rev)); fotografar(true);
  if (r.falhou) toast({ title: 'Não consegui ler suas metas e categorias', message: 'O que você mudar agora é guardado e se junta ao resto depois.', tone: 'error', duration: 6000 });
  else if (r.migrate || pendente) nuvem.enviar();
}
export const enviarAgora = (): Promise<void> => { clearTimeout(saveTimer); return storeMode === 'server' && nuvem.temPendente() ? nuvem.enviar() : Promise.resolve(); };
window.addEventListener('online', () => { enviarAgora(); });
window.addEventListener('pagehide', () => { if (storeMode === 'server' && nuvem.temPendente()) { clearTimeout(saveTimer); nuvem.enviar(true); } });
export function undoable(title: string, message: string, fn: () => void): void {
  const snap = JSON.stringify(STORE);
  fn();
  closeDlg(); saveStore();
  toast({ title, message, duration: 5200, action: { label: 'Desfazer', fn: () => {
    setStore(JSON.parse(snap)); saveStore(); toast({ title: 'Desfeito', tone: 'success', duration: 1800 });
  } } });
}

let foto0 = '', anterior: string | null = null;
/** Cada mudança salva guarda como era antes. Ao ler da nuvem, o passado deixa de valer, para não apagar o que veio de outro aparelho. */
function fotografar(lido = false): void {
  const agora = JSON.stringify(STORE);
  if (lido) { foto0 = agora; anterior = null; return; }
  if (agora !== foto0) { anterior = foto0 || null; foto0 = agora; }
}
export const podeVoltar = (): boolean => anterior !== null && foto0 === JSON.stringify(STORE);
export function voltar(): boolean {
  if (!podeVoltar()) return false;
  const era = anterior!;
  setStore(JSON.parse(era)); foto0 = JSON.stringify(STORE); anterior = null;
  saveStore();
  return true;
}
export function saveStore(): void {
  fotografar();
  buildTx();
  if (storeMode === 'server') {
    clearTimeout(saveTimer);
    nuvem.anotar();
    saveTimer = window.setTimeout(() => { void nuvem.enviar().then(guardarParaAbrir); }, 400);
  } else {
    armazenamento.writeLocal(localStorage, STORE);
  }
  render();
}
export function saveNote(t: Tx, v: string): void {
  const nota = v.trim().slice(0, 80);
  if (t.manual) { const m = (STORE.manual || []).find((x) => x.id === idDoLancamento(t.id)); if (m) m.note = nota; return; }
  STORE.notes = STORE.notes || {};
  if (nota) STORE.notes[t.id] = nota; else delete STORE.notes[t.id];
}
export function moveCat(id: string, d: number): void {
  const l = catsList().map((c) => Object.assign({}, c));
  const i = l.findIndex((c) => c.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= l.length) return;
  const x = l[i]; l[i] = l[j]; l[j] = x;
  STORE.cats = l; saveStore();
}
let serie = 0;
export const novoId = (): string => 'm' + Date.now().toString(36) + (serie++ % 36).toString(36);
export const idDoLancamento = (id: string): string => id.split('~')[0]!;
export function addExpense(e: Partial<Lancamento> & Pick<Lancamento, 'date' | 'desc' | 'amount' | 'method'>): Lancamento {
  const entry: Lancamento = { kind: 'expense', ...e, id: novoId() };
  if (entry.method !== 'Dinheiro') { entry.wait = true; entry.seen = seenFor(entry, DATA.transactions); }
  STORE.manual = STORE.manual || [];
  STORE.manual.push(entry);
  return entry;
}
