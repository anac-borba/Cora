import type { Aba } from './tipos';
import { state, TX } from './estado';
import { openTx } from './janelas';
import { render } from './render';
import { askPenny } from './telas/penny';
import { nomeDaPergunta } from './telas/perguntas';

/** Abre o assunto de uma notificação: uma compra ou uma pergunta da Penny. O que não for conhecido é ignorado. */
export function abrirAlvo(ir: string): void {
  if (ir.startsWith('tx:')) {
    const t = TX.find((x) => x.id === ir.slice(3));
    if (!t) return;
    state.tab = 'calendario' as Aba; render(); openTx(t.id);
    return;
  }
  const nome = nomeDaPergunta(ir);
  if (!nome) return;
  state.tab = 'penny' as Aba; askPenny(ir, nome);
}
export function alvoDaAbertura(): void {
  const u = new URL(location.href), ir = u.searchParams.get('ir');
  if (!ir) return;
  u.searchParams.delete('ir'); history.replaceState(null, '', u.pathname + u.search);
  abrirAlvo(ir);
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.ir === 'string') abrirAlvo(e.data.ir); });
