import type { Divida, Guardado, Mensagem, Pedido, Periodo, Recibo, Resposta, Tx } from '../tipos';
import * as conversa from '../conversa';
import * as cupom from '../cupom';
import * as servicos from '../servicos';
import { aindaVem } from '../analises';
import { mascot } from '../aparencia';
import { addM, diffM, mRate, sum } from '../calc';
import { assuntoSolto, continuar, matchQuestion, parseMessage, parseVarios } from '../conversa';
import { anuais, distancia, fatura, fechamento, retrospectiva } from '../planos';
import { preverFimDoMes } from '../previsao';
import { addExpense, guardarParaAbrir, idDoLancamento, novoId, saveStore } from '../dados';
import { byCat, catColor, catLabel, catOf, catsList, DATA, daysInfo, expenseIn, fixed, incomeIn, guessCat, holdings, invCfg, monthsBack, NOCAT, saldoEmConta, setStore, state, STORE, TX, versao } from '../estado';
import { t as T } from '../idioma';
import { render } from '../render';
import { abertas, abrir, analisar, colunas, comLogo, daCategoria, type Fala, fila, maiuscula, malComecou, mesPassado, tarja } from './analise';
import { calItems, proximas } from './calendario';
import { chipDe } from './perguntas';
import { pct2 } from './invest';
import { simulate } from './simular';
import { $, BRL, CUR, dShort, esc, legivel, mName, money, mShort, oculto, semValor, TODAY, ymdOf } from '../util';

