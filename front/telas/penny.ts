import type { Mensagem, Recibo, Resposta } from '../tipos';
import * as cupom from '../cupom';
import * as servicos from '../servicos';
import { aindaVem } from '../analises';
import { mascot } from '../aparencia';
import { addM, mRate, sum } from '../calc';
import { assuntoSolto, continuar, matchQuestion, parseMessage, parseVarios } from '../conversa';
import { guardarParaAbrir, podeVoltar, saveStore, voltar } from '../dados';
import { byCat, catColor, catLabel, catOf, catsList, DATA, daysInfo, expenseIn, fixed, guessCat, holdings, invCfg, monthsBack, NOCAT, saldoEmConta, state, STORE, TX, versao } from '../estado';
import { t as T } from '../idioma';
import { anuais, distancia, faturas, fechamento, retrospectiva } from '../planos';
import { preverFimDoMes } from '../previsao';
import { render } from '../render';
import { $, BRL, CUR, dShort, esc, legivel, mName, money, mShort, oculto, semValor, TODAY, mTitulo } from '../util';
import { abrir, analisar, comLogo, daCategoria, type Fala, fila, maiuscula, malComecou, mesPassado, tarja } from './analise';
import { calItems, proximas } from './calendario';
import { anotar, fazer, quemDeve } from './comandos';
import { pct2 } from './invest';
import { chipDe } from './perguntas';
import { simulate } from './simular';
import { comparar, conhecido, contaFixa, somar, tetoDe } from './somas';

function usoDoLimite(c: string, v: number): string {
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
    return { say: 'Em ' + mName(ms[0]!.ym) + ', ' + BRL(ms[0]!.v) + ' já têm dono.', card: tarja('Já comprometido', ms[0]!.v, 'em ' + esc(mName(ms[0]!.ym)) + ', com parcelas, fixos e assinaturas', '<ul class="pt-l">' + ms.map((m) => fila(esc(mTitulo(m.ym)), m.livre >= 0 ? 'livre ' + BRL(m.livre) : 'passa ' + BRL(-m.livre), BRL(m.v), m.livre < 0 ? 'am' : '')).join('') + '</ul>') + abrir('data-tab="fixos"', 'Ver fixos') };
  }
  if (id === 'bill') {
    const l = faturas(DATA.accounts || [], TX, TODAY), f = l[0];
    if (!f) return { say: 'O banco não enviou os dados da fatura.', card: '' };
    const faltam = distancia(TODAY, f.vence), varios = l.length > 1;
    return { say: f.fechada ? 'A fatura fechou e vence ' + (faltam > 1 ? 'em ' + faltam + ' dias.' : faltam ? 'amanhã.' : 'hoje.') : 'A fatura ainda está aberta. Ela fecha dia ' + Number(f.fecha.slice(8)) + '.',
      card: l.map((x) => { const pc = x.limite && x.usado != null ? Math.round((x.usado / x.limite) * 100) : null; return tarja(varios ? '<span translate="no">' + esc(x.cartao) + '</span>' : x.fechada ? 'Fatura fechada' : 'Fatura aberta', x.valor, varios ? (x.fechada ? 'fatura fechada' : 'fatura aberta') : 'soma das suas compras, pode variar um pouco', '<ul class="pt-l">' + fila('Vencimento', '', dShort(x.vence)) + (pc != null ? fila('Limite usado', pc + '%', BRL(x.usado!)) + fila('Limite total', '', BRL(x.limite!)) : '') + '</ul>'); }).join('') };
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
      card: tarja(ano, a.total, BRL(a.media) + ' por mês, em média', '<ul class="pt-l">' + linha('Mês mais caro', BRL(a.maior.valor), esc(mTitulo(a.maior.ym))) + (a.loja ? linha('Onde você mais foi', a.loja.vezes + 'x', '<em translate="no">' + esc(servicos.nameFor(a.loja.desc)) + '</em>') : '') + a.categorias.slice(0, 5).map(([c, v]) => fila(daCategoria(c), Math.round((v / a.total) * 100) + '%', BRL(v))).join('') + '</ul>') };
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
    const linhas = cats.map(([c, v]) => '<li><button type="button" class="pt-r" data-act="gocat" data-cat="' + esc(c) + '"><span><i class="pt-c" style="background:' + catColor(c) + '"></i>' + esc(catLabel(c)) + '</span>' + usoDoLimite(c, v) + '<b>' + BRL(v) + '</b></button></li>').join('');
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
    return { say: di.left < 0 ? (di.left + di.due >= 0 ? 'Com as contas que ainda vencem, faltam ' + BRL(-di.left) + '.' : 'Você já passou do combinado em ' + BRL(-di.left) + '.') : di.due > 0 ? 'Já separei ' + BRL(di.due) + ' para as contas que ainda vencem.' : 'Assim você chega ao fim do mês no azul.', card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Por dia</div><div class="pc-v">' + money(di.perDay) + '</div><div class="pc-s" style="color:var(--or-t)">' + (di.daysLeft > 1 ? 'restam ' + di.daysLeft + ' dias' : 'resta 1 dia') + ' e ' + BRL(Math.max(0, di.left)) + '</div></div>' };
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
    const palpite = it.some((x) => !x.certo);
    return { say: (it.length > 1 ? 'São ' + it.length + ' contas nos próximos 7 dias.' : 'É 1 conta nos próximos 7 dias.') + (palpite ? ' Onde o banco não informa o vencimento, uso o dia em que você costuma pagar.' : ''), card: '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>Próximos 7 dias</div><div class="pc-v">' + money(tot) + '</div>' + '<ul class="pt-l">' + it.map((x) => fila(comLogo(x), (x.certo ? 'dia ' : 'perto do dia ') + x.d, BRL(x.amount))).join('') + '</ul>' + '</div>' + (palpite ? abrir('data-tab="fixos"', 'Corrigir vencimentos') : '') };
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
let volta: Resposta | null = null;
/** Volta o que a última frase mudou. Só vale enquanto nada mais mudou depois. */
export function desfazerFala(): void {
  const m = state.chat.find((x) => x.r === volta);
  volta = null;
  if (voltar() && m) { m.r = { type: 'feito', say: 'Desfeito.' }; render(); }
}
function botoes(r: Extract<Resposta, { type: 'feito' }>): string {
  const b = (volta === r && podeVoltar() ? '<button type="button" class="btn" data-act="desfazer-fala">Desfazer</button>' : '') + (r.tx && TX.some((t) => t.id === r.tx) ? '<button type="button" class="btn" data-act="tx" data-id="' + esc(r.tx) + '">Ver detalhes</button>' : '') + (r.ver ? '<button type="button" class="btn" data-tab="' + r.ver + '">' + (r.ver === 'invest' ? 'Ver metas' : 'Ver fixos') + '</button>' : '');
  return b && '<div class="pn-acts">' + b + '</div>';
}
function pennyReply(r: Resposta): Fala {
  if (r.type === 'teto') return r.term ? tetoDe(r) : pennyCard('day');
  if (r.type === 'conta') return contaFixa(r);
  if (r.type === 'compara') return comparar(r);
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
  return somar(r);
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
  if (r.type === 'sum' || r.type === 'sim' || r.type === 'fit' || r.type === 'teto' || r.type === 'conta' || r.type === 'compara') return askPenny(null, text, r);
  if (r.type !== 'add') {
    const era = JSON.stringify(STORE), feito = fazer(r);
    if (r.type !== 'desfaz' && feito.type === 'feito' && era !== JSON.stringify(STORE)) volta = feito;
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
