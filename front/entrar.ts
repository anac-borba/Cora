import type { Falha } from './tipos';
import { faceOn, faceStatus, setFaceUi } from './faceid';
import { boot } from './main';
import { voltouTravado } from './trava';
import { $, campo } from './util';

let welcomeSeen = voltouTravado();
function pedirCodigo(sim: boolean): void {
  $('#codBox').hidden = !sim;
  campo('#cod').required = sim;
  campo('#cod').value = '';
  if (sim) campo('#cod').focus();
}
export function show(which: 'login' | 'problem' | 'app'): void {
  { const sk = document.getElementById('skeleton'); if (sk) sk.hidden = true; }
  $('#login').hidden = which !== 'login';
  $('#problem').hidden = which !== 'problem';
  $('#app').hidden = which !== 'app';
  $('#welcome').hidden = which !== 'login' || welcomeSeen;
  $('#login').inert = !$('#welcome').hidden;
  if (which === 'login') {
    faceStatus().then(() => { setFaceUi(); if (!faceOn) $('#pw').focus(); });
  }
}
export function showProblem(status: number, j: Falha | null): void {
  const list = $('#problemList');
  list.innerHTML = '';
  if (j && j.error === 'config') {
    $('#problemTitle').textContent = 'Faltam configurações';
    $('#problemText').textContent = 'Adicione estas variáveis na Vercel (Settings → Environment Variables) e faça um novo deploy:';
    (j.missing || []).forEach((m) => { const li = document.createElement('li'); li.textContent = m; list.appendChild(li); });
  } else if (j && j.error === 'pluggy') {
    $('#problemTitle').textContent = 'Não consegui ler o Itaú';
    $('#problemText').textContent = 'A Pluggy respondeu com o código ' + (j.status || 'desconhecido') + (j.step ? ' na etapa ' + j.step : '') + '. Confira o Client ID, o Client Secret e o itemId. Se tudo estiver certo, a autorização do Open Finance pode ter vencido: renove no Meu Pluggy.';
  } else {
    $('#problemTitle').textContent = 'Algo deu errado';
    $('#problemText').textContent = 'Código ' + status + '. Tente de novo em instantes.';
  }
  show('problem');
}
['#welcomeGo', '#welcomeGo2'].forEach((q) => $(q).addEventListener('click', () => { welcomeSeen = true; $('#welcome').hidden = true; $('#login').inert = false; const f = campo('#pw'); if (f) f.focus(); }));
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $<HTMLButtonElement>('#loginBtn'), msg = $('#loginMsg');
  btn.disabled = true; msg.hidden = true;
  try {
    const r = await fetch('/api/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: campo('#pw').value, codigo: campo('#cod').value.replace(/\D/g, '') || undefined }) });
    if (r.ok) { campo('#pw').value = ''; pedirCodigo(false); await boot(); }
    else if (r.status === 429) { const j = await r.json().catch(() => ({})); msg.textContent = 'Muitas tentativas. Tente de novo em ' + Math.max(1, Math.ceil((j.retryInSec || 900) / 60)) + ' min.'; msg.hidden = false; }
    else if (r.status === 500) { const j = await r.json().catch(() => ({})); showProblem(500, j); }
    else if (r.status === 503) { msg.textContent = 'Não consegui conferir o código agora. Tente de novo ou use o Face ID.'; msg.hidden = false; }
    else {
      const { error } = await r.json().catch(() => ({ error: '' }));
      if (error === 'codigo') pedirCodigo(true);
      else { msg.textContent = error === 'codigo_errado' ? 'Código incorreto. Espere o próximo e tente de novo.' : 'Senha incorreta.'; msg.hidden = false; if (error === 'codigo_errado') pedirCodigo(true); }
    }
  } catch { msg.textContent = 'Sem conexão. Tente de novo.'; msg.hidden = false; }
  btn.disabled = false;
});
