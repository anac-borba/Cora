import type { Aba, Grupo, Guardado, Lancamento, Simulacao } from './tipos';
import type { Botao, Tx } from './tipos';
import * as exportar from './exportar';
import * as idioma from './idioma';
import { abrirAlvo } from './alvo';
import { applyTheme } from './aparencia';
import { abrirAtalho, criarAtalho, desligarAtalho } from './atalho';
import { toast } from './avisos';
import { dayLabel } from './blocos';
import { addM, diffM, parseNum, priceChanges } from './calc';
import { addExpense, enviarAgora, guardarParaAbrir, idDoLancamento, moveCat, novoId, saveNote, saveStore, syncNow, undoable } from './dados';
import { budgetValue, byCat, catColor, catLabel, catsList, DATA, expenseIn, guessCat, HEX, incomeIn, invCfg, isFixedTx, NOCAT, plannedMonthly, setStore, state, STORE, TX } from './estado';
import { mudarCodigo } from './codigo';
import { faceDisable, faceEnable, faceLogin, setFaceUi } from './faceid';
import { t as T } from './idioma';
import { closeDlg, closeSheet, dlg, openAdd, openAparelhos, openB, openCatEdit, openCats, openCopias, openFilter, openGoal, openRemoved, openTx, openValue, pedirSenha, reopenDlg, setPickedColor } from './janelas';
import { render } from './render';
import { nameFor } from './servicos';
import { mediasPorCategoria, relatorioDoMes } from './relatorio';
import { apagarInstantaneo } from './instantaneo';
import { mudarAvisos } from './notificar';
import { calGo, closePop, openPop, sortCal } from './telas/calendario';
import { txListHtml } from './telas/gastos';
import { askPenny, mudarCategoria, nomeDaPergunta, readReceipt, receiptOf } from './telas/penny';
import { lembretes } from '../lib/lembretes';
import type { AppData } from '../lib/types';
import { proximas } from './telas/calendario';
import { $, BRL, campo, CUR, dShort, esc, esconder, mLong, oculto, perto, reais, semValor, TODAY } from './util';
import type { Mapa } from './tipos';

