import type { Cupom, Grupo } from './tipos';
import { calIcon, slideHtml } from './blocos';
import { catColor, catLabel, catsList, isFixedTx, NOCAT, PALETTE, state, STORE, TX } from './estado';
import { t as T } from './idioma';
import { DOWN, UP } from './telas/config';
import { anuais } from './planos';
import { nameFor } from './servicos';
import { filteredTx, METHODS } from './telas/gastos';
import { $, $$, BRL, campo, dShort, esc, mName, money, pad, TODAY } from './util';

export function openB(html: string): void { $('#sheetBin').innerHTML = html; $('#sheetBg').hidden = false; $('#sheetB').hidden = false; requestAnimationFrame(() => document.body.classList.add('shb-open')); }
export function openCats(): void {
  const cl = catsList();
  openDlg('<h2>Categorias</h2><div class="cf-list">' + cl.map((c, i) => '<div class="cl-r"><button type="button" class="cl-n" data-act="cat-edit" data-id="' + esc(c.id) + '"><span class="dot" style="margin:0;background:' + catColor(c.id) + '"></span><span>' + esc(c.name) + '</span></button>' +
    '<button type="button" class="icon-btn sm" data-act="cat-up" data-id="' + esc(c.id) + '" aria-label="Subir ' + esc(c.name) + '"' + (i === 0 ? ' disabled' : '') + '>' + UP + '</button>' +
    '<button type="button" class="icon-btn sm" data-act="cat-down" data-id="' + esc(c.id) + '" aria-label="Descer ' + esc(c.name) + '"' + (i === cl.length - 1 ? ' disabled' : '') + '>' + DOWN + '</button></div>').join('') + '</div>' +
    '<button type="button" class="linkbtn cl-add" data-act="cat-edit">+ Nova categoria</button>' +
    '<div class="actions">' + (Array.isArray(STORE.cats) ? '<button type="button" class="btn" data-act="cat-reset">Restaurar padrão</button>' : '') + '<button type="button" class="btn primary" data-act="close">Pronto</button></div>');
  dlg().dataset.v = 'cats';
}
export function openRemoved(): void {
  const line = (name: string, sub: string, act: string, attr: string): string => '<div class="cl-r"><div class="cl-n"><span translate="no">' + esc(name) + '</span><small>' + sub + '</small></div><button type="button" class="btn small" data-act="' + act + '" ' + attr + '>Restaurar</button></div>';
  const fxN = Object.keys(STORE.fixedHidden || {}).length;
  const rows = Object.entries(STORE.hideKeys || {}).map(([k, v]) => line((v && v.n) || k, 'Entradas ignoradas', 'restore-key', 'data-key="' + esc(k) + '"'))
    .concat(Object.entries(STORE.hidden || {}).slice(0, 60).map(([id, v]) => line(v.d || '', esc(BRL(v.a) + (v.dt ? ' · ' + dShort(v.dt) : '')), 'restore-tx', 'data-id="' + esc(id) + '"')))
    .concat(Object.keys(STORE.bills || {}).filter((k) => STORE.bills![k]).map((k) => line(k, 'Pagamento da fatura', 'restore-bill', 'data-key="' + esc(k) + '"')))
    .concat(fxN ? [line(T('Gastos fixos ocultos'), String(fxN), 'restore-fixed', '')] : []);
  openDlg('<h2>Transações removidas</h2><div class="cf-list">' + (rows.join('') || '<p class="muted">Nada removido.</p>') + '</div><div class="actions"><button type="button" class="btn primary" data-act="close">Pronto</button></div>');
  dlg().dataset.v = 'removed';
}
export function reopenDlg(): void {
  if (!dlg().open) return;
  const top = dlg().scrollTop;
  if (dlg().dataset.v === 'cats') openCats(); else if (dlg().dataset.v === 'removed') openRemoved();
  dlg().scrollTop = top;
}
export const dlg = (): HTMLDialogElement => $<HTMLDialogElement>('#dlg');
export function openDlg(html: string): void { delete dlg().dataset.v; dlg().classList.remove('editando'); dlg().innerHTML = html; if (!dlg().open) dlg().showModal(); }
export function closeDlg(): void { if (dlg().open) dlg().close(); }
const cancelBtn = '<button type="button" class="btn" data-act="close">Cancelar</button>';
interface PedidoSenha { titulo: string; texto: string; botao: string; nova?: boolean; opcional?: boolean; tentar: (senha: string) => Promise<boolean> }
/** Pede uma senha e só fecha quando ela serve. Devolve false se a pessoa desistir. */
export function pedirSenha(p: PedidoSenha): Promise<boolean> {
  const tipo = 'type="password" class="input" autocomplete="' + (p.nova ? 'new-password' : 'current-password') + '" autocapitalize="off" maxlength="200"' + (p.opcional ? '' : ' required') + (p.nova ? ' minlength="8"' : '');
  openDlg('<h2>' + p.titulo + '</h2><p class="muted small">' + p.texto + '</p><form id="fSenha"><label class="lbl" for="s-1">Senha</label><input id="s-1" ' + tipo + '>' +
    (p.nova ? '<label class="lbl" for="s-2">Repita a senha</label><input id="s-2" ' + tipo + '>' : '') + '<p class="msg" id="s-msg" role="alert" hidden></p>' +
    '<div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">' + p.botao + '</button></div></form>');
  const f = $<HTMLFormElement>('#fSenha'), msg = $('#s-msg'), botao = $<HTMLButtonElement>('#fSenha [type=submit]');
  setTimeout(() => campo('#s-1').focus(), 50);
  return new Promise((pronto) => {
    let ok = false;
    dlg().addEventListener('close', () => pronto(ok), { once: true });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); e.stopPropagation();
      const senha = campo('#s-1').value;
      msg.hidden = true;
      if (p.nova && senha !== campo('#s-2').value) { msg.textContent = 'As senhas não são iguais.'; msg.hidden = false; return; }
      botao.disabled = true;
      try { ok = await p.tentar(senha); if (ok) { if (f.isConnected) closeDlg(); return; } msg.textContent = 'Não consegui agora. Tente de novo.'; } catch (err) { msg.textContent = err instanceof Error && err.message === 'Senha incorreta.' ? err.message : 'Não consegui agora. Tente de novo.'; }
      msg.hidden = false; botao.disabled = false;
    });
  });
}
interface Aparelho { id: string; nome: string; visto: number; este: boolean; faceId: boolean }
export async function openAparelhos(): Promise<void> {
  const pronto = '<button type="button" class="btn primary" data-act="close">Pronto</button>';
  const corpo = (html: string, acoes = ''): void => { openDlg('<h2>Aparelhos conectados</h2>' + html + '<div class="actions">' + acoes + pronto + '</div>'); dlg().dataset.v = 'aparelhos'; };
  if (dlg().dataset.v !== 'aparelhos') corpo('<p class="muted">Carregando…</p>');
  let l: Aparelho[] | undefined, erro = false;
  try { const r = await fetch('/api/aparelhos', { credentials: 'same-origin' }); const j = await r.json(); if (!r.ok) erro = true; l = j.aparelhos; } catch { erro = true; }
  if (!dlg().open || dlg().dataset.v !== 'aparelhos') return;
  if (erro) return corpo('<p class="muted">Sem conexão. Tente de novo.</p>');
  if (!l) return corpo('<p class="muted">Funciona quando a sincronização entre aparelhos está ligada.</p>');
  const quando = (t: number): string => dShort(new Date(t).toLocaleDateString('sv-SE')) + ', ' + new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  corpo('<p class="muted small">Encerrar desconecta o aparelho e desliga o Face ID dele.</p><div class="cf-list">' + l.map((a) => '<div class="cl-r"><div class="cl-n"><span translate="no">' + esc(a.nome) + '</span><small>' + (a.este ? 'Este aparelho' : esc(quando(a.visto))) + '</small></div>' +
    (a.este ? '' : '<button type="button" class="btn small" data-act="encerrar-aparelho" data-id="' + esc(a.id) + '" aria-label="Encerrar ' + esc(a.nome) + '">Encerrar</button>') + '</div>').join('') + '</div>',
    '<button type="button" class="btn danger" data-act="encerrar-outros">Encerrar os outros</button>');
}
export async function openCopias(): Promise<void> {
  const acoes = '<div class="actions">' + cancelBtn + '<button type="button" class="btn primary" data-act="escolher-arquivo">Escolher arquivo</button></div>';
  const corpo = (html: string): void => { openDlg('<h2>Restaurar</h2>' + html + acoes); dlg().dataset.v = 'copias'; };
  corpo('<p class="muted">Carregando…</p>');
  let dias: string[] = [];
  try { const r = await fetch('/api/store?copias=1', { credentials: 'same-origin' }); dias = (await r.json()).dias || []; } catch { dias = []; }
  if (!dlg().open || dlg().dataset.v !== 'copias') return;
  corpo(dias.length ? '<p class="muted small">O Cora guarda uma cópia por dia das suas anotações, por 30 dias.</p><div class="cf-list">' + dias.map((d) => '<div class="cl-r"><div class="cl-n"><span>' + esc(dShort(d)) + '</span></div><button type="button" class="btn small" data-act="restaurar-copia" data-id="' + esc(d) + '">Voltar a este dia</button></div>').join('') + '</div>' : '<p class="muted small">Ainda não há cópias automáticas. Você pode usar um arquivo de backup.</p>');
}
const catOptions = (sel: string): string => '<option value="">Sem categoria</option>' + catsList().map((c) => '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');

