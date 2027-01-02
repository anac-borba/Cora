import { assinaturas, dividas, ondeCortar, porDiaDaSemana, porQue, salario, semana } from '../analises';
import { calIcon } from '../blocos';
import { addM, sum } from '../calc';
import { catColor, catLabel, daysInfo, expenseIn, fixed, NOCAT, STORE, TX } from '../estado';
import { locale } from '../idioma';
import { distancia } from '../planos';
import { nameFor } from '../servicos';
import { BRL, CUR, dShort, esc, mName, money, TODAY } from '../util';

export interface Fala { say: string; card: string }
export const tarja = (k: string, v: number, sub: string, mais: string): string => '<div class="pc"><div class="pc-k"><i style="background:#12A8FF"></i>' + k + '</div><div class="pc-v">' + money(v) + '</div>' + (sub ? '<div class="pc-s">' + sub + '</div>' : '') + mais + '</div>';
export const abrir = (attr: string, nome: string): string => '<button type="button" class="pill-b wide" ' + attr + '>' + nome + '</button>';
export const fila = (nome: string, info: string, valor: string, classe = ''): string => '<li class="pt-r"><span>' + nome + '</span><small' + (classe ? ' class="' + classe + '"' : '') + '>' + info + '</small><b>' + valor + '</b></li>';
export const comLogo = (x: { desc: string; orig?: string; key?: string; category?: string | null }): string => calIcon(x, 26) + '<em translate="no">' + esc(nameFor(x.desc)) + '</em>';
export const daCategoria = (id: string | null): string => '<i class="pt-c" style="background:' + catColor(id || NOCAT) + '"></i>' + esc(catLabel(id || NOCAT));
export const maiuscula = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
export const malComecou = (ym: string): string => maiuscula(mName(CUR)) + ' mal começou, então olhei ' + mName(ym) + '. ';
const lista = (l: string[]): string => (l.length ? '<ul class="pt-l">' + l.join('') + '</ul>' : '');
const diaSemana = (i: number, weekday: 'long' | 'short' = 'long'): string => new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday }).replace('.', '');
export const colunas = (v: number[], nomes: string[], forte: number): string => { const mx = Math.max(...v, 1); return '<div class="cols" aria-hidden="true">' + v.map((x, i) => '<div' + (i === forte ? ' class="on"' : '') + '><i style="--v:' + Math.max(3, Math.round((x / mx) * 100)) + '"></i><span translate="no">' + esc(nomes[i]!) + '</span></div>').join('') + '</div>'; };
export const abertas = (): ReturnType<typeof dividas> => dividas(STORE.owed || [], TX);

