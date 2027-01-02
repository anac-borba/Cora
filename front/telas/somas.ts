import type { Periodo, Resposta, Tx } from '../tipos';
import * as conversa from '../conversa';
import * as servicos from '../servicos';
import { addM, diffM, sum } from '../calc';
import { byCat, catColor, catsList, daysInfo, expenseIn, fixed, incomeIn, NOCAT, STORE, TX } from '../estado';
import { t as T } from '../idioma';
import { BRL, CUR, dShort, esc, mName, money, mShort, TODAY, ymdOf, mTitulo } from '../util';
import { abrir, colunas, comLogo, daCategoria, type Fala, fila, maiuscula, tarja } from './analise';
import { calItems } from './calendario';

function janela(p: Periodo | undefined): { lista: string[]; quando: string; rotulo: string; de?: string; ate?: string } {
  const tras = (n: number): string[] => Array.from({ length: n }, (_, i) => addM(CUR, -i));
  if (p?.meses && p.meses > 1) return { lista: tras(p.meses), quando: 'nos últimos ' + p.meses + ' meses', rotulo: 'últimos ' + p.meses + ' meses' };
  if (p?.tudo) {
    const antiga = TX.reduce((a, t) => (t.kind === 'expense' && t.date.slice(0, 7) < a ? t.date.slice(0, 7) : a), CUR);
    return { lista: tras(diffM(antiga, CUR) + 1), quando: 'desde ' + mName(antiga), rotulo: 'desde ' + mName(antiga) };
  }
  if (p?.anoPassado) { const a = String(Number(CUR.slice(0, 4)) - 1); return { lista: Array.from({ length: 12 }, (_, i) => a + '-' + String(12 - i).padStart(2, '0')), quando: 'em ' + a, rotulo: 'em ' + a }; }
  if (p?.ano) { const l = tras(Number(CUR.slice(5))); return { lista: l, quando: 'em ' + CUR.slice(0, 4), rotulo: 'em ' + CUR.slice(0, 4) }; }
  if (p?.dias) {
    const m = p.mes ? addM(CUR, -((Number(CUR.slice(5)) - p.mes + 12) % 12)) : CUR, dd = (n: number): string => m + '-' + String(n).padStart(2, '0'), de = dd(p.dias[0]), ate = dd(Math.min(p.dias[1], new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate())), quando = 'de ' + dShort(de) + ' a ' + dShort(ate);
    return { lista: [m], quando, rotulo: quando, de, ate };
  }
  if (p?.naSemana) {
    const [y, mm, d] = TODAY.split('-').map(Number), seg = (new Date(y, mm - 1, d).getDay() + 6) % 7, no = (n: number): string => ymdOf(new Date(y, mm - 1, d - seg + n)), de = no(p.naSemana[0]), ate = no(p.naSemana[1]), quando = 'de ' + dShort(de) + ' a ' + dShort(ate);
    return { lista: Array.from(new Set([ate.slice(0, 7), de.slice(0, 7)])), quando, rotulo: quando, de, ate };
  }
  if (p?.dia !== undefined || p?.semana !== undefined) {
    const [y, mm, d] = TODAY.split('-').map(Number), menos = (n: number): string => ymdOf(new Date(y, mm - 1, d - n)), seg = (new Date(y, mm - 1, d).getDay() + 6) % 7;
    const de = p.dia !== undefined ? menos(p.dia) : menos(seg + 7 * p.semana!), ate = p.dia !== undefined ? de : p.semana ? menos(seg + 1) : TODAY;
    const quando = p.dia !== undefined ? ['hoje', 'ontem', 'anteontem'][p.dia]! : p.semana ? 'na semana passada' : 'nesta semana';
    return { lista: Array.from(new Set([ate.slice(0, 7), de.slice(0, 7)])), quando, rotulo: quando, de, ate };
  }
  const m = p?.mes ? addM(CUR, -((Number(CUR.slice(5)) - p.mes + 12) % 12)) : addM(CUR, -(p?.atras || 0));
  return { lista: [m], quando: 'em ' + mName(m), rotulo: mTitulo(m) };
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
export function separar(termo: string): Assunto[] {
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
export const conhecido = (termo: string): boolean => separar(termo).every((a) => !!a.cat || a.meio || (termo.length > 2 && TX.some((t) => t.kind === 'expense' && a.serve(t))));
type Soma = Extract<Resposta, { type: 'sum' }>;
/** A resposta de "quanto gastei com isso nesse período", com a tabela das compras. */
export function somar(r: Soma): Fala {
  const card = (k: string, v: number, sub: string, more = '', cat: string | null = null): string => '<div class="pc"><div class="pc-k"><i style="background:' + (cat ? catColor(cat) : '#12A8FF') + '"></i><span translate="no">' + esc(k) + '</span></div><div class="pc-v">' + money(v) + '</div><div class="pc-s">' + sub + '</div>' + more + '</div>';
  if (r.tipo) return resumoDe(r);
  const assuntos = separar(r.term), { lista, quando, rotulo, de, ate } = janela(r.per), todos = lista.flatMap((m) => expenseIn(m)).filter((t) => (!de || (t.date >= de && t.date <= ate!)) && (!r.acima || t.amount > r.acima) && (!r.abaixo || t.amount < r.abaixo));
  if (r.acima || r.abaixo) todos.sort((x, y) => y.amount - x.amount);
  const partes = assuntos.map((a) => ({ ...a, l: todos.filter(a.serve) })), todas = todos.filter((t) => partes.some((p) => p.l.includes(t))), n = todas.length, q = !!r.term, c = partes.length === 1 ? partes[0]!.cat : null, name = r.acima ? T('Acima de ' + BRL(r.acima)) : r.abaixo ? T('Abaixo de ' + BRL(r.abaixo)) : partes.map((p) => p.nome).join(' e ');
  if (!n && q && (!r.per || r.per.ano)) {
    const outro = somar({ ...r, per: r.per ? { anoPassado: true } : { atras: 1 } });
    if (outro.card) return { say: 'Nada ' + quando + ' ainda. ' + outro.say, card: outro.card };
  }
  if (!n) return { say: !q ? 'Nenhum gasto ' + quando + '.' : c || partes[0]!.meio ? 'Nenhum gasto com ' + name + ' ' + quando + '.' : 'Não achei gastos com “' + r.term + '” ' + quando + '.', card: '' };
  const compras = (x: number): string => x + (x > 1 ? ' compras' : ' compra');
  const linha = (t: Tx): string => '<li><button type="button" class="pt-r" data-act="tx" data-id="' + esc(t.id) + '"><span>' + comLogo(t) + '</span><small>' + esc(dShort(t.date)) + '</small><b>' + BRL(t.amount) + '</b></button></li>';
  const ul = (l: Tx[]): string => '<ul class="pt-l">' + l.map(linha).join('') + '</ul>';
  const dobra = (nome: string, info: string, l: Tx[]): string => '<details class="pt-d"><summary class="pt-r"><span>' + nome + '</span><small>' + info + '</small><b>' + BRL(sum(l)) + '</b></summary>' + ul(l) + '</details>';
  const corte = n > 8 ? 7 : 8, meses = lista.map((m) => ({ m, l: todas.filter((t) => t.date.slice(0, 7) === m) })).filter((x) => x.l.length);
  const tabela = partes.length > 1 ? partes.filter((p) => p.l.length).map((p) => dobra('<em class="dv-n" translate="no">' + esc(p.nome) + '</em>', compras(p.l.length), p.l)).join('')
    : lista.length > 1 && !de ? meses.map(({ m, l }) => dobra(esc(maiuscula(mName(m))), compras(l.length), l)).join('')
    : ul(todas.slice(0, corte)) + (n > corte ? dobra('mais ' + compras(n - corte), '', todas.slice(corte)) : '');
  return { say: (n > 1 ? 'Foram ' : 'Foi ') + compras(n) + ' ' + quando + '.', card: card(name, sum(todas), esc(rotulo), tabela, c) };
}
type Teto = Extract<Resposta, { type: 'teto' }>;
/** Quanto ainda cabe em uma categoria: pelo limite ou, sem ele, pelo que é normal. */
export function tetoDe(r: Teto): Fala {
  const a = separar(r.term)[0]!, g = sum(expenseIn(CUR).filter(a.serve)), lim = a.cat ? (STORE.limits || {})[a.cat] || 0 : 0;
  const antes = [1, 2, 3].map((i) => expenseIn(addM(CUR, -i))).filter((l) => l.length), normal = antes.reduce((v, l) => v + sum(l.filter(a.serve)), 0) / Math.max(1, antes.length), base = lim || normal;
  if (!a.cat && !g && !normal) return { say: 'Não achei gastos com “' + r.term + '”.', card: '' };
  const resta = base - g;
  return { say: (lim ? '' : 'Você não definiu um limite, então comparei com o seu normal. ') + (resta >= 0 ? 'Ainda cabem ' + BRL(resta) + ' neste mês.' : 'Já passou ' + BRL(-resta) + '.') + (a.cat && daysInfo().left < resta ? ' Mas o mês inteiro só tem ' + BRL(Math.max(0, daysInfo().left)) + ' livres.' : ''),
    card: tarja('<span translate="no">' + esc(a.nome) + '</span>', g, 'gastos neste mês', '<ul class="pt-l">' + fila(lim ? 'Limite' : 'Normal por mês', '', BRL(base)) + fila(resta >= 0 ? 'Resta' : 'Passou', '', BRL(Math.abs(resta))) + '</ul>') };
}
/** Uma conta fixa pelo nome: quando vence, quando acaba ou o que muda sem ela. */
export function contaFixa(r: Extract<Resposta, { type: 'conta' }>): Fala {
  const serve = (x: { desc: string }): boolean => conversa.citado(r.term, servicos.nameFor(x.desc)) || conversa.citado(r.term, x.desc), x = calItems(fixed(), 0).find(serve);
  if (!x) return { say: 'Não achei “' + r.term + '” nas contas fixas.', card: abrir('data-tab="fixos"', 'Ver fixos') };
  const nome = '<span translate="no">' + esc(servicos.nameFor(x.desc)) + '</span>', hoje = Number(TODAY.slice(8)), d = x.d - hoje;
  if (r.foco === 'cancela') return { say: 'Eu só leio o banco. O cancelamento é no site ou no app do serviço.', card: tarja(nome, x.amount * 12, 'por ano, ' + BRL(x.amount) + ' por mês', '') };
  if (r.foco === 'acaba' && x.type === 'inst') {
    const faltam = x.total! - x.n!, fim = addM(CUR, x.endOffset!);
    return { say: faltam ? 'Acaba em ' + mName(fim) + ' de ' + fim.slice(0, 4) + '.' : 'Esta foi a última parcela.', card: tarja(nome, x.amount * faltam, 'ainda por pagar', '<ul class="pt-l">' + fila('Parcelas que faltam', '', String(faltam)) + fila('Por mês', '', BRL(x.amount)) + '</ul>') };
  }
  return { say: (r.foco === 'acaba' ? 'Não tem data para acabar. ' : '') + (x.paid ? 'Já foi paga neste mês, e volta no dia ' + x.d + '.' : d < 0 ? 'Era para o dia ' + x.d + ', e a cobrança ainda não chegou.' : !x.certo ? 'Você costuma pagar perto do dia ' + x.d + '. Se vencer em outro, me diga, como em “' + servicos.nameFor(x.desc) + ' vence dia 15”.' : d ? 'Vence dia ' + x.d + '.' : 'Vence hoje.'), card: tarja(nome, x.amount, 'por mês', '') };
}
/** Um mês contra o outro, com as categorias que mais mudaram. */
export function comparar(r: Extract<Resposta, { type: 'compara' }>): Fala {
  const mes = (m: number | null): string => (m ? addM(CUR, -((Number(CUR.slice(5)) - m + 12) % 12)) : CUR), a = mes(r.a), b = mes(r.b), la = expenseIn(a), lb = expenseIn(b);
  const vazio = !la.length ? a : !lb.length ? b : '';
  if (vazio || a === b) return { say: a === b ? 'Diga dois meses diferentes.' : 'Não tenho compras de ' + mName(vazio) + '.', card: '' };
  const ca = new Map(byCat(la)), cb = new Map(byCat(lb)), d = sum(la) - sum(lb), l = [...new Set([...ca.keys(), ...cb.keys()])].map((id) => ({ id, a: ca.get(id) || 0, d: (ca.get(id) || 0) - (cb.get(id) || 0) })).filter((x) => Math.abs(x.d) >= 1).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 6);
  return { say: maiuscula(mName(a)) + ' custou ' + BRL(Math.abs(d)) + (d >= 0 ? ' a mais' : ' a menos') + ' que ' + mName(b) + '.' + (a === CUR || b === CUR ? ' Este mês ainda não acabou.' : ''),
    card: tarja(maiuscula(mName(a)), sum(la), 'em ' + esc(mName(b)) + ', ' + BRL(sum(lb)), '<ul class="pt-l">' + l.map((x) => fila(daCategoria(x.id === NOCAT ? '' : x.id), (x.d > 0 ? '+ ' : '− ') + BRL(Math.abs(x.d)), BRL(x.a), x.d > 0 ? 'am' : '')).join('') + '</ul>') };
}
