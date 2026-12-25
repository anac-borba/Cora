import * as idioma from './idioma';
import { initTheme } from './aparencia';
import { autoSync, fetchData, loadStore } from './dados';
import { show, showProblem } from './entrar';
import { buildTx } from './estado';
import { faceStatus } from './faceid';
import { render } from './render';
import { calDrag } from './telas/calendario';

import './acoes';
import './entrar';
import './gestos';

export async function boot(): Promise<void> {
  if (!(await fetchData(false))) return;
  await faceStatus();
  await loadStore();
  buildTx();
  show('app');
  render();
  autoSync();
  calDrag();
}
initTheme();
idioma.set(idioma.saved(), document);
boot().catch(() => showProblem(0, null));
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
