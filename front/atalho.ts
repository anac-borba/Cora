import { toast } from './avisos';
import { DATA, state } from './estado';
import { closeDlg, openDlg } from './janelas';
import { render } from './render';

export let atalhoPode = false, atalhoOn = false;
const pedir = (body: object): Promise<Response> => fetch('/api/lancar', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const falhou = (): void => { toast({ title: 'Não consegui agora. Tente de novo.', duration: 3200 }); };

export async function atalhoStatus(): Promise<void> {
  if (!DATA || DATA.meta.demo) return;
  try { const r = await fetch('/api/lancar', { credentials: 'same-origin' }); if (!r.ok) return; const j = await r.json(); atalhoPode = !!j.pode; atalhoOn = !!j.ligado; } catch { return; }
  if (state.tab === 'config') render();
}
const copiavel = (nome: string, valor: string): string => '<div class="cl-r"><div class="cl-n"><span>' + nome + '</span><small translate="no" class="at-v">' + valor + '</small></div><button type="button" class="btn small" data-act="copiar" data-v="' + valor + '">Copiar</button></div>';
export function abrirAtalho(chave = ''): void {
  const fim = '<button type="button" class="btn primary" data-act="close">Pronto</button>';
  openDlg('<h2>Siri e Apple Pay</h2>' + (chave
    ? '<p class="muted small">Copie a chave agora. Ela não aparece de novo.</p><div class="cf-list">' + copiavel('Endereço', location.origin + '/api/lancar') + copiavel('Chave', chave) + '</div><div class="actions">' + fim + '</div>'
    : '<p class="muted small">Lance gastos pelo app Atalhos, sem abrir o Cora. A chave só lança, não lê nada.</p><div class="actions">' + (atalhoOn ? '<button type="button" class="btn danger" data-act="atalho-fim">Desligar</button>' : '') + '<button type="button" class="btn primary" data-act="atalho-criar">' + (atalhoOn ? 'Trocar a chave' : 'Criar chave') + '</button></div>'));
}
export async function criarAtalho(): Promise<void> {
  try { const r = await pedir({ acao: 'ligar' }); if (!r.ok) return falhou(); atalhoOn = true; abrirAtalho((await r.json()).chave); if (state.tab === 'config') render(); } catch { falhou(); }
}
export async function desligarAtalho(): Promise<void> {
  try { if (!(await pedir({ acao: 'desligar' })).ok) return falhou(); atalhoOn = false; closeDlg(); render(); toast({ title: 'Atalho desligado', tone: 'success', duration: 2400 }); } catch { falhou(); }
}
