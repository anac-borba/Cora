import { lembretes, type Lembrete } from '../../lib/lembretes';
import type { AppData } from '../../lib/types';
import type { ComIcone } from '../blocos';
import { calIcon, dayLabel } from '../blocos';
import { addM, priceChanges } from '../calc';
import { DATA, expenseIn, incomeIn, STORE, TX } from '../estado';
import * as idioma from '../idioma';
import { nameFor } from '../servicos';
import { BRL, CUR, esc, pad, semValor, TODAY, ymdOf } from '../util';
import { proximas } from './calendario';

const ORDEM = ['saldo', 'orcamento', 'estranha', 'fatura', 'banco', 'parado', 'limite', 'meta-prazo', 'anual', 'meta-ok'], BOAS = ['meta-ok'];
const tipo = (l: Lembrete): string => l.id.split(':')[0]!;
const dia = (titulo: string, corpo: string, classe = ''): string => '<section class="av-d' + classe + '"><h3>' + titulo + '</h3>' + corpo + '</section>';
const linha = (x: ComIcone & { desc: string }, valor: string, ato: string, nota = ''): string =>
  '<button type="button" class="av-l" ' + ato + '>' + calIcon(x, 36) + '<span translate="no">' + esc(nameFor(x.desc)) + '</span>' + nota + '<b class="num">' + valor + '</b></button>';
const frase = (b: string, s: string, ato: string): string => ato ? '<button type="button" class="av-f" ' + ato + '>' + b + s + '</button>' : '<div class="av-f">' + b + s + '</div>';

/** Os avisos na ordem do tempo: hoje com o que pede atenção, as contas dos próximos dias e, por último, o que já aconteceu. */
export function viewAvisos(): string {
  const lg = idioma.get(), [y, m, d] = TODAY.split('-').map(Number) as [number, number, number];
  const todos = lembretes(DATA as unknown as AppData, STORE, TODAY), fechou = todos.find((l) => tipo(l) === 'mes'), aSemana = todos.find((l) => tipo(l) === 'semana');
  const agora = todos.filter((l) => ORDEM.includes(tipo(l))).sort((a, b) => ORDEM.indexOf(tipo(a)) - ORDEM.indexOf(tipo(b))).slice(0, 4);
  const dito = (l: Lembrete): string => frase('<b translate="no">' + esc(semValor(l.titulo[lg])) + '</b>', '<small translate="no">' + esc(semValor(l.texto[lg])) + '</small>', l.ir ? 'data-act="alvo" data-id="' + esc(l.ir) + '"' : '');
  const sem = expenseIn(CUR).filter((t) => !t.category).length;
  const hoje = agora.map(dito).join('') + (sem ? frase('<b>' + sem + (sem > 1 ? ' compras sem categoria' : ' compra sem categoria') + '</b>', '<small>Classifique uma vez e o app lembra</small>', 'data-act="goto-uncat"') : '');

  const cheio = Math.round((new Blob([JSON.stringify(STORE)]).size / (500 * 1024)) * 100);
  const espaco = cheio >= 80 ? frase('<b>Suas anotações ocupam ' + cheio + '% do espaço</b>', '<small>Apague lançamentos antigos para continuar salvando</small>', 'data-act="all-tx"') : '';

  const porDia = new Map<string, ReturnType<typeof proximas>>();
  proximas(7).forEach((x) => porDia.set(x.iso, [...(porDia.get(x.iso) || []), x]));
  const amanha = ymdOf(new Date(y, m - 1, d + 1));
  const nome = (iso: string): string => {
    if (iso === TODAY) return 'Para hoje';
    if (iso === amanha) return 'Amanhã';
    const s = new Date(iso + 'T12:00:00').toLocaleDateString(idioma.locale(), { weekday: 'long' }).replace('-feira', '');
    return '<span translate="no">' + esc(s.charAt(0).toUpperCase() + s.slice(1)) + ', ' + Number(iso.slice(8)) + '</span>';
  };
  const futuro = [...porDia].map(([iso, l]) => dia(nome(iso), l.map((x) => linha(x, BRL(x.amount), 'data-act="fixo" data-key="' + esc(x.key) + '"', x.certo ? '' : '<small>previsto</small>')).join(''))).join('');

  const entrou = incomeIn(CUR).filter((t) => t.date <= TODAY).sort((a, b) => b.date.localeCompare(a.date))[0], antes = addM(CUR, -1);
  const ultimo = antes + '-' + pad(new Date(y, m - 1, 0).getDate());
  const passado = [
    ...(entrou ? [{ data: entrou.date, html: linha(entrou, '+ ' + BRL(entrou.amount), 'data-act="goin"') }] : []),
    ...(aSemana ? [{ data: aSemana.id.slice(7), html: dito(aSemana) }] : []),
    ...(fechou ? [{ data: ultimo, html: dito(fechou) }] : [])
  ].sort((a, b) => b.data.localeCompare(a.data)).map((x) => dia(x.data === TODAY ? 'Entrou hoje' : dayLabel(x.data), x.html, ' foi')).join('');
  const precos = priceChanges(TX, CUR).slice(0, 3).map((p) => frase('<b>' + esc(p.desc) + (p.to > p.from ? ' subiu ' : ' baixou ') + Math.abs(p.pct) + '%</b>', '<small>de ' + BRL(p.from) + ' para ' + BRL(p.to) + '</small>', '')).join('');

  const tom = !agora.length ? '' : BOAS.includes(tipo(agora[0]!)) ? ' bom' : ' alerta';
  const corpo = (hoje || espaco ? dia('Hoje', hoje + espaco, ' hoje' + tom) : '') + futuro + passado + (precos ? dia('Neste mês', precos, ' foi') : '');
  return '<h2 class="sh-t av-t">Avisos</h2>' + (corpo ? '<div class="av">' + corpo + '</div>' : '<p class="av-v">Tudo em dia.</p>');
}
