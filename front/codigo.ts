import { toast } from './avisos';
import { closeDlg, dlg, openDlg, pedirSenha } from './janelas';
import { render } from './render';
import { $, campo, esc } from './util';

export let codigoOn = false, codigoPode = false;
export async function codigoStatus(): Promise<void> {
  try { const r = await fetch('/api/codigo', { credentials: 'same-origin' }); const j = await r.json(); codigoOn = !!j.ligado; codigoPode = !!j.disponivel; } catch { codigoPode = false; }
}
async function pedir(body: object): Promise<{ status: number; j: { segredo?: string; token?: string; error?: string } }> {
  const r = await fetch('/api/codigo', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, j: await r.json().catch(() => ({})) };
}
const MUITAS = 'Muitas tentativas. Tente mais tarde.', CAIU = 'Não consegui agora. Tente de novo.';
const campoCodigo = '<label class="lbl" for="k-cod">Código de 6 dígitos</label><input id="k-cod" class="input" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required><p class="msg" id="k-msg" role="alert" hidden></p>';
const botoes = (ok: string): string => '<div class="actions"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary" type="submit">' + ok + '</button></div>';

function aoEnviar(tentar: (codigo: string) => Promise<string>, fim: string): void {
  const f = $<HTMLFormElement>('#fCodigo'), msg = $('#k-msg'), b = $<HTMLButtonElement>('#fCodigo [type=submit]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopPropagation();
    msg.hidden = true; b.disabled = true;
    let erro = CAIU;
    try { erro = await tentar(campo('#k-cod').value.replace(/\D/g, '')); } catch { erro = CAIU; }
    if (!erro) { closeDlg(); await codigoStatus(); render(); toast({ title: fim, tone: 'success', duration: 3200 }); return; }
    msg.textContent = erro; msg.hidden = false; b.disabled = false;
  });
}
async function ligar(): Promise<void> {
  let novo: { segredo?: string; token?: string } = {};
  const ok = await pedirSenha({ titulo: 'Código ao entrar', texto: 'Digite a senha do Cora para continuar.', botao: 'Continuar', tentar: async (senha) => {
    const r = await pedir({ acao: 'novo', senha });
    if (r.status === 403) throw new Error('Senha incorreta.');
    novo = r.j;
    return r.status === 200;
  } });
  if (!ok || !novo.segredo) return;
  const s = novo.segredo;
  openDlg('<h2>Código ao entrar</h2><p class="muted small">Guarde a chave no app Senhas e digite o código que ele mostrar.</p>' +
    '<a class="btn block" href="otpauth://totp/Cora?secret=' + s + '&amp;issuer=Cora">Abrir no app Senhas</a>' +
    '<button type="button" class="cod-k" id="k-copiar" aria-label="Copiar chave"><code translate="no">' + esc(s.replace(/(.{4})/g, '$1 ').trim()) + '</code></button>' +
    '<form id="fCodigo">' + campoCodigo + botoes('Ligar') + '</form>');
  $('#k-copiar').addEventListener('click', () => { navigator.clipboard.writeText(s).then(() => toast({ title: 'Chave copiada', duration: 1800 })).catch(() => { }); });
  aoEnviar(async (codigo) => {
    const r = await pedir({ acao: 'ligar', token: novo.token, codigo });
    return r.status === 200 ? '' : r.status === 403 ? 'Código incorreto. Espere o próximo e tente de novo.' : r.status === 429 ? MUITAS : CAIU;
  }, 'Código ligado');
}
function desligar(): void {
  openDlg('<h2>Desligar o código</h2><form id="fCodigo"><label class="lbl" for="k-sen">Senha</label><input id="k-sen" type="password" class="input" autocomplete="current-password" required>' + campoCodigo + botoes('Desligar') + '</form>');
  setTimeout(() => { if (dlg().open) campo('#k-sen').focus(); }, 50);
  aoEnviar(async (codigo) => {
    const r = await pedir({ acao: 'desligar', senha: campo('#k-sen').value, codigo });
    return r.status === 200 ? '' : r.status === 403 ? 'Senha ou código incorreto.' : r.status === 429 ? MUITAS : CAIU;
  }, 'Código desligado');
}
export const mudarCodigo = (): unknown => (codigoOn ? desligar() : ligar());
