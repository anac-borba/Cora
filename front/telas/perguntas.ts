import { addM } from '../calc';
import { DATA, expenseIn, state, TX } from '../estado';
import { fatura } from '../planos';
import { CUR, esc, mName, TODAY } from '../util';
import { proximas } from './calendario';

/** Tudo o que a Penny responde: o nome curto do menu e a pergunta inteira. */
const PERGUNTAS: Record<string, [string, string]> = {
  day: ['Por dia', 'Quanto posso gastar por dia?'], spend: ['Para onde foi', 'Para onde vai tudo?'], why: ['O que subiu', 'Por que gastei mais?'], semana: ['Minha semana', 'Como foi minha semana?'],
  economy: ['Economizar', 'Onde posso economizar?'], wday: ['Dia mais caro', 'Em que dia gasto mais?'], top: ['Maior gasto', 'Meu maior gasto'], month: ['Mês passado', 'Comparado ao mês passado'],
  week: ['Esta semana', 'O que vence esta semana?'], bill: ['Fatura', 'Minha fatura'], subs: ['Assinaturas', 'Minhas assinaturas'], inst: ['Parcelas', 'Minhas parcelas'], fixed: ['Fixos', 'Meus fixos'], annual: ['Anuais', 'Contas anuais'], next: ['Próximos meses', 'Quanto já está comprometido?'], salary: ['Salário', 'Quando cai meu salário?'], balance: ['Saldo', 'Quanto tenho na conta?'],
  reg: ['Registrar gasto', 'Registrar um gasto'], sim: ['Simular compra', 'Simular uma compra'], saved: ['Guardado', 'Quanto tenho guardado?'], save: ['E se eu guardar', 'E se eu guardar?'], owe: ['Quem me deve', 'Quem me deve?'], cats: ['Categorias', 'Minhas categorias']
};
const TEMAS: Array<[string, string[]]> = [
  ['Gastos', ['day', 'spend', 'why', 'semana', 'month', 'economy', 'wday', 'top']],
  ['Contas', ['week', 'bill', 'subs', 'inst', 'fixed', 'annual', 'next', 'salary', 'balance']],
  ['Planejar', ['reg', 'sim', 'saved', 'save', 'owe', 'cats']]
];
/** O que costuma vir depois de cada resposta. */
const SEGUE: Record<string, string[]> = {
  day: ['week', 'economy', 'spend'], spend: ['why', 'economy', 'cats'], why: ['economy', 'wday', 'top'], semana: ['why', 'wday', 'day'], economy: ['subs', 'save', 'why'], wday: ['economy', 'semana', 'top'], top: ['spend', 'why', 'economy'], month: ['why', 'economy', 'spend'],
  week: ['bill', 'day', 'fixed'], bill: ['week', 'inst', 'next'], subs: ['economy', 'annual', 'next'], inst: ['next', 'bill', 'sim'], fixed: ['subs', 'next', 'week'], annual: ['next', 'subs', 'save'], next: ['inst', 'fixed', 'sim'], balance: ['week', 'bill', 'day'],
  saved: ['save', 'economy', 'sim'], save: ['saved', 'economy', 'next'], salary: ['day', 'balance', 'save'], owe: ['balance', 'semana', 'day'], cats: ['why', 'economy', 'spend'], close: ['why', 'economy', 'year'], year: ['economy', 'top', 'wday'], uncat: ['cats', 'spend', 'day']
};
const anoDoResumo = (): string => (Number(CUR.slice(5)) <= 2 ? String(Number(CUR.slice(0, 4)) - 1) : CUR.slice(0, 4));
export const nomeDaPergunta = (id: string): string => PERGUNTAS[id]?.[1] || ({ close: 'Como foi ' + mName(addM(CUR, -1)) + '?', year: 'Meu ' + anoDoResumo(), uncat: 'Arrumar categorias' } as Record<string, string>)[id] || '';

interface Sugestao { id?: string; dizer?: string }
/** Três sugestões, e não a lista toda: a continuação da última resposta ou o que importa hoje. */
export function sugestoes(): Sugestao[] {
  const u = state.chat[state.chat.length - 1], r = u?.r;
  if (r?.type === 'sum') return [...(r.per?.atras === 1 ? [] : [{ dizer: 'E no mês passado?' }]), ...(r.per?.meses === 3 ? [] : [{ dizer: 'E nos últimos 3 meses?' }]), ...(r.per?.ano ? [] : [{ dizer: 'E este ano?' }])].slice(0, 3);
  if (r?.type === 'fit') return [{ dizer: 'E em 3x?' }, { dizer: 'E em 12x?' }, { id: 'economy' }];
  const ja = new Set(state.chat.slice(-8).map((m) => m.id)), f = fatura(DATA.accounts || [], TX, TODAY), mes = CUR.slice(5);
  const agora = [
    ...(TX.some((t) => t.kind === 'expense' && !t.category) ? ['uncat'] : []), ...(Number(TODAY.slice(8)) <= 7 && expenseIn(addM(CUR, -1)).length ? ['close'] : []),
    ...(mes === '01' || mes === '12' ? ['year'] : []), ...(f?.fechada ? ['bill'] : []), ...(proximas(7).length ? ['week'] : []), 'day', 'why', 'economy', 'subs', 'spend', 'next'
  ];
  return [...new Set([...((u?.id && SEGUE[u.id]) || []), ...agora])].filter((id) => !ja.has(id)).slice(0, 3).map((id) => ({ id }));
}
const GRADE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="6.500" cy="6.500" r="3"/><circle cx="17.500" cy="6.500" r="3"/><circle cx="6.500" cy="17.500" r="3"/><circle cx="17.500" cy="17.500" r="3"/></svg>';
export const chipDe = (x: Sugestao): string => '<button type="button" class="chip-q" data-act="' + (x.dizer ? 'dizer' : 'ask') + '" data-id="' + esc(x.dizer || x.id) + '">' + esc(x.dizer || nomeDaPergunta(x.id!)) + '</button>';
export const chipsHtml = (): string => '<button type="button" class="chip-t" data-act="penny-menu" aria-label="Tudo o que dá para perguntar">' + GRADE + '</button><div class="chip-r">' + sugestoes().map(chipDe).join('') + '</div>';
export const menuHtml = (): string => '<h2 class="sh-t av-t">Pergunte sobre</h2><div class="pm">' + TEMAS.map(([nome, ids]) => '<section><h3>' + nome + '</h3><div>' + ids.map((id) => '<button type="button" data-act="ask" data-id="' + id + '">' + PERGUNTAS[id]![0] + '</button>').join('') + '</div></section>').join('') + '</div>';
