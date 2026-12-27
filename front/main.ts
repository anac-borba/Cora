import * as idioma from './idioma';
import { initTheme, mascot } from './aparencia';
import { toast } from './avisos';
import { autoSync, fetchData, loadStore, off } from './dados';
import { show, showProblem } from './entrar';
import { buildTx } from './estado';
import { codigoStatus } from './codigo';
import { avisosStatus } from './notificar';
import { faceStatus } from './faceid';
import { render } from './render';
import { calDrag } from './telas/calendario';
import { $ } from './util';

import './acoes';
import './entrar';
import './gestos';

export async function boot(): Promise<void> {
  if (!(await fetchData(false))) return;
  await Promise.all([faceStatus(), codigoStatus()]);
  await loadStore();
  buildTx();
  show('app');
  render();
  if (off.semSenha()) toast({ title: 'Ligue de novo o “Ver sem internet”', message: 'Agora a cópia tem senha. Apaguei a antiga, que ficava sem criptografia.', duration: 8000 });
  autoSync();
  void avisosStatus();
  calDrag();
}
initTheme();
$('#skeleton').innerHTML = mascot(104, 'idle', 'fl');
idioma.set(idioma.saved(), document);
boot().catch(() => showProblem(0, null));
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { }); });