function tetoDe(c: string, v: number): string {
  const l = (STORE.limits || {})[c];
  return l ? '<small' + (v > l ? ' class="am"' : '') + '>' + Math.round((v / l) * 100) + '% de ' + BRL(l) + '</small>' : '<small></small>';
}
function dotChart(serie: number[], color: string, labs: string[]): string {
  const ex: number[] = []; serie.forEach((v, i) => { const nx = serie[i + 1] ?? v; for (let j = 0; j < 3; j++) ex.push(v + ((nx - v) * j) / 3); }); const vals = ex;
  const mx = Math.max.apply(null, vals.concat([1])), ROWS = 10;
  let h = '<div class="dots" style="--c:' + color + '" role="img" aria-label="Gasto por mês">';
  vals.forEach((v, k) => { const n = v > 0 ? Math.max(1, Math.round((v / mx) * ROWS)) : 0; h += '<div class="dc" style="--k:' + k + '">'; for (let r = ROWS; r >= 1; r--) h += '<i' + (r <= n ? ' class="on"' : '') + '></i>'; h += '</div>'; });
  return h + '</div><div class="dl"><span>' + esc(labs[0]) + '</span><span>' + esc(labs[Math.floor(labs.length / 2)]) + '</span><span>' + esc(labs[labs.length - 1]) + '</span></div>';
}
const todoAno = (): ReturnType<typeof anuais> => anuais(TX, STORE.yearly || {}, TODAY);
export function simOut(valor: string, n = 0): string {
  const s = simulate(valor, n);
  if (!(s.P > 0)) return '';
  return '<ul class="pt-l">' + s.scen.map((o) => fila(o.label, o.gap < 0 ? 'passa em ' + mShort(addM(CUR, o.worst)) : 'cabe', o.n > 1 ? o.n + 'x ' + BRL(o.parcela) : BRL(o.parcela), o.gap < 0 ? 'am' : '')).join('') + '</ul>';
}
function pennyCard(id: string): Fala {
  const a = analisar(id);
  if (a) return a;
  if (id === 'reg') return { say: 'O que foi e quanto custou? Por exemplo: “30 na padaria, no Pix”.', card: abrir('data-act="add"', 'Preencher à mão') };
  if (id === 'balance') {
    const s = saldoEmConta(), contas = (DATA.accounts || []).filter((a) => a.kind === 'checking' && a.balance != null);
    if (s == null) return { say: 'O banco não enviou o saldo da sua conta.', card: '' };
    const fim = preverFimDoMes(s, TX, TODAY);
    return { say: fim ? 'No fim do mês, deve ter cerca de ' + BRL(Math.round(fim.valor)) + '.' : 'Este é o saldo de agora.', card: tarja('Na conta', s, '', contas.length > 1 ? '<ul class="pt-l">' + contas.map((a) => fila('<span translate="no">' + esc(a.bank || a.name) + '</span>', '', BRL(a.balance!))).join('') + '</ul>' : '') };
  }
  if (id === 'uncat') {
    const l = TX.filter((t) => t.kind === 'expense' && !t.category), t = l[0];
    if (!t) return { say: 'Todas as compras têm categoria.', card: '' };
    return { say: l.length > 1 ? 'Faltam ' + l.length + ' compras. Qual é a categoria desta?' : 'Falta só uma. Qual é a categoria?', card: '<div class="pc"><div class="pc-k">' + comLogo(t) + '</div><div class="pc-v">' + money(t.amount) + '</div><div class="pc-s">' + esc(t.method + ' · ' + dShort(t.date)) + '</div><div class="pn-cats">' + catsList().map((c) => '<button type="button" class="btn" data-act="cat-fila" data-id="' + esc(t.id) + '" data-cat="' + esc(c.id) + '"><span class="dot" style="margin:0;background:' + catColor(c.id) + '"></span>' + esc(c.name) + '</button>').join('') + '</div></div>' };
  }
  if (id === 'next') {
    const B = daysInfo().B, ms = [1, 2, 3, 4, 5, 6].map((i) => { const ym = addM(CUR, i), v = fixed().at(i) + sum(todoAno().filter((a) => a.proxima.slice(0, 7) === ym)); return { ym, v, livre: B - v }; });
    return { say: 'Em ' + mName(ms[0]!.ym) + ', ' + BRL(ms[0]!.v) + ' já têm dono.', card: tarja('Já comprometido', ms[0]!.v, 'em ' + esc(mName(ms[0]!.ym)) + ', com parcelas, fixos e assinaturas', '<ul class="pt-l">' + ms.map((m) => fila(esc(mName(m.ym)), m.livre >= 0 ? 'livre ' + BRL(m.livre) : 'passa ' + BRL(-m.livre), BRL(m.v), m.livre < 0 ? 'am' : '')).join('') + '</ul>') + abrir('data-tab="fixos"', 'Ver fixos') };
  }
  if (id === 'bill') {
    const f = fatura(DATA.accounts || [], TX, TODAY);
    if (!f) return { say: 'O banco não enviou os dados da fatura.', card: '' };
    const faltam = distancia(TODAY, f.vence), pc = f.limite && f.usado != null ? Math.round((f.usado / f.limite) * 100) : null;
    return { say: f.fechada ? 'A fatura fechou e vence ' + (faltam > 1 ? 'em ' + faltam + ' dias.' : faltam ? 'amanhã.' : 'hoje.') : 'A fatura ainda está aberta. Ela fecha dia ' + Number(f.fecha.slice(8)) + '.',
      card: tarja(f.fechada ? 'Fatura fechada' : 'Fatura aberta', f.valor, 'soma das suas compras, pode variar um pouco', '<ul class="pt-l">' + fila('Vencimento', '', dShort(f.vence)) + (pc != null ? fila('Limite usado', pc + '%', BRL(f.usado!)) + fila('Limite total', '', BRL(f.limite!)) : '') + '</ul>') };
  }
  if (id === 'inst') {
    const l = fixed().items.filter((x) => x.type === 'inst').sort((a, b) => a.endOffset! - b.endOffset!);
    if (!l.length) return { say: 'Você não tem parcelas em andamento.', card: '' };
    const fim = addM(CUR, l[0]!.endOffset! + 1), solta = sum(l.filter((x) => x.endOffset === l[0]!.endOffset));
    return { say: 'Em ' + mName(fim) + ', sobram ' + BRL(solta) + ' a mais por mês.', card: tarja('Parcelas', sum(l), 'por mês', '<ul class="pt-l">' + l.map((x) => { const m = addM(CUR, x.endOffset!); return fila(comLogo(x), 'até ' + mShort(m) + '/' + m.slice(2, 4), BRL(x.amount)); }).join('') + '</ul>') };
  }
  if (id === 'annual') {
    const l = todoAno();
    if (!l.length) return { say: 'Ainda não encontrei contas que vêm uma vez por ano. Para marcar uma, abra a compra e ligue “Todo ano”.', card: '' };
    return { say: 'Guardando ' + BRL(sum(l) / 12) + ' por mês, elas não pesam quando chegam.', card: tarja('Contas anuais', sum(l), 'por ano', '<ul class="pt-l">' + l.map((a) => fila(comLogo(a), 'em ' + mShort(a.proxima.slice(0, 7)), BRL(a.amount))).join('') + '</ul>') };
  }
  if (id === 'close') {
    const f = fechamento(TX, addM(CUR, -1));
    if (!f) return { say: 'Não tenho o mês passado para comparar.', card: '' };
    const d = f.antes == null ? 0 : f.total - f.antes, seta = (v: number): string => (Math.abs(v) < 1 ? 'igual' : (v > 0 ? '+ ' : '− ') + BRL(Math.abs(v)));
    return { say: f.antes == null ? 'Foi assim que ' + mName(f.ym) + ' fechou.' : mName(f.ym).replace(/^./, (a) => a.toUpperCase()) + ' fechou com ' + BRL(Math.abs(d)) + (d > 0 ? ' a mais' : ' a menos') + ' que ' + mName(addM(f.ym, -1)) + '.',
      card: tarja(mName(f.ym).replace(/^./, (a) => a.toUpperCase()), f.total, f.anoPassado != null ? 'um ano antes, ' + BRL(f.anoPassado) : '', '<ul class="pt-l">' + f.categorias.slice(0, 6).map((c) => fila(daCategoria(c.id), f.antes == null ? '' : seta(c.valor - c.antes), BRL(c.valor))).join('') + '</ul>') + abrir('data-act="report-pdf" data-ym="' + f.ym + '"', 'Baixar em PDF') };
  }
  if (id === 'year') {
    const ano = Number(CUR.slice(5)) <= 2 ? String(Number(CUR.slice(0, 4)) - 1) : CUR.slice(0, 4), a = retrospectiva(TX, ano, TODAY);
    if (!a) return { say: 'Não tenho compras de ' + ano + '.', card: '' };
    const linha = (k: string, v: string, info = ''): string => '<li class="pt-r"><span>' + k + '</span><small>' + info + '</small><b>' + v + '</b></li>';
    return { say: a.de.slice(5) === '01' ? 'Este foi o seu ' + ano + '.' : 'Este foi o seu ' + ano + ', de ' + mName(a.de) + ' a ' + mName(a.ate) + '. Antes disso, o banco não me mandou nada.',
      card: tarja(ano, a.total, BRL(a.media) + ' por mês, em média', '<ul class="pt-l">' + linha('Mês mais caro', BRL(a.maior.valor), esc(mName(a.maior.ym))) + (a.loja ? linha('Onde você mais foi', a.loja.vezes + 'x', '<em translate="no">' + esc(servicos.nameFor(a.loja.desc)) + '</em>') : '') + a.categorias.slice(0, 5).map(([c, v]) => fila(daCategoria(c), Math.round((v / a.total) * 100) + '%', BRL(v))).join('') + '</ul>') };
  }
  if (id === 'valor') return { say: 'Faltou o valor. Escreva de novo com quanto custou.', card: '' };
  if (id === 'fixed') {
    const it = calItems(fixed(), 0), falta = it.filter((x) => !x.paid && aindaVem(x.d, TODAY)), v = falta.concat(it.filter((x) => !falta.includes(x))), corte = v.length > 7 ? 6 : 7;
    if (!it.length) return { say: 'Ainda não encontrei gastos que se repetem todo mês.', card: '' };
    const linhas = v.slice(0, corte).map((x) => fila(comLogo(x), x.paid ? 'pago' : 'dia ' + x.d, BRL(x.amount))).join('');
    return { say: falta.length ? 'Ainda vencem ' + BRL(sum(falta)) + ' neste mês.' : 'Nada mais vence neste mês.', card: tarja('Fixos', sum(it), 'por mês', '<ul class="pt-l">' + linhas + '</ul>') + abrir('data-tab="fixos"', v.length > corte ? 'Ver os ' + v.length : 'Ver detalhes') };
  }
  if (id === 'saved') {
    const tem = holdings(), metas = STORE.goals || [], rende = tem * mRate(invCfg().rate);
    if (!tem && !metas.length) return { say: 'Ainda não há nada guardado.', card: abrir('data-tab="invest"', 'Começar a guardar') };
    const linhas = metas.slice(0, 5).map((g) => fila('<span translate="no">' + esc(g.name) + '</span>', Math.min(100, Math.round(((g.saved || 0) / (g.target || 1)) * 100)) + '%', BRL(g.target))).join('');
    return { say: metas.length ? 'Este é o total, com as suas metas.' : 'Este é o total guardado hoje.', card: tarja('Guardado', tem, tem > 0 ? 'rende cerca de ' + BRL(rende) + ' por mês' : '', linhas && '<ul class="pt-l">' + linhas + '</ul>') + abrir('data-tab="invest"', 'Ver metas e previsão') };
  }
  if (id === 'cats') {
    const cats = byCat(expenseIn(CUR));
    if (!cats.length) return { say: 'Ainda não há gastos neste mês.', card: abrir('data-act="manage-cats"', 'Editar categorias') };
    const linhas = cats.map(([c, v]) => '<li><button type="button" class="pt-r" data-act="gocat" data-cat="' + esc(c) + '"><span><i class="pt-c" style="background:' + catColor(c) + '"></i>' + esc(catLabel(c)) + '</span>' + tetoDe(c, v) + '<b>' + BRL(v) + '</b></button></li>').join('');
    return { say: 'Foi assim que ' + mName(CUR) + ' se dividiu.', card: tarja('Categorias', cats.reduce((a, c) => a + c[1], 0), '', '<ul class="pt-l">' + linhas + '</ul>') + abrir('data-act="manage-cats"', 'Editar categorias') };
  }
  const ms = monthsBack(12), labs = ms.map((m) => mShort(m));
  if (id === 'spend') {
    const cedo = expenseIn(CUR).filter((t) => t.date <= TODAY).length < 5 && expenseIn(mesPassado()).length > 0, ym = cedo ? mesPassado() : CUR, cats = byCat(expenseIn(ym)), tot = cats.reduce((a, c) => a + c[1], 0);
    if (!cats.length) return { say: 'Ainda não há gastos neste mês.', card: '' };
    const top = cats[0], ser = ms.map((m) => expenseIn(m).filter((t) => t.category === top[0]).reduce((a, t) => a + t.amount, 0));
    const rows = cats.slice(1, 4).map(([c, v]) => '<button type="button" class="pc-r" data-act="gocat" data-ym="' + ym + '" data-cat="' + esc(c) + '"><i style="background:' + catColor(c) + '"></i><span>' + esc(catLabel(c)) + '</span><b>' + BRL(v) + '</b></button>').join('');
    return { say: (cedo ? malComecou(ym) : '') + 'A maior parte foi para ' + catLabel(top[0]) + '.', card: '<div class="pc"><div class="pc-k"><i style="background:' + catColor(top[0]) + '"></i>' + esc(catLabel(top[0])) + '</div><div class="pc-v">' + money(top[1]) + '</div><div class="pc-s cor" style="--claro:' + legivel(catColor(top[0])) + ';--escuro:' + legivel(catColor(top[0]), true) + '">' + Math.round((top[1] / tot) * 100) + '% do que saiu em ' + esc(mName(ym)) + '</div>' + dotChart(ser, catColor(top[0]), labs) + rows + '</div>' };
  }
  if (id === 'day') {
    const di = daysInfo();
    if (di.B <= 0) return { say: 'Defina quanto quer gastar no mês para eu calcular.', card: '<button type="button" class="pill-b wide" data-tab="config">Definir combinado</button>' };
    return { say: di.left < 0 ? (di.left + di.due >= 0 ? 'Com as contas que ainda vencem, faltam ' + BRL(-di.left) + '.' : 'Você já passou do combinado em ' + BRL(-di.left) + '.') : di.due > 0 ? 'Já separei ' + BRL(di.due) + ' para as contas que ainda vencem.' : 'Assim você chega ao fim do mês no azul.', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Por dia</div><div class="pc-v">' + money(di.perDay) + '</div><div class="pc-s" style="color:var(--or-t)">restam ' + di.daysLeft + (di.daysLeft > 1 ? ' dias' : ' dia') + ' e ' + BRL(Math.max(0, di.left)) + '</div></div>' };
  }
  if (id === 'save') {
    return { say: 'Quanto você quer guardar por mês?', card: '<div class="pc" id="svc"><div class="pc-k"><i style="background:#12A8FF"></i>Guardando a ' + pct2(invCfg().rate) + ' ao ano</div><div id="sv-out">' + saveOut(300) + '</div><input id="sv" class="sv" type="range" min="0" max="2000" step="50" value="300" aria-label="Valor por mês"><div class="sv-l"><span>R$ 0</span><b id="sv-m">R$ 300 por mês</b><span>R$ 2.000</span></div><button type="button" class="pill-b dark wide" data-tab="invest">Começar a guardar</button></div>' };
  }
  if (id === 'top') {
    const l = expenseIn(CUR).slice().sort((a, b) => b.amount - a.amount)[0];
    if (!l) return { say: 'Ainda não há gastos neste mês.', card: '' };
    return { say: 'Este foi o maior gasto do mês.', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Maior gasto</div><div class="pc-v">' + money(l.amount) + '</div><div class="pc-s">' + esc(l.desc) + ' · ' + esc(dShort(l.date)) + '</div></div><button type="button" class="pill-b wide" data-act="tx" data-id="' + esc(l.id) + '">Ver detalhes</button>' };
  }
  if (id === 'week') {
    const it = proximas(7);
    if (!it.length) return { say: 'Nada vence nos próximos 7 dias.', card: '' };
    const tot = it.reduce((a, x) => a + x.amount, 0);
    return { say: it.length > 1 ? 'Vencem ' + it.length + ' contas nos próximos 7 dias.' : 'Vence 1 conta nos próximos 7 dias.', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Próximos 7 dias</div><div class="pc-v">' + money(tot) + '</div>' + '<ul class="pt-l">' + it.map((x) => fila(comLogo(x), 'dia ' + x.d, BRL(x.amount))).join('') + '</ul>' + '</div>' };
  }
  if (id === 'month') {
    const td = Number(TODAY.slice(8, 10)), prev = addM(CUR, -1);
    const a = sum(expenseIn(CUR)), b = sum(expenseIn(prev).filter((t) => Number(t.date.slice(8, 10)) <= td));
    if (!b) return { say: 'Não tenho o mês passado para comparar.', card: '' };
    const d = a - b, pc = Math.round((Math.abs(d) / b) * 100), ano = sum(expenseIn(addM(CUR, -12)).filter((t) => Number(t.date.slice(8, 10)) <= td));
    return { say: d > 0 ? 'Você está gastando mais que no mês passado.' : 'Você está gastando menos que no mês passado.', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Até o dia ' + td + '</div><div class="pc-v">' + money(Math.abs(d)) + '</div><div class="pc-s">' + (d > 0 ? 'a mais' : 'a menos') + ' (' + pc + '%) que em ' + esc(mName(prev)) + '</div>' + (ano ? '<ul class="pt-l">' + fila('Há um ano', '', BRL(ano)) + '</ul>' : '') + '</div>' };
  }
  return { say: 'Essa eu ainda não sei responder. Talvez uma destas ajude:', card: '<div class="pn-sug">' + ['spend', 'why', 'week'].map((x) => chipDe({ id: x })).join('') + '</div>' };
}
function fvm(m: number, months: number): number { const r = mRate(invCfg().rate); return r ? m * ((Math.pow(1 + r, months) - 1) / r) : m * months; }
export function saveOut(m: number): string {
  const ys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], mx = fvm(2000, 120) || 1;
  return '<div class="pc-v">' + money(fvm(m, 60)) + '</div><div class="pc-s" style="color:var(--or-t)">em 5 anos</div><div class="bars" aria-hidden="true">' + ys.map((y) => '<i style="height:' + Math.max(4, Math.round((fvm(m, y * 12) / mx) * 100)) + '%"' + (y > 5 ? ' class="dim"' : '') + '></i>').join('') + '</div>';
}
function janela(p: Periodo | undefined): { lista: string[]; quando: string; rotulo: string; de?: string; ate?: string } {
  const tras = (n: number): string[] => Array.from({ length: n }, (_, i) => addM(CUR, -i));
  if (p?.meses && p.meses > 1) return { lista: tras(p.meses), quando: 'nos últimos ' + p.meses + ' meses', rotulo: 'últimos ' + p.meses + ' meses' };
  if (p?.tudo) {
    const antiga = TX.reduce((a, t) => (t.kind === 'expense' && t.date.slice(0, 7) < a ? t.date.slice(0, 7) : a), CUR);
    return { lista: tras(diffM(antiga, CUR) + 1), quando: 'desde ' + mName(antiga), rotulo: 'desde ' + mName(antiga) };
  }
  if (p?.anoPassado) { const a = String(Number(CUR.slice(0, 4)) - 1); return { lista: Array.from({ length: 12 }, (_, i) => a + '-' + String(12 - i).padStart(2, '0')), quando: 'em ' + a, rotulo: 'em ' + a }; }
  if (p?.ano) { const l = tras(Number(CUR.slice(5))); return { lista: l, quando: 'em ' + CUR.slice(0, 4), rotulo: 'em ' + CUR.slice(0, 4) }; }
  if (p?.dia !== undefined || p?.semana !== undefined) {
    const [y, mm, d] = TODAY.split('-').map(Number), menos = (n: number): string => ymdOf(new Date(y, mm - 1, d - n)), seg = (new Date(y, mm - 1, d).getDay() + 6) % 7;
    const de = p.dia !== undefined ? menos(p.dia) : menos(seg + 7 * p.semana!), ate = p.dia !== undefined ? de : p.semana ? menos(seg + 1) : TODAY;
    const quando = p.dia !== undefined ? ['hoje', 'ontem', 'anteontem'][p.dia]! : p.semana ? 'na semana passada' : 'nesta semana';
    return { lista: Array.from(new Set([ate.slice(0, 7), de.slice(0, 7)])), quando, rotulo: quando, de, ate };
  }
  const m = p?.mes ? addM(CUR, -((Number(CUR.slice(5)) - p.mes + 12) % 12)) : addM(CUR, -(p?.atras || 0));
  return { lista: [m], quando: 'em ' + mName(m), rotulo: mName(m) };
}
function botoes(r: Extract<Resposta, { type: 'feito' }>): string {
  const b = (podeDesfazer(r) ? '<button type="button" class="btn" data-act="desfazer-fala">Desfazer</button>' : '') + (r.tx && TX.some((t) => t.id === r.tx) ? '<button type="button" class="btn" data-act="tx" data-id="' + esc(r.tx) + '">Ver detalhes</button>' : '');
  return b && '<div class="pn-acts">' + b + '</div>';
}
function pennyReply(r: Resposta): Fala {
  if (r.type === 'sim') {
    const v = r.amount ? String(r.amount).replace('.', ',') : '';
    const c = v && r.n ? simulate(v, r.n).scen.find((x) => x.n === r.n) : undefined;
    return { say: c ? 'Em ' + c.n + 'x são ' + BRL(c.parcela) + ' por mês, e ' + (c.gap < 0 ? 'passa do combinado em ' + mName(addM(CUR, c.worst)) : 'cabe') + '.' : v ? 'Veja como fica em cada forma de pagar.' : 'Quanto custa?', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Simular uma compra</div><label class="pv">R$<input inputmode="decimal" data-pv autocomplete="off" placeholder="0" aria-label="Valor da compra (R$)" value="' + esc(v) + '"></label><div class="pv-o">' + simOut(v, r.n) + '</div></div>' + abrir('data-act="goto-sim"', 'Ver mês a mês') };
  }
  const up = maiuscula;
  const line = (l: string, v: string, hot = false): string => '<div class="sb-r"><span>' + esc(l) + '</span><b' + (hot ? ' class="amber"' : '') + '>' + v + '</b></div>';
  const card = (k: string, v: number, sub: string, more = '', cat: string | null = null): string => '<div class="pc"><div class="pc-k"><i style="background:' + (cat ? catColor(cat) : '#12A8FF') + '"></i><span translate="no">' + esc(k) + '</span></div><div class="pc-v">' + money(v) + '</div><div class="pc-s">' + sub + '</div>' + (more || '') + '</div>';
  if (r.type === 'feito') return { say: r.say, card: botoes(r) };
  if (r.type === 'receipt') {
    const btn = (act: string, l: string, cls = ''): string => '<button type="button" class="btn' + (cls || '') + '" data-act="' + act + '" data-id="' + r.key + '">' + l + '</button>';
    if (r.stage === 'reading') return { say: 'Lendo o cupom…', card: '' };
    if (r.stage === 'fail') return { say: 'Não consegui ler o valor. Tente uma foto mais de perto e sem sombra, ou escreva o gasto.', card: '' };
    if (r.stage === 'edit') return { say: 'Abri o lançamento para você corrigir.', card: '' };
    if (r.stage === 'no') return { say: 'Tudo bem, não registrei.', card: '' };
    const d = r.data!, cat = d.category || null;
    return { say: 'Posso registrar?', card: card(d.desc, d.amount, esc((cat ? catLabel(cat) : NOCAT) + ' · ' + d.method + ' · ' + dShort(d.date)), '', cat) + '<div class="pn-acts">' + btn('rc-no', 'Não') + btn('rc-edit', 'Corrigir') + btn('rc-yes', 'Sim', ' primary') + '</div>' };
  }
  const di = daysInfo();
  if (r.type === 'add') {
    if (!(STORE.manual || []).some((x) => x.id === r.id)) return { say: 'Lançamento desfeito.', card: '' };
    const t = TX.find((x) => x.id === r.id);
    if (!t) return { say: 'Este gasto já chegou do banco, então ficou só um.', card: '' };
    if (t.kind === 'income') return { say: 'Anotei a entrada.', card: card(t.desc, t.amount, esc(t.method + ' · ' + dShort(t.date))) + '<div class="pn-acts"><button type="button" class="btn" data-act="undo-entry" data-id="' + esc(r.id) + '">Desfazer</button></div>' };
    const extra = t.total ? line('Compra inteira', BRL(t.total)) : t.inst && t.inst.total > 1 ? line('Parcelas', t.inst.total + 'x ' + BRL(t.amount)) : '';
    const dv = (STORE.owed || []).filter((d) => d.tx === r.id);
    return { say: 'Anotado.' + (dv.length ? ' ' + quemDeve(dv.map((d) => d.who), dv[0]!.amount) : '') + (r.guess ? ' Supus que foi no cartão; se foi em dinheiro, diga “em dinheiro” no fim.' : ''),
      card: card(t.desc, t.amount, esc(catLabel(catOf(t)) + ' · ' + t.method + ' · ' + dShort(t.date)), extra + (di.B > 0 ? line('Resta no mês', (di.left < 0 ? '− ' : '') + BRL(Math.abs(di.left)), di.left < 0) + (t.category && t.date.slice(0, 7) === CUR ? line(T(catLabel(t.category)) + ' neste mês', BRL(sum(expenseIn(CUR).filter((x) => x.category === t.category)))) : '') : ''), t.category) +
        '<div class="pn-acts"><button type="button" class="btn" data-act="undo-entry" data-id="' + esc(r.id) + '">Desfazer</button><button type="button" class="btn" data-act="tx" data-id="' + esc(r.id) + '">Trocar categoria</button></div>' };
  }
  if (r.type === 'fit') {
    if (di.B <= 0) return pennyCard('day');
    const due = di.due, resta = di.left + due, after = di.left - r.amount;
    return { say: after < 0 ? 'Não cabe no combinado deste mês: faltariam ' + BRL(-after) + '.' : 'Cabe. Sobram ' + BRL(after) + ' para o resto do mês, ' + BRL(after / di.daysLeft) + ' por dia.',
      card: card(r.desc ? up(r.desc) : T('Compra'), r.amount, 'à vista', line('Resta do combinado', (resta < 0 ? '− ' : '') + BRL(Math.abs(resta)), resta < 0) + (due > 0 ? line('Contas que ainda vencem', '− ' + BRL(due)) : '') + line('Depois da compra', (after < 0 ? '− ' : '') + BRL(Math.abs(after)), after < 0)) };
  }
  if (r.type === 'adds') {
    const l = TX.filter((t) => r.ids.includes(t.id));
    if (!l.length) return { say: 'Lançamento desfeito.', card: '' };
    return { say: 'Anotei ' + l.length + (l.length > 1 ? ' gastos.' : ' gasto.') + (r.guess ? ' Supus que foi no cartão; se foi em dinheiro, diga “em dinheiro” no fim.' : ''), card: card(T('Total'), sum(l), '', '<ul class="pt-l">' + l.map((t) => '<li><button type="button" class="pt-r" data-act="tx" data-id="' + esc(t.id) + '"><span>' + comLogo(t) + '</span><small>' + esc(catLabel(catOf(t))) + '</small><b>' + BRL(t.amount) + '</b></button></li>').join('') + '</ul>') + '<div class="pn-acts"><button type="button" class="btn" data-act="undo-entry" data-id="' + esc(r.ids.join(',')) + '">Desfazer</button></div>' };
  }
  if (r.tipo) return resumoDe(r);
  const assuntos = separar(r.term), { lista, quando, rotulo, de, ate } = janela(r.per), todos = lista.flatMap((m) => expenseIn(m)).filter((t) => !de || (t.date >= de && t.date <= ate!));
  const partes = assuntos.map((a) => ({ ...a, l: todos.filter(a.serve) })), todas = todos.filter((t) => partes.some((p) => p.l.includes(t))), n = todas.length, q = !!r.term, c = partes.length === 1 ? partes[0]!.cat : null, name = partes.map((p) => p.nome).join(' e ');
  if (!n && q && (!r.per || r.per.ano)) {
    const outro = pennyReply({ ...r, per: r.per ? { anoPassado: true } : { atras: 1 } });
    if (outro.card) return { say: 'Nada ' + quando + ' ainda. ' + outro.say, card: outro.card };
  }
  if (!n) return { say: !q ? 'Nenhum gasto ' + quando + '.' : c || partes[0]!.meio ? 'Nenhum gasto com ' + name + ' ' + quando + '.' : 'Não achei gastos com “' + r.term + '” ' + quando + '.', card: '' };
  const compras = (x: number): string => x + (x > 1 ? ' compras' : ' compra');
  const linha = (t: Tx): string => '<li><button type="button" class="pt-r" data-act="tx" data-id="' + esc(t.id) + '"><span>' + comLogo(t) + '</span><small>' + esc(dShort(t.date)) + '</small><b>' + BRL(t.amount) + '</b></button></li>';
  const ul = (l: Tx[]): string => '<ul class="pt-l">' + l.map(linha).join('') + '</ul>';
  const dobra = (nome: string, info: string, l: Tx[]): string => '<details class="pt-d"><summary class="pt-r"><span>' + nome + '</span><small>' + info + '</small><b>' + BRL(sum(l)) + '</b></summary>' + ul(l) + '</details>';
  const corte = n > 8 ? 7 : 8, meses = lista.map((m) => ({ m, l: todas.filter((t) => t.date.slice(0, 7) === m) })).filter((x) => x.l.length);
  const tabela = partes.length > 1 ? partes.filter((p) => p.l.length).map((p) => dobra('<em class="dv-n" translate="no">' + esc(p.nome) + '</em>', compras(p.l.length), p.l)).join('')
    : lista.length > 1 && !de ? meses.map(({ m, l }) => dobra(esc(up(mName(m))), compras(l.length), l)).join('')
    : ul(todas.slice(0, corte)) + (n > corte ? dobra('mais ' + compras(n - corte), '', todas.slice(corte)) : '');
  return { say: (n > 1 ? 'Foram ' : 'Foi ') + compras(n) + ' ' + quando + '.', card: card(name, sum(todas), esc(rotulo), tabela, c) };
}
interface Assunto { nome: string; cat: string | null; meio: boolean; serve: (t: Tx) => boolean }
const MEIOS: Array<[string, RegExp]> = [['Pix', /^pix$/], ['Cartão', /^(?:meu )?(?:cartao|credito|card)(?: de credito)?$/], ['Débito', /^(?:cartao de )?debito$/], ['Boleto', /^boletos?$/], ['Dinheiro', /^(?:dinheiro|especie|cash)$/], ['Transferência', /^transferencias?$/]];
const textoDe = (t: Tx): string => conversa.strip([t.desc, t.orig, servicos.nameFor(t.desc), t.note].join(' '));
/** O que a pessoa quis dizer com uma palavra: tudo, uma forma de pagamento, uma categoria ou uma loja. */
function assuntoDe(termo: string): Assunto {
  const q = conversa.strip(termo).trim(), meio = MEIOS.find(([, re]) => re.test(q)), c = q ? catsList().find((x) => conversa.mesmoAssunto(termo, x.name) || conversa.mesmoAssunto(termo, T(x.name))) : undefined;
  if (!q) return { nome: T('Gastos'), cat: null, meio: false, serve: () => true };
  if (meio) return { nome: T(meio[0]), cat: null, meio: true, serve: (t) => t.method === meio[0] };
  if (c) return { nome: T(c.name), cat: c.id, meio: false, serve: (t) => t.category === c.id || (!t.category && conversa.citado(termo, t.desc + ' ' + (t.note || ''))) };
  return { nome: servicos.known(termo) ? servicos.nameFor(termo) : maiuscula(termo), cat: null, meio: false, serve: (t) => textoDe(t).includes(q) };
}
/** "uber e ifood" são dois assuntos; "contas e planos" é uma categoria só. */
function separar(termo: string): Assunto[] {
  const inteiro = assuntoDe(termo), l = termo.split(/\s*,\s*|\s+(?:e|and)\s+/i).map((x) => x.replace(/^(?:com|no|na|em|o|a)\s+/i, '').trim()).filter(Boolean);
  return l.length < 2 || inteiro.cat || inteiro.meio || TX.some((t) => t.kind === 'expense' && inteiro.serve(t)) ? [inteiro] : l.slice(0, 4).map(assuntoDe);
}
/** Quanto entrou, quanto sobrou e a média por mês. */
function resumoDe(r: Extract<Resposta, { type: 'sum' }>): Fala {
  const { lista, quando, rotulo } = janela(r.per), nomes = (v: string[]): string[] => v.map((m) => mShort(m));
  if (r.tipo === 'media') {
    const a = separar(r.term), ms = [6, 5, 4, 3, 2, 1].map((i) => addM(CUR, -i)).filter((m) => expenseIn(m).length), v = ms.map((m) => sum(expenseIn(m).filter((t) => a.some((x) => x.serve(t))))), total = v.reduce((x, y) => x + y, 0);
    if (!total) return { say: 'Ainda não tenho meses completos para calcular.', card: '' };
    return { say: 'A conta usa os últimos ' + ms.length + (ms.length > 1 ? ' meses completos.' : ' mês completo.'), card: tarja(r.term ? '<span translate="no">' + esc(a.map((x) => x.nome).join(' e ')) + '</span>' : 'Média por mês', total / ms.length, 'por mês, em média', colunas(v, nomes(ms), v.indexOf(Math.max(...v)))) };
  }
  const entradas = lista.flatMap((m) => incomeIn(m)).filter((t) => t.date <= TODAY), entrou = sum(entradas);
  if (r.tipo === 'entrou') {
    if (!entradas.length) return { say: 'Nenhuma entrada ' + quando + '.', card: '' };
    return { say: (entradas.length > 1 ? 'Foram ' + entradas.length + ' entradas ' : 'Foi 1 entrada ') + quando + '.', card: tarja('Entrou', entrou, esc(rotulo), '<ul class="pt-l">' + entradas.slice(0, 8).map((t) => '<li><button type="button" class="pt-r" data-act="tx" data-id="' + esc(t.id) + '"><span>' + comLogo({ ...t, kind: 'income' } as Tx) + '</span><small>' + esc(dShort(t.date)) + '</small><b>' + BRL(t.amount) + '</b></button></li>').join('') + '</ul>') };
  }
  const saiu = sum(lista.flatMap((m) => expenseIn(m)).filter((t) => t.date <= TODAY)), d = entrou - saiu;
  if (!entrou && !saiu) return { say: 'Nenhum movimento ' + quando + '.', card: '' };
  return { say: d >= 0 ? 'Entrou mais do que saiu ' + quando + '.' : 'Saiu mais do que entrou ' + quando + '.', card: tarja(d >= 0 ? 'Sobrou' : 'Faltou', Math.abs(d), esc(rotulo), '<ul class="pt-l">' + fila('Entrou', '', BRL(entrou)) + fila('Saiu', '', BRL(saiu)) + '</ul>') };
}
export const receiptOf = (key: string): Recibo | undefined => { return state.chat.map((m) => m.r).find((r): r is Recibo => r?.type === 'receipt' && r.key === key); };
export async function readReceipt(file: File): Promise<void> {
  const r: Recibo = { type: 'receipt', key: 'r' + Date.now().toString(36), stage: 'reading' };
  askPenny(null, T('Foto do cupom'), r);
  try {
    const d = await cupom.read(file, TODAY);
    if (d) { d.category = guessCat(d.desc); d.desc = servicos.nameFor(d.desc) || T('Compra'); }
    r.data = d; r.stage = d ? 'ask' : 'fail';
  } catch (e) { r.stage = 'fail'; }
  if (state.tab === 'penny') { render(); const sc = $('#scroll'); requestAnimationFrame(() => sc.scrollTo({ top: sc.scrollHeight, behavior: 'smooth' })); }
}
const noDia = (ago: number): string => { const [y, m, d] = TODAY.split('-').map(Number); return ymdOf(new Date(y, m - 1, d - ago)); };
const centavos = (n: number): number => Math.round(n * 100) / 100;
const devendo = (d: Omit<Divida, 'id'>): void => { STORE.owed = [...(STORE.owed || []), { id: novoId(), ...d }]; };
let volta: { r: Resposta; antes: string; depois: string } | null = null;
const podeDesfazer = (r: Resposta): boolean => !!volta && volta.r === r && volta.depois === JSON.stringify(STORE);
/** Volta o que a última frase mudou. Só vale enquanto nada mais mudou depois. */
export function desfazerFala(): void {
  if (!volta || !podeDesfazer(volta.r)) return;
  const { r, antes } = volta, m = state.chat.find((x) => x.r === r);
  volta = null;
  if (m) m.r = { type: 'feito', say: 'Desfeito.' };
  setStore(JSON.parse(antes) as Guardado); saveStore();
}
const quemDeve = (nomes: string[], v: number): string => (nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] + ' te devem ' + BRL(v) + ' cada.' : nomes[0] + ' te deve ' + BRL(v) + '.');
/** Desconta um pagamento das dívidas: primeiro a de valor igual, depois as mais antigas. */
function abater(l: Divida[], valor: number): void {
  const exata = l.find((d) => Math.abs(d.amount - valor) < 0.01), fila = exata ? [exata] : l, resto = new Map<string, number>();
  let v = valor;
  fila.forEach((d) => { const usa = Math.min(v, d.amount); v = centavos(v - usa); resto.set(d.id, centavos(d.amount - usa)); });
  STORE.owed = (STORE.owed || []).map((d) => { const r = resto.get(d.id); return r == null || r === d.amount ? d : r > 0.004 ? { ...d, amount: r } : { ...d, paid: true }; });
}
const recebiSem = (id: string): void => { STORE.owed = (STORE.owed || []).map((d) => (d.id === id ? { ...d, paid: true } : d)); };
export function recebi(id: string): void { recebiSem(id); saveStore(); }
function anotar(r: Extract<Pedido, { type: 'add' }>): string {
  const parte = r.split && r.split > 1 ? centavos(r.amount / r.split) : 0;
  const id = addExpense({ date: noDia(r.ago), desc: r.desc, amount: parte || r.amount, method: r.method || 'Cartão', category: guessCat(r.desc), ...(parte && { total: r.amount }) }).id;
  if (parte) (r.com || []).forEach((who) => devendo({ who, amount: parte, desc: r.desc, date: noDia(r.ago), tx: id }));
  const minha = abertas().find((d) => d.eu && !d.paid && conversa.citado(d.who, r.desc) && Math.abs(d.amount - r.amount) < 0.01);
  if (minha) recebiSem(minha.id);
  return id;
}
const achar = (termo: string, so?: (t: Tx) => boolean): Tx | undefined => {
  const q = conversa.strip(termo);
  const l = TX.filter((t) => t.kind !== 'internal' && t.date <= TODAY && (!so || so(t)) && conversa.strip([t.desc, t.orig, servicos.nameFor(t.desc), t.note].join(' ')).includes(q));
  return l.filter((t) => t.manual && t.date === l[0]!.date).pop() || l[0];
};
const ultimo = (termo: string): boolean => !termo || /^(?:(?:o|a|the)\s+)?(?:ultim[oa]|last|isso|isto|este|esse|esta|essa|it|that|this)$/.test(conversa.strip(termo));
const ultimoLancado = (): Tx | undefined => { const m = (STORE.manual || []).slice(-1)[0]; return m && TX.find((t) => t.id === m.id); };
function fazer(r: Exclude<Pedido, { type: 'sum' | 'sim' | 'fit' | 'add' }>): Resposta {
  const nada = (termo: string): Resposta => ({ type: 'feito', say: 'Não achei “' + termo + '” nos seus gastos.' });
  if (r.type === 'income') return { type: 'add', id: (() => { const e = addExpense({ kind: 'income', date: noDia(r.ago), desc: r.desc, amount: r.amount, method: r.method || 'Pix' }); saveStore(); return e.id; })() };
  if (r.type === 'parc') { const e = addExpense({ date: noDia(r.ago), desc: r.desc, amount: r.amount, method: 'Cartão', category: guessCat(r.desc), parc: r.n }); saveStore(); return { type: 'add', id: e.id }; }
  if (r.type === 'save') {
    const metas = STORE.goals || [], g = r.term ? metas.find((x) => conversa.citado(r.term, x.name) || conversa.citado(x.name, r.term)) : metas.length === 1 ? metas[0] : undefined;
    if (!g) return { type: 'feito', say: metas.length ? 'Para qual meta? Você tem: ' + metas.map((x) => x.name).join(', ') + '.' : 'Você ainda não criou metas.' };
    g.saved = centavos((g.saved || 0) + r.amount); saveStore();
    return { type: 'feito', say: g.saved >= g.target ? 'Meta ' + g.name + ' atingida: ' + BRL(g.saved) + '.' : 'Somei em ' + g.name + ': agora são ' + BRL(g.saved) + ' de ' + BRL(g.target) + '.' };
  }
  if (r.type === 'limit') {
    const c = catsList().find((x) => conversa.mesmoAssunto(r.term, x.name) || conversa.mesmoAssunto(r.term, T(x.name)));
    if (c) STORE.limits = { ...STORE.limits, [c.id]: r.amount }; else if (!r.term) STORE.budget = r.amount; else return { type: 'feito', say: 'Não conheço a categoria “' + r.term + '”. Você pode criá-la em Minhas categorias.' };
    saveStore();
    return { type: 'feito', say: c ? 'O limite de ' + T(c.name) + ' agora é ' + BRL(r.amount) + ' por mês. Aviso quando chegar perto.' : 'O combinado do mês agora é ' + BRL(r.amount) + '.' };
  }
  if (r.type === 'owe') {
    r.who.forEach((who) => devendo({ who, amount: r.amount, desc: r.desc, date: TODAY, ...(r.eu && { eu: true }) })); saveStore();
    return { type: 'feito', say: r.eu ? 'Anotei: você deve ' + BRL(r.amount) + ' para ' + r.who[0] + '.' : 'Anotei: ' + quemDeve(r.who, r.amount) };
  }
  if (r.type === 'valor') {
    const t = ultimo(r.term) ? ultimoLancado() : achar(r.term, (x) => !!x.manual) || achar(r.term);
    if (!t) return r.term ? nada(r.term) : { type: 'feito', say: 'Você ainda não lançou nada.' };
    if (!t.manual) return { type: 'feito', say: servicos.nameFor(t.desc) + ' veio do banco, e o valor de lá não muda. Para contar só uma parte, abra a compra e toque em Editar.', tx: t.id };
    const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id))!, antes = m.total || m.amount, parte = m.total ? m.amount / m.total : 1;
    STORE.manual = STORE.manual.map((x) => (x.id !== m.id ? x : { ...x, amount: centavos(r.amount * parte), ...(x.total && { total: r.amount }) }));
    if (m.total && STORE.owed) { const l = STORE.owed.filter((d) => d.tx === m.id && !d.paid); STORE.owed = STORE.owed.map((d) => (l.includes(d) ? { ...d, amount: centavos(d.amount * (r.amount / antes)) } : d)); }
    saveStore();
    return { type: 'feito', say: servicos.nameFor(t.desc) + ' agora é ' + BRL(r.amount) + ', e não ' + BRL(antes) + '.', tx: t.id };
  }
  if (r.type === 'paid') {
    const l = abertas().filter((d) => !d.paid && !d.eu && conversa.citado(r.who, d.who)), total = centavos(sum(l));
    if (!l.length) return { type: 'feito', say: 'Não achei dívida de ' + r.who + '.' };
    const pago = Math.min(total, r.metade ? centavos(total / 2) : r.amount || total);
    abater(l, pago); saveStore();
    return { type: 'feito', say: l[0]!.who + ' pagou ' + BRL(pago) + '. ' + (total - pago > 0.004 ? 'Ainda faltam ' + BRL(centavos(total - pago)) + '.' : 'Marquei aqui.') };
  }
  const t = ultimo(r.term) ? (r.type === 'del' ? ultimoLancado() : ultimoLancado() || TX.find((x) => x.kind === 'expense')) : achar(r.term, (x) => (r.type === 'del' ? !!x.manual : x.kind === 'expense'));
  if (r.type === 'del') {
    if (!t) { const b = ultimo(r.term) ? undefined : achar(r.term); return b ? { type: 'feito', say: servicos.nameFor(b.desc) + ' veio do banco. Abra para remover das contas.', tx: b.id } : ultimo(r.term) ? { type: 'feito', say: 'Você ainda não lançou nada.' } : nada(r.term); }
    const nome = t.desc, v = BRL(t.amount);
    removeLancado(t);
    return { type: 'feito', say: 'Apaguei ' + nome + ', de ' + v + '.' };
  }
  if (!t) return nada(r.term);
  if (r.type === 'split') {
    const inteiro = t.total || t.amount, parte = centavos(inteiro / r.n);
    if (t.manual) { const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id))!; m.total = inteiro; m.amount = parte; } else STORE.shares = { ...STORE.shares, [t.id]: parte };
    (r.com || []).forEach((who) => devendo({ who, amount: parte, desc: servicos.nameFor(t.desc), date: t.date, tx: t.id }));
    saveStore();
    return { type: 'feito', say: servicos.nameFor(t.desc) + ' ficou em ' + BRL(parte) + ', a sua parte de ' + BRL(inteiro) + '.' + (r.com ? ' ' + quemDeve(r.com, parte) : ''), tx: t.id };
  }
  const c = catsList().find((x) => conversa.mesmoAssunto(r.cat, x.name) || conversa.mesmoAssunto(r.cat, T(x.name)));
  if (!c) return { type: 'feito', say: 'Não conheço a categoria “' + r.cat + '”. Você pode criá-la em Minhas categorias.' };
  mudarCategoria(t, c.id, true); saveStore();
  return { type: 'feito', say: servicos.nameFor(t.desc) + ' agora é ' + T(c.name) + (t.manual ? '.' : ', e as compras parecidas também.'), tx: t.id };
}
function removeLancado(t: Tx): void { const id = idDoLancamento(t.id); if (STORE.owed) STORE.owed = STORE.owed.filter((d) => d.tx !== id); STORE.manual = STORE.manual.filter((x) => x.id !== idDoLancamento(t.id)); saveStore(); }
export function mudarCategoria(t: Tx, cat: string, parecidas: boolean): void {
  if (t.manual) { const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id)); if (m) m.category = cat; return; }
  const soEsta = { ...STORE.onlyCat };
  if (parecidas) { delete soEsta[t.id]; STORE.rules = { ...STORE.rules, [t.key]: cat }; } else soEsta[t.id] = cat;
  STORE.onlyCat = soEsta;
}
const conhecido = (termo: string): boolean => separar(termo).every((a) => !!a.cat || a.meio || (termo.length > 2 && TX.some((t) => t.kind === 'expense' && a.serve(t))));
export function tellPenny(text: string): void {
  const ultima = state.chat[state.chat.length - 1], fala = ultima?.id, esperando = fala === 'reg' || fala === 'valor', antes = ultima?.r;
  const segue = continuar(text, antes?.type === 'sum' || antes?.type === 'sim' || antes?.type === 'fit' ? antes : null);
  if (segue) return askPenny(null, text, segue);
  const incompleta = fala === 'valor' ? state.chat[state.chat.length - 2]?.t : '';
  const r = (incompleta && /^\D{0,4}[\d.,]+\s*(?:reais|real)?\s*$/i.test(text) ? parseMessage(incompleta + ' ' + text) : null) || parseMessage(text) || (esperando ? parseMessage('gastei ' + text) : null);
  if (!r) {
    const id = matchQuestion(text), solto = id === 'help' ? assuntoSolto(text) : null;
    if (solto && !esperando && conhecido(solto.term)) return askPenny(null, text, solto);
    return askPenny(esperando && id === 'help' ? 'valor' : id, text);
  }
  if (r.type === 'sum' || r.type === 'sim' || r.type === 'fit') return askPenny(null, text, r);
  if (r.type !== 'add') {
    const era = JSON.stringify(STORE), feito = fazer(r), agora = JSON.stringify(STORE);
    if (feito.type === 'feito' && era !== agora) volta = { r: feito, antes: era, depois: agora };
    return askPenny(null, text, feito);
  }
  const varios = parseVarios(text);
  if (varios) {
    const ids = varios.map(anotar);
    saveStore();
    return askPenny(null, text, { type: 'adds', ids, guess: varios.every((v) => !v.method) });
  }
  const id = anotar(r);
  saveStore();
  return askPenny(null, text, { type: 'add', id, guess: !r.method });
}
let vistas = 0;
const prontas = new WeakMap<Mensagem, { selo: string; html: string }>();
/** Cada resposta só é refeita quando os dados, ou ela mesma, mudam. */
function resposta(m: Mensagem): string {
  const fixa = m.r?.type !== 'feito' && m.r?.type !== 'receipt', selo = versao + '|' + oculto + '|' + (m.id || '') + JSON.stringify(m.r || '');
  const ja = prontas.get(m);
  if (fixa && ja?.selo === selo) return ja.html;
  const c = m.r ? pennyReply(m.r) : pennyCard(m.id || 'help'), html = '<div class="bp">' + esc(semValor(c.say)) + '</div>' + (c.card && '<div class="bc">' + c.card + '</div>');
  prontas.set(m, { selo, html });
  return html;
}
/** Só o que acabou de chegar entra com animação; o resto da conversa fica parado. */
export function viewPenny(): string {
  const nova = state.chat.length > vistas ? vistas : Infinity;
  vistas = state.chat.length;
  const msgs = state.chat.map((m, i) => {
    const ja = i < nova ? ' ja' : '';
    if (m.w === 'u') return '<div class="bu' + ja + '">' + esc(semValor(m.t || '')) + '</div>';
    return ja ? resposta(m).replace('<div class="bp">', '<div class="bp ja">').replace('<div class="bc">', '<div class="bc ja">') : resposta(m);
  }).join('');
  return '<div class="pn"><div class="pn-top">' + mascot(54, state.chat.length ? 'happy' : 'idle') + '<b>Penny</b>' + (msgs ? '<button type="button" class="pn-nova" data-act="nova-conversa">Nova conversa</button>' : '') + '</div>' +
    (msgs ? '<div class="pn-msgs">' + msgs + '</div>' : '<div class="pn-empty"><h2>Pergunte qualquer coisa<br><span>sobre o seu dinheiro.</span></h2><p class="pn-hint">Ou conte um gasto: “gastei 30 na padaria”, “cabe um tênis de 200?”</p></div>') + '</div>';
}
export function askPenny(id: string | null, text: string, r?: Resposta): void {
  state.chat.push({ w: 'u', t: text });
  state.chat.push({ w: 'p', id, r });
  render(); guardarParaAbrir();
  requestAnimationFrame(() => {
    const sc = $('#scroll'), q = Array.from(document.querySelectorAll('.pn-msgs .bu')).pop();
    const top = q && r?.type !== 'receipt' ? sc.scrollTop + q.getBoundingClientRect().top - sc.getBoundingClientRect().top - 72 : sc.scrollHeight;
    sc.scrollTo({ top, behavior: 'smooth' });
  });
}
