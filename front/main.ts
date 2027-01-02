import * as idioma from './idioma';
import { initTheme } from './aparencia';
import { alvoDaAbertura } from './alvo';
import { atalhoStatus } from './atalho';
import { abrirRapido, autoSync, buscarTaxa, fetchData, foto, guardarParaAbrir, loadStore, mudouDesde, syncUI } from './dados';
import { show, showProblem } from './entrar';
import { adiantarLogos } from './blocos';
import { buildTx, fixed, TX } from './estado';
import { codigoStatus } from './codigo';
import { avisosStatus } from './notificar';
import { faceNome, faceStatus } from './faceid';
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
  adiantarLogos([...TX.slice(0, 200), ...fixed().items]);
  if (!rapido) { show('app'); render(); } else if (mudouDesde(antes)) render(); else syncUI();
  guardarParaAbrir();
  autoSync();
  void avisosStatus();
  void faceNome();
  void buscarTaxa();
  void atalhoStatus();
  alvoDaAbertura();
}
initTheme();
calDrag();
idioma.set(idioma.saved(), document);
boot().catch(() => showProblem(0, null));
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