function restaurar(st: Partial<Guardado>, pergunta: string): void {
  if (!confirm(T(pergunta))) return;
  const before = JSON.stringify(STORE);
  closeDlg(); setStore(st); saveStore();
  toast({ title: 'Backup restaurado', tone: 'success', duration: 5200, action: { label: 'Desfazer', fn: () => { setStore(JSON.parse(before)); saveStore(); } } });
}
function goList(setup: () => void): void {
  setup(); state.tab = 'gastos'; state.showAll = false; render();
  const el = $('#txcard');
  if (el) el.scrollIntoView({ block: 'start' });
}
function salvarArquivo(conteudo: Blob, nome: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(conteudo); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function encerrar(el: Botao, body: object): Promise<void> {
  el.disabled = true;
  let ok = false;
  try { ok = (await fetch('/api/aparelhos', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).ok; } catch { ok = false; }
  toast(ok ? { title: 'Aparelho desconectado', tone: 'success', duration: 2400 } : { title: 'Não consegui desconectar', message: 'Tente de novo em instantes.', tone: 'error' });
  await openAparelhos();
}
export function removeTx(t: Tx): void {
  const row = document.querySelector('.tx[data-id="' + String(t.id).replace(/"/g, '') + '"]');
  closeDlg();
  if (row) row.classList.add('dust');
  setTimeout(() => undoable(t.manual ? 'Lançamento apagado' : 'Transação removida', t.desc.slice(0, 40), () => {
    if (t.manual) STORE.manual = STORE.manual.filter((x) => x.id !== idDoLancamento(t.id));
    else { STORE.hidden = STORE.hidden || {}; STORE.hidden[t.id] = { d: t.desc.slice(0, 60), a: t.amount, dt: t.date, dir: t.dir }; }
  }), row ? 420 : 0);
}
function salvarDetalhes(t: Tx): void {
  saveNote(t, campo('#t-note').value);
  const nome = campo('#t-nome').value.trim().slice(0, 60), novo = nome !== nameFor(t.desc);
  if (t.manual) {
    const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id));
    if (!m) return;
    if (novo && nome) m.desc = nome;
    const v = parseNum(campo('#t-val').value), data = campo('#t-data')?.value;
    if (v > 0) { m.amount = v; if (m.total && v >= m.total) delete m.total; }
    if (data && data <= TODAY) m.date = data;
    m.method = campo('#t-met').value;
    return;
  }
  if (novo) { const n = { ...STORE.names }; if (!nome || nome === nameFor(t.orig || t.desc)) delete n[t.key]; else n[t.key] = nome; STORE.names = n; }
  if (t.kind !== 'expense') return;
  const parte = parseNum(campo('#t-parte').value), partes = { ...STORE.shares };
  if (parte > 0 && parte < (t.total || t.amount)) partes[t.id] = parte; else delete partes[t.id];
  STORE.shares = partes;
}
export type Acao = (el: Botao) => unknown;
export const actions: Record<string, Acao> = {
  close: closeDlg,
  reload: () => location.reload(),
  theme: () => { applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); if (state.tab === 'config') render(); },
  prev: () => { if (diffM(state.month, CUR) < Math.max(12, TX.length ? diffM(TX[TX.length - 1]!.date.slice(0, 7), CUR) : 0)) { state.month = addM(state.month, -1); state.showAll = false; state.fl.days = []; render(); } },
  next: () => { if (diffM(CUR, state.month) < 2) { state.month = addM(state.month, 1); state.showAll = false; state.fl.days = []; render(); } },
  add: () => openAdd(state.tab === 'gastos' && state.dir === 'in' ? 'in' : 'out'),
  'add-in': () => openAdd('in'),
  'add-type': (el) => openAdd(el.dataset.id),
  filter: (el) => { state.filter = el.dataset.id; state.showAll = false; render(); },
  dir: (el) => { state.dir = el.dataset.id as 'in' | 'out'; state.filter = 'all'; state.showAll = false; render(); },
  more: () => { state.showAll = true; $('#txlist').innerHTML = txListHtml(); },
  'filter-open': () => openFilter(false),
  fl: (el) => {
    const g = el.dataset.g as Grupo, v = el.dataset.v, a = state.fl[g];
    const i = a.indexOf(v);
    if (i >= 0) a.splice(i, 1); else a.push(v);
    state.showAll = false; render();
    if (dlg().open) openFilter(true);
  },
  'fl-clear': () => { state.fl = { methods: [], cats: [], days: [] }; state.showAll = false; render(); if (dlg().open) openFilter(true); },
  gocat: (el) => { goList(() => { state.dir = 'out'; state.filter = 'all'; state.q = ''; state.fl = { methods: [], cats: [el.dataset.cat], days: [] }; }); },
  gomethod: (el) => { closeSheet(); goList(() => { state.dir = 'out'; state.filter = el.dataset.id; state.q = ''; state.fl = { methods: [], cats: [], days: [] }; }); },
  goin: () => { goList(() => { state.dir = 'in'; state.filter = 'all'; state.q = ''; state.fl = { methods: [], cats: [], days: [] }; }); },
  alvo: (el) => { closeSheet(); abrirAlvo(el.dataset.id); },
  'goto-uncat': () => { goList(() => { state.dir = 'out'; state.filter = 'uncat'; state.q = ''; state.fl = { methods: [], cats: [], days: [] }; }); },
  'cal-prev': () => calGo(-1),
  'cal-next': () => calGo(1),
  'cal-day': (el) => openPop(Number(el.dataset.day)),
  'cal-today': () => calGo(-state.cal.off),
  'all-tx': () => { goList(() => { state.month = addM(CUR, Math.min(0, state.cal.off)); state.dir = 'out'; state.filter = 'all'; state.q = ''; state.fl = { methods: [], cats: [], days: [] }; }); $('#scroll').scrollTop = 0; },
  'cal-close': () => closePop(true),
  'cal-sort': () => sortCal(),
  'sheet-x': () => closeSheet(),
  ask: (el) => { el.dataset.id === 'sim' ? askPenny(null, 'Simular uma compra', { type: 'sim', amount: null }) : askPenny(el.dataset.id, nomeDaPergunta(el.dataset.id)); if (el.dataset.id === 'reg') campo('#pnq').focus(); },
  bells: () => {
    const unc = expenseIn(CUR).filter((t) => !t.category).length, pcs = priceChanges(TX, CUR);
    const rows: string[] = [], lg = idioma.get(), vence = proximas(7);
    lembretes(DATA as unknown as AppData, STORE, TODAY).filter((l) => !/^(conta|reajuste):/.test(l.id)).slice(0, 5).forEach((l) => {
      const corpo = '<b translate="no">' + esc(semValor(l.titulo[lg])) + '</b><small translate="no">' + esc(semValor(l.texto[lg])) + '</small>';
      rows.push(l.ir ? '<button type="button" class="bl" data-act="alvo" data-id="' + esc(l.ir) + '">' + corpo + '</button>' : '<div class="bl">' + corpo + '</div>');
    });
    vence.slice(0, 3).forEach((x) => rows.push('<button type="button" class="bl" data-act="alvo" data-id="week"><b translate="no">' + esc(nameFor(x.desc)) + ' · ' + BRL(x.amount) + '</b><small>vence ' + (x.iso === TODAY ? 'hoje' : 'dia ' + x.d) + '</small></button>'));
    if (unc) rows.push('<button type="button" class="bl" data-act="goto-uncat"><b>' + unc + (unc > 1 ? ' compras sem categoria' : ' compra sem categoria') + '</b><small>Classifique uma vez e o app lembra</small></button>');
    pcs.slice(0, 3).forEach((p) => rows.push('<div class="bl"><b>' + esc(p.desc) + (p.to > p.from ? ' subiu ' : ' baixou ') + Math.abs(p.pct) + '%</b><small>de ' + BRL(p.from) + ' para ' + BRL(p.to) + '</small></div>'));
    const li = incomeIn(CUR).slice().sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
    if (li) rows.push('<button type="button" class="bl" data-act="goin"><b>' + esc(li.desc) + ' · ' + BRL(li.amount) + '</b><small>entrou ' + esc(dayLabel(li.date).toLowerCase()) + '</small></button>');
    openB('<h3 class="sh-t">Avisos</h3>' + (rows.join('') || '<p class="muted" style="padding:8px 4px 16px">Tudo em dia.</p>'));
  },
  'goto-sim': (el) => { const pv = el.previousElementSibling?.querySelector<HTMLInputElement>('[data-pv]'); if (pv?.value) state.sim.valor = pv.value; state.tab = 'simular'; render(); $('#scroll').scrollTop = 0; },
  'goto-config': () => { state.tab = 'config'; render(); $('#scroll').scrollTop = 0; },
  pay: (el) => { state.sim.pay = el.dataset.id; render(); },
  tx: (el) => { closePop(); openTx(el.dataset.id); },
  setcat: (el) => {
    const t = TX.find((x) => x.id === el.dataset.id);
    if (!t) return;
    const todas = $('#t-todas');
    if ($('#t-nome')) salvarDetalhes(t);
    mudarCategoria(t, el.dataset.cat, !todas || todas.getAttribute('aria-checked') === 'true');
    closeDlg(); saveStore(); toast({ title: 'Categoria alterada', tone: 'success', duration: 2200 });
  },
  'toggle-fixed': (el) => {
    const t = TX.find((x) => x.id === el.dataset.id);
    if (!t || (t.inst && t.inst.total > 1)) return;
    const k = t.key, was = isFixedTx(t);
    STORE.fixedMarked = STORE.fixedMarked || {}; STORE.fixedHidden = STORE.fixedHidden || {};
    if (was) { delete STORE.fixedMarked[k]; STORE.fixedHidden[k] = true; }
    else { STORE.fixedMarked[k] = true; delete STORE.fixedHidden[k]; }
    el.setAttribute('aria-checked', String(!was));
    saveStore();
    toast({ title: was ? 'Não é mais fixo' : 'Marcado como fixo', message: t.desc.slice(0, 34), tone: 'success', duration: 2200 });
  },
  'tx-remove': (el) => { const t = TX.find((x) => x.id === el.dataset.id); if (t) removeTx(t); },
  'tx-remove-all': (el) => {
    const t = TX.find((x) => x.id === el.dataset.id);
    if (!t) return;
    undoable('Entradas ignoradas', t.key.slice(0, 40), () => {
      STORE.hideKeys = STORE.hideKeys || {};
      STORE.hideKeys['in:' + t.key] = { n: t.key };
    });
  },
  'restore-tx': (el) => { if (STORE.hidden) delete STORE.hidden[el.dataset.id]; saveStore(); reopenDlg(); },
  'restore-key': (el) => { if (STORE.hideKeys) delete STORE.hideKeys[el.dataset.key]; saveStore(); reopenDlg(); },
  'cat-up': (el) => { moveCat(el.dataset.id, -1); reopenDlg(); },
  'cat-down': (el) => { moveCat(el.dataset.id, 1); reopenDlg(); },
  rate: () => openValue('fRate', 'Rendimento estimado', 'Percentual bruto ao ano usado nas previsões. Confira a taxa do seu Cofrinho no app do Itaú.', String(invCfg().rate).replace('.', ','), '<button type="button" class="btn" data-act="taxa-auto">Usar o CDI</button>', 'Taxa (% ao ano)'),
  aporte: () => openValue('fAporte', 'Aporte mensal planejado', 'Quanto você pretende guardar por mês. No modo automático, o app usa a sobra média entre entradas e gastos.', plannedMonthly().v, '<button type="button" class="btn" data-act="aporte-auto">Automático</button>', 'Valor por mês (R$)'),
  'aporte-auto': () => { STORE.invest = Object.assign(invCfg(), { monthly: null }); closeDlg(); saveStore(); },
  'set-theme': (el) => { applyTheme(el.dataset.id); render(); },
  'faceid-login': () => faceLogin(),
  'usar-senha': () => { setFaceUi(true); campo('#pw').focus(); },
  'usar-rosto': () => { $('#loginMsg').hidden = true; setFaceUi(false); return faceLogin(); },
  avisos: () => mudarAvisos(),
  codigo: () => mudarCodigo(),
  'face-enable': () => faceEnable(),
  'face-disable': () => faceDisable(),
  pwtoggle: (el) => {
    const i = campo('#pw'), show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    el.setAttribute('aria-pressed', String(show));
    el.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
  },
  'hide-fixed': (el) => undoable('Fixo ocultado', '', () => { STORE.fixedHidden = STORE.fixedHidden || {}; STORE.fixedHidden[el.dataset.key] = true; }),
  'e-fatura': (el) => {
    const t = TX.find((x) => x.id === el.dataset.id);
    if (t) undoable('Não conta mais como gasto', 'Os próximos pagamentos iguais também não.', () => { STORE.bills = { ...STORE.bills, [t.key]: true }; });
  },
  'restore-bill': (el) => { const b = { ...STORE.bills }; delete b[el.dataset.key]; STORE.bills = b; saveStore(); reopenDlg(); },
  'restore-fixed': () => { STORE.fixedHidden = {}; saveStore(); reopenDlg(); },
  removed: () => openRemoved(),
  receipt: () => { $('#receiptFile').click(); },
  'rc-no': (el) => { receiptOf(el.dataset.id)!.stage = 'no'; render(); },
  'rc-edit': (el) => { const r = receiptOf(el.dataset.id)!; r.stage = 'edit'; render(); openAdd('out', r.data); },
  'rc-yes': (el) => {
    const r = receiptOf(el.dataset.id)!, d = r.data!;
    const e = addExpense({ date: d.date, desc: d.desc, amount: d.amount, method: d.method, category: d.category });
    const m = state.chat.find((x) => x.r === r); if (m) m.r = { type: 'add', id: e.id };
    saveStore();
  },
  'undo-entry': (el) => { const ids = el.dataset.id.split(','); STORE.manual = (STORE.manual || []).filter((m) => !ids.includes(m.id)); saveStore(); },
  ocultar: () => { esconder(!oculto); render(); if (state.tab === 'inicio') toast({ title: oculto ? 'Valores escondidos' : 'Valores à mostra', duration: 1600 }); },
  atalho: () => abrirAtalho(),
  'atalho-criar': () => criarAtalho(),
  'atalho-fim': () => desligarAtalho(),
  copiar: async (el) => { try { await navigator.clipboard.writeText(el.dataset.v); el.textContent = 'Copiado'; } catch { toast({ title: 'Não consegui copiar', duration: 2400 }); } },
  'restaurar-copia': async (el) => {
    try {
      const r = await fetch('/api/store?copia=' + el.dataset.id, { credentials: 'same-origin' });
      if (!r.ok) throw new Error('copia');
      restaurar((await r.json()).store, 'Voltar ao que era nesse dia? O que você anotou depois sai.');
    } catch { toast({ title: 'Não consegui restaurar', message: 'Tente de novo em instantes.', tone: 'danger' }); }
  },
  'escolher-arquivo': () => { $('#backupFile').click(); },
  'toggle-year': (el) => {
    const t = TX.find((x) => x.id === el.dataset.id);
    if (!t) return;
    const liga = el.getAttribute('aria-checked') !== 'true';
    STORE.yearly = { ...STORE.yearly, [t.key]: liga };
    el.setAttribute('aria-checked', String(liga)); saveStore();
  },
  'taxa-auto': () => { STORE.invest = { rate: 13, monthly: STORE.invest?.monthly ?? null }; closeDlg(); saveStore(); },
  chave: (el) => el.setAttribute('aria-checked', String(el.getAttribute('aria-checked') !== 'true')),
  'nova-conversa': () => { state.chat = []; render(); guardarParaAbrir(); $('#scroll').scrollTop = 0; },
  'cat-fila': (el) => { const t = TX.find((x) => x.id === el.dataset.id); if (t) { mudarCategoria(t, el.dataset.cat, true); saveStore(); } },
  'set-lang': (el) => { idioma.save(el.dataset.id); idioma.set(el.dataset.id, document); render(); },
  'manage-cats': () => openCats(),
  'cat-edit': (el) => openCatEdit(el.dataset.id || ''),
  pickcolor: (el) => setPickedColor(el.dataset.color),
  'del-cat': (el) => {
    undoable('Categoria apagada', '', () => { STORE.cats = catsList().filter((c) => c.id !== el.dataset.id); });
  },
  'cat-reset': () => undoable('Categorias originais restauradas', '', () => { STORE.cats = null; }),
  goal: (el) => openGoal(el.dataset.id),
  'del-goal': (el) => undoable('Meta apagada', '', () => { STORE.goals = STORE.goals.filter((g) => g.id !== el.dataset.id); }),
  budget: () => openValue('fBudget', 'Orçamento mensal', 'Quanto você quer gastar por mês, no máximo.', STORE.budget || budgetValue(), '<button type="button" class="btn" data-act="budget-auto">Automático</button>'),
  'budget-auto': () => { STORE.budget = null; closeDlg(); saveStore(); },
  cofrinho: () => openValue('fCof', 'Saldo do Cofrinho', 'Informe o saldo atual do seu Cofrinho no app do Itaú.', STORE.cofrinho),
  sync: () => { syncNow(false); },
  backup: () => pedirSenha({ titulo: 'Fazer backup', texto: 'Com senha, só você abre o arquivo. Se esquecer a senha, não dá para recuperar. Deixe em branco para salvar sem senha.', botao: 'Salvar arquivo', nova: true, opcional: true, tentar: async (senha) => {
    const blob = new Blob([senha ? await exportar.backupComSenha(STORE, senha) : exportar.backupFrom(STORE)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cora-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return true;
  } }),
  'restore-backup': () => openCopias(),
  'report-pdf': (el) => {
    const ym = el.dataset.ym || state.month, gastos = expenseIn(ym), entradas = incomeIn(ym);
    if (!gastos.length && !entradas.length) { toast({ title: 'Nada para mostrar neste mês', duration: 2400 }); return; }
    const antes = [1, 2, 3].map((i) => expenseIn(addM(ym, -i))).filter((l) => l.length), medias: Mapa<number> = {};
    antes.forEach((l) => byCat(l).forEach(([c, v]) => { medias[c] = (medias[c] || 0) + v / antes.length; }));
    const bytes = relatorioDoMes({
      nomeDoMes: mLong(ym), idioma: idioma.locale(), gastos, entradas, combinado: budgetValue(),
      categorias: mediasPorCategoria(byCat(gastos), medias, catLabel, catColor), fixos: gastos.filter(isFixedTx)
    }, { T, valor: reais, dia: dShort, nome: nameFor });
    salvarArquivo(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'cora-' + ym + '.pdf');
    toast({ title: 'Relatório pronto', message: mLong(ym), tone: 'success', duration: 2400 });
  },
  'export-csv': () => {
    salvarArquivo(new Blob([exportar.csvFrom(TX, isFixedTx)], { type: 'text/csv;charset=utf-8' }), 'cora-transacoes.csv');
    toast({ title: 'Exportei', message: TX.length + (TX.length === 1 ? ' transação' : ' transações'), tone: 'success', duration: 2400 });
  },
  aparelhos: () => openAparelhos(),
  'encerrar-aparelho': (el) => encerrar(el, { id: el.dataset.id }),
  'encerrar-outros': (el) => { if (confirm(T('Desconectar todos os outros aparelhos? Neles, será preciso entrar com a senha de novo.'))) return encerrar(el, { outros: true }); },
  logout: async () => { await enviarAgora(); await apagarInstantaneo(); try { localStorage.removeItem('mg-uso'); } catch { } try { await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }); } catch { } location.reload(); }
};
document.addEventListener('click', (e) => {
  const el = perto(e, '[data-act],[data-tab]') as Botao | null;
  if (!el || el.disabled) return;
  if (el.closest('#sheetB')) closeSheet();
  if (el.dataset.tab) { const voltou = el.classList.contains('h-back'); state.tab = el.dataset.tab as Aba; render(); $('#scroll').scrollTop = voltou && state.tab === 'penny' ? $('#scroll').scrollHeight : 0; return; }
  actions[el.dataset.act]?.(el);
});
document.addEventListener('load', (e) => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('lg') && e.target.naturalWidth && e.target.naturalWidth < 48 && !/\.svg/.test(e.target.src)) perto(e, '.ci-b')?.remove(); }, true);
document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement && e.target.classList.contains('lg')) perto(e, '.ci-b')?.remove(); }, true);
document.addEventListener('change', (e) => {
  const alvo = e.target as HTMLInputElement;
  if (alvo.id === 'receiptFile') { const f = alvo.files && alvo.files[0]; alvo.value = ''; if (f) readReceipt(f); return; }
  if (alvo.id === 'backupFile') {
    const f = alvo.files && alvo.files[0];
    alvo.value = '';
    if (!f) return;
    f.text().then(async (txt) => {
      let st: Partial<Guardado> | undefined;
      if (exportar.backupTemSenha(txt)) {
        if (!(await pedirSenha({ titulo: 'Restaurar backup', texto: 'Digite a senha deste arquivo.', botao: 'Abrir', tentar: async (senha) => { st = await exportar.abrirBackup(txt, senha); return true; } }))) return;
      } else st = exportar.parseBackup(txt);
      if (!st) return;
      restaurar(st, 'Restaurar este backup? Os lançamentos, categorias e metas de agora serão substituídos pelos do arquivo.');
    }).catch((err) => toast({ title: 'Não consegui restaurar', message: err instanceof Error ? err.message : 'Arquivo inválido.', tone: 'danger', duration: 6000 }));
    return;
  }
  const k = alvo.dataset.sim as keyof Simulacao | undefined;
  if (k) { state.sim[k] = alvo.value; render(); }
});
document.addEventListener('input', (e) => {
  const alvo = e.target as HTMLInputElement;
  if (alvo.id === 'q') { state.q = alvo.value; state.showAll = false; $('#txlist').innerHTML = txListHtml(); }
});
document.addEventListener('submit', (e) => {
  const f = e.target as HTMLFormElement;
  if (f.id === 'loginForm') return;
  e.preventDefault();
  if (f.id === 'fAdd') {
    const amount = parseNum(campo('#a-val').value);
    if (!(amount > 0)) { campo('#a-val').setCustomValidity(T('Informe um valor maior que zero')); campo('#a-val').reportValidity(); return; }
    const inc = f.dataset.type === 'in';
    const addSnap = JSON.stringify(STORE);
    STORE.manual = STORE.manual || [];
    const entry: Lancamento = { id: novoId(), date: campo('#a-date').value || TODAY, desc: campo('#a-desc').value.trim(), amount, method: campo('#a-met').value, kind: inc ? 'income' : 'expense' };
    if (inc) entry.note = campo('#a-note').value.trim().slice(0, 80);
    addExpense(inc ? entry : Object.assign(entry, { category: campo('#a-cat').value }));
    state.month = entry.date.slice(0, 7);
    if (state.tab === 'gastos') { state.dir = inc ? 'in' : 'out'; state.filter = 'all'; state.fl = { methods: [], cats: [], days: [] }; }
    closeDlg(); saveStore();
    toast({ title: inc ? 'Entrada lançada' : 'Saída lançada', message: BRL(amount) + (entry.desc ? ' · ' + entry.desc.slice(0, 28) : ''), tone: 'success', duration: 4200, action: { label: 'Desfazer', fn: () => { setStore(JSON.parse(addSnap)); saveStore(); } } });
  } else if (f.id === 'fTx') {
    const t = TX.find((x) => x.id === f.dataset.id);
    if (t) salvarDetalhes(t);
    closeDlg(); saveStore();
  } else if (f.id === 'fRate') {
    const v = parseNum(campo('#v-val').value);
    STORE.invest = Object.assign(invCfg(), v > 0 && v <= 100 ? { rate: v, mine: true } : { rate: 13, mine: false });
    closeDlg(); saveStore();
  } else if (f.id === 'fAporte') {
    STORE.invest = Object.assign(invCfg(), { monthly: parseNum(campo('#v-val').value) });
    closeDlg(); saveStore();
  } else if (f.id === 'fCat') {
    const name = campo('#c-name').value.trim().slice(0, 24);
    const color = campo('#c-hex').value;
    const id = f.dataset.id || '';
    const l = catsList().map((c) => Object.assign({}, c));
    const dup = l.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase());
    if (!name || name.toLowerCase() === NOCAT.toLowerCase() || dup || !HEX.test(color)) {
      campo('#c-name').setCustomValidity(T(dup ? 'Já existe uma categoria com esse nome' : 'Escolha outro nome')); campo('#c-name').reportValidity(); return;
    }
    const i = l.findIndex((c) => c.id === id);
    if (i >= 0) { l[i].name = name; l[i].color = color; }
    else l.push({ id: 'c' + Date.now().toString(36), name, color });
    const limite = parseNum(campo('#c-lim').value), tetos = { ...STORE.limits }, alvo = id || l[l.length - 1]!.id;
    if (limite > 0) tetos[alvo] = limite; else delete tetos[alvo];
    STORE.limits = tetos;
    STORE.cats = l;
    const back = f.dataset.back;
    closeDlg(); saveStore(); if (back) openCats();
  } else if (f.id === 'fGoal') {
    const id = f.dataset.id || '';
    const g = { id: id || 'g' + Date.now().toString(36), name: campo('#g-name').value.trim(), target: parseNum(campo('#g-target').value), saved: parseNum(campo('#g-saved').value), monthly: parseNum(campo('#g-monthly').value), until: campo('#g-until').value || '' };
    STORE.goals = STORE.goals || [];
    const i = STORE.goals.findIndex((x) => x.id === g.id);
    if (i >= 0) STORE.goals[i] = g; else STORE.goals.push(g);
    closeDlg(); saveStore();
  } else if (f.id === 'fBudget') {
    const v = parseNum(campo('#v-val').value);
    STORE.budget = v > 0 ? v : null;
    closeDlg(); saveStore();
  } else if (f.id === 'fCof') {
    const v = parseNum(campo('#v-val').value);
    STORE.cofrinho = v > 0 ? v : null;
    closeDlg(); saveStore();
  }
  if (f.id !== 'fAdd' && f.id !== 'pnIn') toast({ title: 'Salvo', tone: 'success', duration: 1800 });
});
document.addEventListener('input', (e) => {
  const alvo = e.target as HTMLInputElement;
  if (alvo.id === 'a-val' || alvo.id === 'c-name') alvo.setCustomValidity('');
  if (alvo.id === 'a-desc' && $('#a-cat') && !$('#a-cat').dataset.touched) campo('#a-cat').value = guessCat(alvo.value);
  if (alvo.id === 'a-cat') alvo.dataset.touched = '1';
  if (alvo.id === 'c-color') setPickedColor(alvo.value); });
