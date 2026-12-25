import type { Cupom, Grupo } from './tipos';
import { slideHtml } from './blocos';
import { catColor, catsList, isFixedTx, NOCAT, PALETTE, state, STORE, TX } from './estado';
import { t as T } from './idioma';
import { DOWN, UP } from './telas/config';
import { filteredTx, METHODS } from './telas/gastos';
import { $, $$, BRL, campo, dShort, esc, mName, pad, TODAY } from './util';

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
function openDlg(html: string): void { delete dlg().dataset.v; dlg().innerHTML = html; if (!dlg().open) dlg().showModal(); }
export function closeDlg(): void { if (dlg().open) dlg().close(); }
const cancelBtn = '<button type="button" class="btn" data-act="close">Cancelar</button>';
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
  const income = t.kind === 'income';
  const canAll = income && !t.manual && t.key && t.key.indexOf('id:') !== 0;
  openDlg('<h2>' + esc(t.desc) + '</h2><p class="muted small">' + (income ? '+ ' : '− ') + BRL(t.amount) + ' · ' + esc(t.method) + ' · ' + dShort(t.date) + '</p>' +
    '<form id="fTx" data-id="' + esc(id) + '"><label class="lbl" for="t-note">Descritivo (opcional)</label>' +
    '<input id="t-note" class="input" maxlength="80" autocomplete="off" placeholder="' + (income ? 'Ex.: meu pai me emprestou' : 'Ex.: presente da minha mãe') + '" value="' + esc(t.note || '') + '">' +
    (income ? '' : '<div class="fxsw"><span><b>Gasto fixo</b><small>' + (t.inst && t.inst.total > 1 ? 'Parcelas já entram nos fixos sozinhas.' : 'Aparece em Fixos e conta nos meses que vêm.') + '</small></span><button type="button" class="sw" role="switch" aria-label="Gasto fixo" aria-checked="' + isFixedTx(t) + '"' + (t.inst && t.inst.total > 1 ? ' disabled' : '') + ' data-act="toggle-fixed" data-id="' + esc(id) + '"><i></i></button></div>') +
    (income ? '' : '<span class="lbl">Categoria</span>' + (t.manual ? '' : '<p class="note" style="margin-bottom:6px">Vale para todas as compras parecidas, hoje e nas próximas.</p>') +
      '<div class="cat-grid" style="margin-top:6px">' + catsList().map((c) => '<button type="button" class="btn" data-act="setcat" data-id="' + esc(id) + '" data-cat="' + esc(c.id) + '" aria-pressed="' + (t.category === c.id) + '"><span class="dot" style="margin:0;background:' + catColor(c.id) + '"></span>' + esc(c.name) + '</button>').join('') + '</div>' +
      '<div style="margin-top:8px"><button type="button" class="linkbtn" data-act="manage-cats">Editar categorias</button></div>') +
    '<div class="actions">' + cancelBtn + '<button class="btn primary" type="submit">Salvar</button></div></form>' +
    '<div class="hr danger-zone" style="margin-top:16px"><div class="upper" style="margin-bottom:8px">Não é meu?</div><div class="actions" style="margin-top:0">' +
    '<button type="button" class="btn danger" data-act="tx-remove" data-id="' + esc(id) + '">' + (t.manual ? 'Apagar lançamento' : 'Remover esta transação') + '</button>' +
    (canAll ? slideHtml('tx-remove-all', id, 'Deslize para remover todas') : '') + '</div>' +
    '<p class="note" style="margin-top:8px">Removida, ela deixa de entrar nas contas. Dá para restaurar em Configurações.</p></div>');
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
export function closeSheet(): void { document.body.classList.remove('sh-open', 'shb-open'); $('#sheetBg').hidden = true; $('#sheet').hidden = true; $('#sheetB').hidden = true; }
