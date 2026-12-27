import * as idioma from './idioma';
import { initTheme } from './aparencia';
import { toast } from './avisos';
import { abrirRapido, autoSync, fetchData, foto, guardarParaAbrir, loadStore, mudouDesde, off, syncUI } from './dados';
import { show, showProblem } from './entrar';
import { buildTx } from './estado';
import { codigoStatus } from './codigo';
import { avisosStatus } from './notificar';
import { faceStatus } from './faceid';
import { render } from './render';
import { calDrag } from './telas/calendario';

import './acoes';
import './entrar';
import './gestos';

export async function boot(): Promise<void> {
  const rapido = await abrirRapido(), antes = rapido && foto();
  if (rapido) { buildTx(); show('app'); render(); }
  if (!(await fetchData(false))) return;
  await Promise.all([faceStatus(), codigoStatus()]);
  await loadStore();
  buildTx();
  if (!rapido) { show('app'); render(); } else if (mudouDesde(antes)) render(); else syncUI();
  guardarParaAbrir();
  if (off.semSenha()) toast({ title: 'Ligue de novo o “Ver sem internet”', message: 'Agora a cópia tem senha. Apaguei a antiga, que ficava sem criptografia.', duration: 8000 });
  autoSync();
  void avisosStatus();
}
initTheme();
calDrag();
idioma.set(idioma.saved(), document);
boot().catch(() => showProblem(0, null));
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