/** As respostas que comparam, somam ou procuram um padrão. Devolve null quando o assunto não é daqui. */
export function analisar(id: string): Fala | null {
  if (id === 'oi') { const di = daysInfo(); return { say: 'Oi, Ana! ' + (di.B > 0 && di.left > 0 ? 'Você ainda pode gastar ' + BRL(di.left) + ' neste mês.' : 'O que você quer saber?'), card: '' }; }
  if (id === 'valeu') return { say: 'De nada! Estou por aqui.', card: '' };
  if (id === 'salary') {
    const x = salario(TX, TODAY);
    if (!x) return { say: 'Ainda não achei uma entrada que se repete todo mês.', card: '' };
    return { say: x.recebido ? 'Já caiu neste mês, em ' + dShort(x.recebido) + '.' : 'Costuma cair perto do dia ' + x.dia + '.', card: tarja('<span translate="no">' + esc(nameFor(x.desc)) + '</span>', x.valor, 'na última vez', '') };
  }
  if (id === 'lembra') return { say: 'Eu aviso um dia antes de cada conta fixa. Para incluir uma, abra a compra e ligue “Gasto fixo”.', card: abrir('data-tab="fixos"', 'Ver fixos') };
  if (id === 'menu') return { say: 'Respondo sobre seus gastos, contas e planos, e anoto o que você contar.', card: abrir('data-act="penny-menu"', 'Ver tudo') };
  if (id === 'owe') {
    const todas = abertas(), l = todas.filter((d) => !d.eu), devo = todas.filter((d) => d.eu && !d.paid), falta = l.filter((d) => !d.paid), chegou = l.filter((d) => d.pix && distancia(d.pix, TODAY) <= 30);
    const pagas = chegou.map((d) => fila('<em translate="no" class="dv-n">' + esc(d.who) + '</em>', 'pagou em ' + dShort(d.pix!), BRL(d.amount)));
    const pendente = (d: (typeof l)[number], nome: string): string => '<li class="pt-r dv"><span translate="no">' + esc(d.who) + '<small>' + esc([d.desc, dShort(d.date)].filter(Boolean).join(', ')) + '</small></span><b>' + BRL(d.amount) + '</b><button type="button" class="dv-b" data-act="recebi" data-id="' + esc(d.id) + '">' + nome + '</button></li>';
    const meu = devo.length ? tarja('Você deve', sum(devo), '', lista(devo.map((d) => pendente(d, 'Paguei')))) : '';
    if (!falta.length && meu) return { say: 'Ninguém te deve, mas você deve ' + BRL(sum(devo)) + '.', card: meu };
    if (!falta.length) return { say: chegou.length ? 'Todo mundo já pagou.' : 'Ninguém te deve. Para anotar, diga “a Bia me deve 45 do jantar”.', card: pagas.length ? tarja('Já pagaram', sum(chegou), 'nos últimos 30 dias', lista(pagas)) : '' };
    return { say: 'Quando o Pix chegar com o nome da pessoa, eu marco sozinha.', card: tarja('Te devem', sum(falta), '', lista(falta.map((d) => pendente(d, 'Recebi')).concat(pagas))) + meu };
  }
  if (id === 'why') {
    const m = porQue(TX, TODAY);
    if (!m) return { say: 'Ainda não tenho meses suficientes para comparar.', card: '' };
    const dif = m.total - m.normal, l = m.categorias.map((c) => ({ ...c, d: c.valor - c.normal })).sort((a, b) => b.d - a.d), topo = l[0]!;
    const mostra = l.filter((c) => c.d > 1).slice(0, 4).concat(l.filter((c) => c.d < -1).slice(-2));
    return { say: (m.parcial ? '' : malComecou(m.ym)) + (dif > 1 ? 'Saíram ' + BRL(dif) + ' a mais que o normal.' : dif < -1 ? 'Na verdade, saíram ' + BRL(-dif) + ' a menos que o normal.' : 'O total ficou igual ao normal.') + (topo.d > 1 ? ' O que mais subiu foi ' + catLabel(topo.id || NOCAT) + '.' : ''),
      card: tarja(maiuscula(mName(m.ym)), m.total, 'o normal ' + (m.parcial ? 'até o dia ' + Number(TODAY.slice(8)) + ' ' : '') + 'é ' + BRL(m.normal), lista(mostra.map((c) => fila(daCategoria(c.id), (c.d > 0 ? '+ ' : '− ') + BRL(Math.abs(c.d)), BRL(c.valor), c.d > 1 ? 'am' : '')))) };
  }
  if (id === 'economy') {
    const l = ondeCortar(TX, fixed(), TODAY), a = l[0], t = l.reduce((s, x) => s + x.poupa, 0);
    if (!a && (!expenseIn(mesPassado()).length || !expenseIn(addM(CUR, -2)).length)) return { say: 'Preciso de dois meses completos de compras para sugerir algo.', card: '' };
    if (!a) return { say: 'Nada fora do normal: você está gastando como sempre.', card: abrir('data-act="ask" data-id="subs"', 'Rever assinaturas') };
    return { say: a.tipo === 'categoria' ? 'Comece por ' + catLabel(a.id) + ', que passou do normal no mês passado.' : 'Comece por ' + nameFor(a.desc) + ': são ' + a.vezes + ' compras por mês.',
      card: tarja('Dá para poupar', t, 'por mês, e ' + BRL(t * 12) + ' em um ano', lista(l.map((x) => (x.tipo === 'categoria' ? fila(daCategoria(x.id), 'voltar ao normal', BRL(x.poupa)) : fila(comLogo({ desc: x.desc, key: x.id }), 'metade das vezes', BRL(x.poupa)))))) };
  }
  if (id === 'wday') {
    const w = porDiaDaSemana(TX, fixed(), TODAY);
    if (!w) return { say: 'Preciso de pelo menos três semanas de compras para responder.', card: '' };
    return { say: 'Sem as contas fixas, seu dia mais caro é ' + diaSemana(w.maior) + '.', card: tarja('<span translate="no">' + esc(maiuscula(diaSemana(w.maior))) + '</span>', w.medias[w.maior]!, 'em média, nos últimos 3 meses', colunas(w.medias, [0, 1, 2, 3, 4, 5, 6].map((i) => diaSemana(i, 'short')), w.maior)) };
  }
  if (id === 'semana') {
    const w = semana(TX, TODAY), d = w.total - w.antes, um = (new Date(w.de + 'T12:00:00').getDay() + 6) % 7;
    if (!w.total) return { say: 'Nenhum gasto nos últimos 7 dias.', card: '' };
    return { say: (w.antes ? 'Foram ' + BRL(Math.abs(d)) + (d > 0 ? ' a mais' : ' a menos') + ' que na semana anterior.' : 'Foi assim que a semana passou.') + (w.topo ? ' A maior parte foi para ' + catLabel(w.topo) + '.' : ''),
      card: tarja('De ' + dShort(w.de) + ' a ' + dShort(w.ate), w.total, '', colunas(w.dias, w.dias.map((_, i) => diaSemana((um + i) % 7, 'short')), w.dias.indexOf(Math.max(...w.dias)))) };
  }
  if (id === 'subs') {
    const l = assinaturas(TX, fixed(), CUR), tot = sum(l), subiu = l.filter((x) => x.antes != null && x.amount > x.antes)[0];
    if (!l.length) return { say: 'Não achei assinaturas.', card: '' };
    return { say: subiu ? nameFor(subiu.desc) + ' ficou mais caro: era ' + BRL(subiu.antes!) + '.' : 'Nenhuma mudou de preço neste mês.',
      card: tarja('Assinaturas', tot, 'por mês, e ' + BRL(tot * 12) + ' por ano', lista(l.map((x) => { const sobe = x.antes != null && x.amount > x.antes; return fila(comLogo(x), sobe ? 'subiu ' + Math.round(((x.amount - x.antes!) / x.antes!) * 100) + '%' : x.paga ? 'pago' : 'dia ' + x.dia, BRL(x.amount), sobe ? 'am' : ''); }))) };
  }
  return null;
}
export const mesPassado = (): string => addM(CUR, -1);