export function openAdd(type: string, pre?: Cupom | null): void {
  const inc = type === 'in';
  const seg = '<div class="seg" role="group" aria-label="Tipo" style="margin-top:12px"><button type="button" data-act="add-type" data-id="out" aria-pressed="' + !inc + '">Gasto</button><button type="button" data-act="add-type" data-id="in" aria-pressed="' + inc + '">Entrada</button></div>';
  const methods = inc ? ['Pix', 'Dinheiro', 'Transferência'] : ['Dinheiro', 'Pix', 'Cartão', 'Boleto'];
  openDlg('<h2>' + (inc ? 'Lançar entrada' : 'Lançar gasto') + '</h2>' + seg +
    '<form id="fAdd" data-type="' + (inc ? 'in' : 'out') + '">' +
    '<label class="lbl" for="a-val">Valor</label><div class="amt-in"><span aria-hidden="true">R$</span><input id="a-val" inputmode="decimal" placeholder="0,00" required autocomplete="off"></div>' +
    '<label class="lbl" for="a-desc">' + (inc ? 'De quem ou de onde veio?' : 'O que foi?') + '</label><input id="a-desc" class="input" required maxlength="60" autocomplete="off" placeholder="' + (inc ? 'Ex.: Pix da mãe' : 'Ex.: padaria') + '">' +
    (inc ? '<label class="lbl" for="a-note">Descritivo (opcional)</label><input id="a-note" class="input" maxlength="80" placeholder="Ex.: meu pai me emprestou" autocomplete="off">'
         : '<label class="lbl" for="a-cat">Categoria</label><select id="a-cat" class="input">' + catOptions('') + '</select>') +
    '<div class="r2"><div><label class="lbl" for="a-met">Pagamento</label><select id="a-met" class="input">' + methods.map((m) => '<option>' + m + '</option>').join('') + '</select></div>' +
    '<div><label class="lbl" for="a-date">Data</label><input id="a-date" type="date" class="input" value="' + TODAY + '" max="' + TODAY + '" required></div></div>' +
    '<div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form>');
  if (pre) {
    campo('#a-val').value = String(pre.amount.toFixed(2)).replace('.', ','); campo('#a-desc').value = pre.desc; campo('#a-cat').value = pre.category || '';
    campo('#a-met').value = pre.method; campo('#a-date').value = pre.date;
  }
  setTimeout(() => $('#a-val').focus(), 50);
}
export function openTx(id: string): void {
  const t = TX.find((x) => x.id === id);
  if (!t) return;
  const income = t.kind === 'income', valor = (n: number): string => n.toFixed(2).replace('.', ',');
  const canAll = income && !t.manual && t.key && t.key.indexOf('id:') !== 0, parcelada = !!(t.inst && t.inst.total > 1);
  const chave = (act: string, nome: string, ligada: boolean, extra = ''): string => '<button type="button" class="sw" role="switch" aria-label="' + nome + '" aria-checked="' + ligada + '" data-act="' + act + '"' + extra + '><i></i></button>';
  const metodos = income ? ['Pix', 'Dinheiro', 'Transferência'] : ['Dinheiro', 'Pix', 'Cartão', 'Boleto'];
  const info = [t.back ? BRL(t.back) + ' de estorno já descontado.' : '', t.total ? 'Sua parte de ' + BRL(t.total) + '.' : ''].filter(Boolean);
  openDlg('<div class="tx-h">' + calIcon(t, 56) + '<h2 translate="no">' + esc(nameFor(t.desc)) + '</h2><div class="tl-n">' + (income ? '<span class="mais">+</span>' : '') + money(t.amount) + '</div><p>' + esc(t.method) + ' · ' + dShort(t.date) + (parcelada ? ' · ' + t.inst!.n + '/' + t.inst!.total : '') + '</p>' + info.map((x) => '<p>' + x + '</p>').join('') + (t.note ? '<p class="tx-o">' + esc(t.note) + '</p>' : '') + '</div>' +
    '<form id="fTx" data-id="' + esc(id) + '"><div id="t-mais" hidden><label class="lbl" for="t-nome">Nome</label><input id="t-nome" class="input" maxlength="60" autocomplete="off" value="' + esc(nameFor(t.desc)) + '">' +
    (t.manual ? '<div class="r2"><div><label class="lbl" for="t-val">' + (parcelada ? 'Valor da parcela (R$)' : 'Valor (R$)') + '</label><input id="t-val" class="input" inputmode="decimal" autocomplete="off" required value="' + valor(t.amount) + '"></div><div><label class="lbl" for="t-met">Pagamento</label><select id="t-met" class="input">' + Array.from(new Set(metodos.concat(t.method))).map((m) => '<option' + (m === t.method ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select></div></div>' +
      (t.id.includes('~') ? '' : '<label class="lbl" for="t-data">Data</label><input id="t-data" type="date" class="input" max="' + TODAY + '" required value="' + t.date + '">')
      : income ? '' : '<label class="lbl" for="t-parte">Minha parte (R$)</label><input id="t-parte" class="input" inputmode="decimal" autocomplete="off" placeholder="' + valor(t.total || t.amount) + '" value="' + (t.total ? valor(t.amount) : '') + '">') +
    '<label class="lbl" for="t-note">Observação</label><input id="t-note" class="input" maxlength="80" autocomplete="off" placeholder="' + (income ? 'Ex.: meu pai me emprestou' : 'Ex.: presente da minha mãe') + '" value="' + esc(t.note || '') + '">' +
    (income || parcelada || t.manual ? '' : '<div class="tx-l"><span>Conta anual</span>' + chave('toggle-year', 'Conta anual', anuais(TX, STORE.yearly || {}, TODAY).some((a) => a.key === t.key), ' data-id="' + esc(id) + '"') + '</div>') + '</div>' +
    (income ? '' : '<details class="tx-c"><summary class="tx-l"><span>Categoria</span><small><i class="dot" style="background:' + catColor(t.category || NOCAT) + '"></i>' + esc(catLabel(t.category || NOCAT)) + '</small></summary>' +
      (t.manual ? '' : '<div class="tx-l"><span>Mudar também as parecidas</span>' + chave('chave', 'Mudar também as parecidas', !(STORE.onlyCat || {})[t.id], ' id="t-todas"') + '</div>') +
      '<div class="cat-grid">' + catsList().map((c) => '<button type="button" class="btn" data-act="setcat" data-id="' + esc(id) + '" data-cat="' + esc(c.id) + '" aria-pressed="' + (t.category === c.id) + '"><span class="dot" style="margin:0;background:' + catColor(c.id) + '"></span>' + esc(c.name) + '</button>').join('') + '</div>' +
      '<button type="button" class="linkbtn" data-act="manage-cats">Editar categorias</button></details>' +
      (parcelada ? '' : '<div class="tx-l"><span>Gasto fixo</span>' + chave('toggle-fixed', 'Gasto fixo', isFixedTx(t), ' data-id="' + esc(id) + '"') + '</div>')) +
    '<div class="actions tx-ver"><button type="button" class="btn" data-act="tx-editar">Editar</button><button type="button" class="btn primary" data-act="close">Pronto</button></div>' +
    '<div class="actions tx-edi">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form><div class="tx-edi">' +
    (t.account === 'bank' && !income && !t.manual ? '<button type="button" class="tx-x neutro" data-act="e-fatura" data-id="' + esc(id) + '">É o pagamento da fatura</button>' : '') +
    '<button type="button" class="tx-x" data-act="tx-remove" data-id="' + esc(id) + '">' + (t.manual ? 'Apagar lançamento' : 'Remover esta transação') + '</button>' +
    (canAll ? slideHtml('tx-remove-all', id, 'Deslize para remover todas') : '') + '</div>');
}
export function openFilter(keepScroll: boolean): void {
  const top = keepScroll ? dlg().scrollTop : 0;
  const fl = state.fl;
  const sel = (g: Grupo, v: string): boolean => fl[g].includes(v);
  const chip = (g: Grupo, v: string, label: string, dot = ''): string => '<button type="button" class="chip sm" data-act="fl" data-g="' + g + '" data-v="' + esc(v) + '" aria-pressed="' + sel(g, v) + '">' + (dot ? '<span class="dot" style="margin:0 6px 0 0;background:' + dot + ';display:inline-block;vertical-align:middle"></span>' : '') + esc(label) + '</button>';
  const [y, m] = state.month.split('-').map(Number);
  const nDays = new Date(y, m, 0).getDate();
  const has = new Set(TX.filter((t) => t.kind !== 'internal' && t.date.slice(0, 7) === state.month).map((t) => t.date.slice(8, 10)));
  const days = Array.from({ length: nDays }, (_, i) => { const d = pad(i + 1); return '<button type="button" class="day' + (has.has(d) ? ' has' : '') + '" data-act="fl" data-g="days" data-v="' + d + '" aria-pressed="' + sel('days', d) + '" aria-label="Dia ' + (i + 1) + '">' + (i + 1) + '</button>'; }).join('');
  const isIn = state.dir === 'in';
  openDlg('<div class="between" style="align-items:center"><h2>Filtros</h2><button type="button" class="btn small" data-act="fl-clear">Limpar</button></div>' +
    '<p class="muted small">Escolha um ou vários. Dentro de cada grupo vale qualquer um; entre grupos, todos.</p>' +
    '<span class="lbl">Tipo de transação</span><div class="chips">' + METHODS.map((x) => chip('methods', x, x)).join('') + '</div>' +
    (isIn ? '' : '<span class="lbl">Categoria</span><div class="chips">' + catsList().map((c) => chip('cats', c.id, c.name, catColor(c.id))).join('') + chip('cats', NOCAT, 'Sem categoria', '#D97706') + '</div>') +
    '<span class="lbl">Dia de ' + esc(mName(state.month)) + '</span><div class="days">' + days + '</div><p class="note" style="margin-top:6px">O ponto marca os dias com transações.</p>' +
    '<div class="actions"><button type="button" class="btn primary" data-act="close">Ver ' + filteredTx().length + ' resultado' + (filteredTx().length === 1 ? '' : 's') + '</button></div>');
  dlg().scrollTop = top;
}
function swatchesHtml(sel: string): string {
  const all = PALETTE.includes(sel) ? PALETTE : PALETTE.concat([sel]);
  return all.map((c) => '<button type="button" class="swatch" data-act="pickcolor" data-color="' + c + '" style="background:' + c + '" aria-label="Cor ' + c + '" aria-pressed="' + (c.toLowerCase() === sel.toLowerCase()) + '"></button>').join('');
}
export function openCatEdit(id: string): void {
  const back = dlg().open && dlg().dataset.v === 'cats';
  const c = catsList().find((x) => x.id === id) || { id: '', name: '', color: PALETTE[Math.floor(Math.random() * PALETTE.length)]! };
  openDlg('<h2>' + (id ? 'Editar categoria' : 'Nova categoria') + '</h2><form id="fCat" data-id="' + esc(c.id) + '"' + (back ? ' data-back="1"' : '') + '>' +
    '<label class="lbl" for="c-name">Nome</label><input id="c-name" class="input" required maxlength="24" autocomplete="off" value="' + esc(c.name) + '">' +
    '<label class="lbl" for="c-lim">Limite por mês (opcional)</label><input id="c-lim" class="input" inputmode="decimal" autocomplete="off" value="' + esc(String((STORE.limits || {})[c.id] || '').replace('.', ',')) + '">' +
    '<span class="lbl">Cor</span><div class="swatches" id="swatches">' + swatchesHtml(c.color) + '</div>' +
    '<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><label class="lbl" for="c-color" style="margin:0">Outra cor</label><input id="c-color" type="color" value="' + c.color + '"></div>' +
    '<input type="hidden" id="c-hex" value="' + c.color + '">' +
    '<div class="actions">' + cancelBtn + (id ? '<button type="button" class="btn danger" data-act="del-cat" data-id="' + esc(id) + '">Apagar</button>' : '') + '<button class="btn primary" type="submit">Salvar</button></div>' +
    (id ? '<p class="muted small" style="margin-top:10px">Ao apagar, os gastos dessa categoria ficam em "Sem categoria".</p>' : '') + '</form>');
  setTimeout(() => $('#c-name').focus(), 50);
}
export function setPickedColor(hex: string): void {
  campo('#c-hex').value = hex;
  campo('#c-color').value = hex;
  $$('#swatches .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color?.toLowerCase() === hex.toLowerCase())));
}
export function openGoal(id?: string): void {
  const g = (STORE.goals || []).find((x) => x.id === id) || { name: '', target: '', saved: '', monthly: 300, until: '' };
  openDlg('<h2>' + (id ? 'Editar meta' : 'Nova meta') + '</h2><form id="fGoal" data-id="' + esc(id || '') + '">' +
    '<label class="lbl" for="g-name">Nome</label><input id="g-name" class="input" required maxlength="40" value="' + esc(g.name) + '">' +
    '<label class="lbl" for="g-target">Quanto quer juntar (R$)</label><input id="g-target" class="input" inputmode="decimal" required value="' + esc(g.target) + '">' +
    '<label class="lbl" for="g-saved">Quanto já tem (R$)</label><input id="g-saved" class="input" inputmode="decimal" value="' + esc(g.saved) + '">' +
    '<label class="lbl" for="g-monthly">Quanto guarda por mês (R$)</label><input id="g-monthly" class="input" inputmode="decimal" value="' + esc(g.monthly) + '">' +
    '<label class="lbl" for="g-until">Prazo (opcional)</label><input id="g-until" class="input" type="month" value="' + esc(g.until || '') + '">' +
    '<div class="actions">' + cancelBtn + (id ? '<button type="button" class="btn danger" data-act="del-goal" data-id="' + esc(id) + '">Apagar</button>' : '') + '<button class="btn primary" type="submit">Salvar</button></div></form>');
}
export function openValue(formId: string, title: string, text: string, value: string | number | null, extra = '', label = 'Valor (R$)'): void {
  openDlg('<h2>' + title + '</h2><p class="muted small">' + text + '</p><form id="' + formId + '"><label class="lbl" for="v-val">' + label + '</label><input id="v-val" class="input" inputmode="decimal" required value="' + esc(value == null ? '' : value) + '">' +
    '<div class="actions">' + cancelBtn + extra + '<button class="btn primary" type="submit">Salvar</button></div></form>');
  setTimeout(() => $('#v-val').focus(), 50);
}
export function closeSheet(): void { document.body.classList.remove('shb-open'); $('#sheetBg').hidden = true; $('#sheetB').hidden = true; }
