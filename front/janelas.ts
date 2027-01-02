import type { Cupom, Grupo } from './tipos';
import { calIcon, slideHtml } from './blocos';
import { catColor, catLabel, catsList, isFixedTx, NOCAT, state, STORE, TX } from './estado';
import { t as T } from './idioma';
import { DOWN, UP } from './telas/config';
import { anuais } from './planos';
import { nameFor } from './servicos';
import { filteredTx, METHODS } from './telas/gastos';
import { $, $$, BRL, campo, CHV, dShort, esc, largura, mName, money, pad, TODAY } from './util';

export function openB(html: string): void { $('#sheetBin').innerHTML = html; $('#sheetBg').hidden = false; $('#sheetB').hidden = false; requestAnimationFrame(() => document.body.classList.add('shb-open')); }
export function openCats(): void {
  const cl = catsList(), lim = STORE.limits || {};
  openDlg('<h2>Categorias</h2><div class="fl">' + cl.map((c) => '<button type="button" class="fr" data-act="cat-edit" data-id="' + esc(c.id) + '"><i class="dot" style="background:' + catColor(c.id) + '"></i><span>' + esc(c.name) + '</span>' + (lim[c.id] ? '<small>até ' + BRL(lim[c.id]).replace(/,00$/, '') + '</small>' : '') + CHV + '</button>').join('') + '</div>' +
    (Array.isArray(STORE.cats) ? '<button type="button" class="tx-x neutro" data-act="cat-reset">Voltar às categorias originais</button>' : '') +
    '<div class="actions"><button type="button" class="btn" data-act="cat-edit">Nova</button><button type="button" class="btn primary" data-act="close">Pronto</button></div>');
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
/** Uma linha de formulário: o nome à esquerda e o valor à direita, como nas configurações. */
const linha = (nome: string, campo: string): string => '<label class="fr"><span>' + nome + '</span>' + campo + '</label>';
const texto = (id: string, attr = ''): string => '<input id="' + id + '" class="fi" autocomplete="off" ' + attr + '>';
/** O valor grande no centro, que abre o teclado de números. */
const valorao = (id: string, v: string, attr = '', antes = 'R$'): string => '<label class="fv">' + (antes ? '<span>' + antes + '</span>' : '') + '<input id="' + id + '" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Valor" data-largo style="width:' + largura(v) + '" value="' + v + '" ' + attr + '></label>';
const cancelBtn = '<button type="button" class="btn" data-act="close">Cancelar</button>';
interface PedidoSenha { titulo: string; texto: string; botao: string; nova?: boolean; opcional?: boolean; tentar: (senha: string) => Promise<boolean> }
/** Pede uma senha e só fecha quando ela serve. Devolve false se a pessoa desistir. */
export function pedirSenha(p: PedidoSenha): Promise<boolean> {
  const tipo = 'type="password" class="fi" autocomplete="' + (p.nova ? 'new-password' : 'current-password') + '" autocapitalize="off" maxlength="200"' + (p.opcional ? '' : ' required') + (p.nova ? ' minlength="8" placeholder="8 letras ou mais"' : '');
  openDlg('<h2>' + p.titulo + '</h2><p class="fs">' + p.texto + '</p><form id="fSenha"><div class="fl">' + linha('Senha', '<input id="s-1" ' + tipo + '>') + (p.nova ? linha('Repita', '<input id="s-2" ' + tipo + '>') : '') + '</div>' + '<p class="msg" id="s-msg" role="alert" hidden></p>' +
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
  corpo('<div class="cf-list">' + l.map((a) => '<div class="cl-r"><div class="cl-n"><span translate="no">' + esc(a.nome) + '</span><small>' + (a.este ? 'Este aparelho' : esc(quando(a.visto))) + '</small></div>' +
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
  corpo(dias.length ? '<p class="fs">Uma cópia por dia, dos últimos 30 dias</p><div class="cf-list">' + dias.map((d) => '<div class="cl-r"><div class="cl-n"><span>' + esc(dShort(d)) + '</span></div><button type="button" class="btn small" data-act="restaurar-copia" data-id="' + esc(d) + '">Voltar a este dia</button></div>').join('') + '</div>' : '<p class="fs">Ainda não há cópias automáticas. Você pode usar um arquivo de backup.</p>');
}
const catOptions = (sel: string): string => '<option value="">Sem categoria</option>' + catsList().map((c) => '<option value="' + esc(c.id) + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');

export function openAdd(type: string, pre?: Cupom | null): void {
  const inc = type === 'in';
  const seg = '<div class="seg cheio" role="group" aria-label="Tipo"><button type="button" data-act="add-type" data-id="out" aria-pressed="' + !inc + '">Gasto</button><button type="button" data-act="add-type" data-id="in" aria-pressed="' + inc + '">Entrada</button></div>';
  const methods = inc ? ['Pix', 'Dinheiro', 'Transferência'] : ['Dinheiro', 'Pix', 'Cartão', 'Débito', 'Boleto'];
  openDlg(seg + '<form id="fAdd" data-type="' + (inc ? 'in' : 'out') + '">' + valorao('a-val', '', 'required') + '<div class="fl">' +
    linha(inc ? 'De quem' : 'O que foi', texto('a-desc', 'required maxlength="60" placeholder="' + (inc ? 'Pix da mãe' : 'Padaria') + '"')) +
    (inc ? '' : linha('Categoria', '<select id="a-cat" class="fi">' + catOptions('') + '</select>')) +
    linha('Pagamento', '<select id="a-met" class="fi">' + methods.map((m) => '<option>' + m + '</option>').join('') + '</select>') +
    linha('Data', '<input id="a-date" type="date" class="fi" value="' + TODAY + '" max="' + TODAY + '" required>') +
    (inc ? linha('Observação', texto('a-note', 'maxlength="80" placeholder="Opcional"')) : '') +
    '</div><div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form>');
  if (pre) {
    campo('#a-val').value = String(pre.amount.toFixed(2)).replace('.', ','); campo('#a-val').style.width = largura(campo('#a-val').value); campo('#a-desc').value = pre.desc; campo('#a-cat').value = pre.category || '';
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
  const metodos = income ? ['Pix', 'Dinheiro', 'Transferência'] : ['Dinheiro', 'Pix', 'Cartão', 'Débito', 'Boleto'];
  const info = [t.back ? BRL(t.back) + ' de estorno já descontado.' : '', t.total ? 'Sua parte de ' + BRL(t.total) + '.' : ''].filter(Boolean);
  openDlg('<div class="tx-h">' + calIcon(t, 56) + '<h2 translate="no">' + esc(nameFor(t.desc)) + '</h2><div class="tl-n">' + (income ? '<span class="mais">+</span>' : '') + money(t.amount) + '</div><p>' + esc(t.method) + ' · ' + dShort(t.date) + (parcelada ? ' · ' + t.inst!.n + '/' + t.inst!.total : '') + '</p>' + info.map((x) => '<p>' + x + '</p>').join('') + (t.note ? '<p class="tx-o">' + esc(t.note) + '</p>' : '') + '</div>' +
    '<form id="fTx" data-id="' + esc(id) + '"><div id="t-mais" class="fl" hidden>' + linha('Nome', texto('t-nome', 'maxlength="60" value="' + esc(nameFor(t.desc)) + '"')) +
    (t.manual ? linha(parcelada ? 'Valor da parcela (R$)' : 'Valor (R$)', texto('t-val', 'inputmode="decimal" required value="' + valor(t.amount) + '"')) +
      linha('Pagamento', '<select id="t-met" class="fi">' + Array.from(new Set(metodos.concat(t.method))).map((m) => '<option' + (m === t.method ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select>') +
      (t.id.includes('~') ? '' : linha('Data', '<input id="t-data" type="date" class="fi" max="' + TODAY + '" required value="' + t.date + '">'))
      : income ? '' : linha('Minha parte (R$)', texto('t-parte', 'inputmode="decimal" placeholder="' + valor(t.total || t.amount) + '" value="' + (t.total ? valor(t.amount) : '') + '"'))) +
    linha('Observação', texto('t-note', 'maxlength="80" placeholder="Opcional" value="' + esc(t.note || '') + '"')) +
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
  openDlg('<h2>Filtros</h2><h3 class="ft">Pagamento</h3><div class="chips">' + METHODS.map((x) => chip('methods', x, x)).join('') + '</div>' +
    (isIn ? '' : '<h3 class="ft">Categoria</h3><div class="chips">' + catsList().map((c) => chip('cats', c.id, c.name, catColor(c.id))).join('') + chip('cats', NOCAT, 'Sem categoria', '#D97706') + '</div>') +
    '<h3 class="ft">Dia de ' + esc(mName(state.month)) + '</h3><div class="days">' + days + '</div>' +
    '<div class="actions">' + (fl.methods.length + fl.cats.length + fl.days.length ? '<button type="button" class="btn" data-act="fl-clear">Limpar</button>' : '') + '<button type="button" class="btn primary"data-act="close">Ver ' + filteredTx().length + ' resultado' + (filteredTx().length === 1 ? '' : 's') + '</button></div>');
  dlg().scrollTop = top;
}
const CORES = ['#EF4444', '#F97316', '#F59E0B', '#84CC16', '#16A34A', '#0D9488', '#0EA5E9', '#2563EB', '#6366F1', '#8B5CF6', '#A855F7', '#EC4899', '#64748B'];
function swatchesHtml(sel: string): string {
  const igual = (c: string): boolean => c.toLowerCase() === sel.toLowerCase(), all = CORES.some(igual) ? CORES : [sel, ...CORES.slice(0, 12)];
  return all.map((c) => '<button type="button" class="swatch" data-act="pickcolor" data-color="' + c + '" style="background:' + c + '" aria-label="Cor ' + c + '" aria-pressed="' + igual(c) + '"></button>').join('') + '<label class="swatch outra"><input id="c-color" type="color" value="' + sel + '" aria-label="Outra cor"></label>';
}
export function openCatEdit(id: string): void {
  const back = dlg().open && dlg().dataset.v === 'cats', l = catsList(), i = l.findIndex((x) => x.id === id);
  const c = l[i] || { id: '', name: '', color: CORES[l.length % CORES.length]! };
  const mover = (act: string, nome: string, ic: string, fim: boolean): string => '<button type="button" class="rd" data-act="' + act + '" data-id="' + esc(id) + '" aria-label="' + nome + '"' + (fim ? ' disabled' : '') + '>' + ic + '</button>';
  openDlg('<h2>' + (id ? 'Editar categoria' : 'Nova categoria') + '</h2><form id="fCat" data-id="' + esc(c.id) + '"' + (back ? ' data-back="1"' : '') + '><div class="swatches" id="swatches">' + swatchesHtml(c.color) + '</div><div class="fl">' +
    linha('Nome', texto('c-name', 'required maxlength="24" value="' + esc(c.name) + '"')) +
    linha('Limite por mês', texto('c-lim', 'inputmode="decimal" placeholder="Sem limite" value="' + esc(String((STORE.limits || {})[c.id] || '').replace('.', ',')) + '"')) +
    (id ? '<div class="fr"><span>Posição na lista</span><span class="rds">' + mover('cat-up', 'Subir', UP, i === 0) + mover('cat-down', 'Descer', DOWN, i === l.length - 1) + '</span></div>' : '') + '</div>' +
    '<input type="hidden" id="c-hex" value="' + c.color + '">' + (id ? '<button type="button" class="tx-x" data-act="del-cat" data-id="' + esc(id) + '">Apagar categoria</button>' : '') +
    '<div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form>');
  if (!id) setTimeout(() => $('#c-name').focus(), 50);
}
export function setPickedColor(hex: string): void {
  campo('#c-hex').value = hex;
  campo('#c-color').value = hex;
  $$('#swatches .swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color?.toLowerCase() === hex.toLowerCase())));
}
export function openGoal(id?: string): void {
  const g = (STORE.goals || []).find((x) => x.id === id) || { name: '', target: '', saved: '', until: '' };
  openDlg('<h2>' + (id ? 'Editar meta' : 'Nova meta') + '</h2><form id="fGoal" data-id="' + esc(id || '') + '">' + valorao('g-target', esc(String(g.target).replace('.', ',')), 'required') + '<p class="fs">quanto você quer juntar</p><div class="fl">' +
    linha('Para quê', texto('g-name', 'required maxlength="40" placeholder="Viagem" value="' + esc(g.name) + '"')) +
    linha('Já tenho (R$)', texto('g-saved', 'inputmode="decimal" placeholder="0" value="' + esc(String(g.saved || '').replace('.', ',')) + '"')) +
    linha('Prazo', '<input id="g-until" class="fi" type="month" value="' + esc(g.until || '') + '">') + '</div>' + (id ? '<button type="button" class="tx-x" data-act="del-goal" data-id="' + esc(id) + '">Apagar meta</button>' : '') +
    '<div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form>');
}
export function openValue(formId: string, title: string, text: string, value: string | number | null, extra = '', label = 'Valor (R$)'): void {
  openDlg('<h2>' + title + '</h2><form id="' + formId + '">' + valorao('v-val', esc(String(value == null ? '' : value).replace('.', ',')), 'required', label.includes('%') ? '%' : 'R$') + '<p class="fs">' + text + '</p>' +
    '<div class="actions">' + (extra || cancelBtn) + '<button class="btn primary" type="submit">Salvar</button></div></form>');
  setTimeout(() => $('#v-val').focus(), 50);
}
export function closeSheet(): void { document.body.classList.remove('shb-open'); $('#sheetBg').hidden = true; $('#sheetB').hidden = true; }
