import { addM, budgetValue, detectFixed, diffM, priceChanges, sum } from '../front/calc';
import { anuais, distancia, estranhas, faturas, fechamento, metaVencida } from '../front/planos';
import { preverFimDoMes } from '../front/previsao';
import { semana } from '../front/analises';
import { EN } from '../front/idioma';
import { montar } from '../front/montar';
import { nameFor } from '../front/servicos';
import type { Guardado, Tx } from '../front/tipos';
import type { AppData } from './types';

export type Lingua = 'pt' | 'en';
export interface Lembrete { id: string; titulo: Record<Lingua, string>; texto: Record<Lingua, string>; ir: string }

const reais = (n: number): string => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const mes = (t: Tx): string => t.date.slice(0, 7);

const redondo = (n: number): string => (n < 0 ? '−' : '') + reais(Math.abs(Math.round(n))).replace(/,\d\d$/, '');
const nomeDoMes = (ym: string, l: Lingua): string => { const [y, m] = ym.split('-').map(Number) as [number, number]; const n = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(l === 'pt' ? 'pt-BR' : 'en-US', { month: 'long', timeZone: 'UTC' }); return n.charAt(0).toUpperCase() + n.slice(1); };

/** Tudo o que vale avisar em `hoje` (AAAA-MM-DD). Quem chama descarta os que já foram enviados. */
export function lembretes(d: AppData, s: Partial<Guardado>, hoje: string): Lembrete[] {
  const todas = montar(d.transactions, s, hoje, d.accounts || []), tx = todas.filter((t) => t.kind === 'expense'), cur = hoje.slice(0, 7), out: Lembrete[] = [];
  const [ano, m, dia] = hoje.split('-').map(Number) as [number, number, number];
  const am = new Date(Date.UTC(ano, m - 1, dia + 1)).toISOString().slice(0, 10), dAm = Number(am.slice(8));
  const ultimo = new Date(Date.UTC(Number(am.slice(0, 4)), Number(am.slice(5, 7)), 0)).getUTCDate();
  const pagas = new Set(diffM(cur, am.slice(0, 7)) ? [] : tx.filter((t) => mes(t) === cur).map((t) => t.key));

  const contas = detectFixed(tx, cur, { hidden: s.fixedHidden, marked: s.fixedMarked, monthly: s.monthly, days: s.dueDays }).items
    .filter((x) => x.type !== 'inst' && Math.min(x.day || 1, ultimo) === dAm && !pagas.has(x.key))
    .sort((a, b) => b.amount - a.amount);
  if (contas.length) {
    const certo = contas.every((x) => x.certo), nomes = contas.map((x) => nameFor(x.desc)), total = reais(sum(contas)), n = contas.length;
    out.push({
      id: 'conta:' + am,
      titulo: !certo ? (n > 1 ? { pt: n + ' contas previstas para amanhã', en: n + ' bills expected tomorrow' } : { pt: nomes[0] + ' costuma sair amanhã', en: nomes[0] + ' usually goes out tomorrow' })
        : n > 1 ? { pt: n + ' contas vencem amanhã', en: n + ' bills due tomorrow' } : { pt: nomes[0] + ' vence amanhã', en: nomes[0] + ' is due tomorrow' },
      texto: n > 1 ? { pt: nomes.join(', ') + ': ' + total, en: nomes.join(', ') + ': ' + total } : { pt: total, en: total },
      ir: 'week'
    });
  }

  priceChanges(tx, cur).filter((p) => p.to > p.from && tx.some((t) => t.key === p.key && mes(t) === cur)).slice(0, 2).forEach((p) => out.push({
    id: 'reajuste:' + p.key + ':' + p.to,
    titulo: { pt: nameFor(p.desc) + ' subiu ' + p.pct + '%', en: nameFor(p.desc) + ' went up ' + p.pct + '%' },
    texto: { pt: 'De ' + reais(p.from) + ' para ' + reais(p.to), en: 'From ' + reais(p.from) + ' to ' + reais(p.to) },
    ir: 'subs'
  }));

  const antes = [1, 2, 3].map((i) => sum(tx.filter((t) => mes(t) === addM(cur, -i)))).filter((v) => v > 0);
  const teto = budgetValue(s.budget, antes.length ? antes.reduce((a, v) => a + v, 0) / antes.length : 0);
  const gasto = sum(tx.filter((t) => mes(t) === cur)), pct = Math.floor((gasto / teto) * 100);
  if (pct >= 100) out.push({
    id: 'orcamento:' + cur + ':100',
    titulo: { pt: 'Você passou do combinado', en: 'You are over budget' },
    texto: { pt: 'Saíram ' + reais(gasto) + ' de ' + reais(teto) + ' neste mês.', en: reais(gasto) + ' of ' + reais(teto) + ' spent this month.' },
    ir: 'spend'
  });
  else if (pct >= 80) out.push({
    id: 'orcamento:' + cur + ':80',
    titulo: { pt: 'Você já usou ' + pct + '% do combinado', en: 'You have used ' + pct + '% of your budget' },
    texto: { pt: 'Saíram ' + reais(gasto) + ' de ' + reais(teto) + ' neste mês.', en: reais(gasto) + ' of ' + reais(teto) + ' spent this month.' },
    ir: 'day'
  });

  const nomes = new Map((Array.isArray(s.cats) ? s.cats : []).map((c) => [c.id, c.name])), cat = (id: string | null, l: Lingua = 'pt'): string => { const n = id ? nomes.get(id) || id : 'Sem categoria'; return l === 'en' ? EN[n] || n : n; };
  Object.entries(s.limits || {}).forEach(([id, limite]) => {
    const g = sum(tx.filter((t) => mes(t) === cur && t.category === id)), p = Math.floor((g / limite) * 100), passo = p >= 100 ? 100 : p >= 80 ? 80 : 0;
    if (passo) out.push({
      id: 'limite:' + id + ':' + cur + ':' + passo,
      titulo: passo === 100 ? { pt: cat(id) + ' passou do limite', en: cat(id, 'en') + ' is over its limit' } : { pt: cat(id) + ' perto do limite', en: cat(id, 'en') + ' is close to its limit' },
      texto: { pt: reais(g) + ' de ' + reais(limite) + ' neste mês.', en: reais(g) + ' of ' + reais(limite) + ' this month.' }, ir: 'cats'
    });
  });

  const f = fechamento(tx, addM(cur, -1));
  if (f && dia <= 3) {
    const dif = f.antes == null ? 0 : f.total - f.antes, topo = f.categorias[0]!, em = (l: Lingua): string => nomeDoMes(addM(cur, -2), l);
    out.push({
      id: 'mes:' + f.ym,
      titulo: { pt: nomeDoMes(f.ym, 'pt') + ' fechou em ' + reais(f.total), en: nomeDoMes(f.ym, 'en') + ' closed at ' + reais(f.total) },
      texto: {
        pt: (f.antes == null ? '' : reais(Math.abs(dif)) + (dif > 0 ? ' a mais' : ' a menos') + ' que em ' + em('pt').toLowerCase() + '. ') + cat(topo.id) + ' foi a maior parte.',
        en: (f.antes == null ? '' : reais(Math.abs(dif)) + (dif > 0 ? ' more' : ' less') + ' than in ' + em('en') + '. ') + cat(topo.id, 'en') + ' was the largest part.'
      }, ir: 'close'
    });
  }

  const w = new Date(hoje + 'T12:00:00Z').getUTCDay() === 0 ? semana(tx, hoje) : null;
  if (w && w.total > 0) {
    const dif = w.total - w.antes, igual = !w.antes || Math.abs(dif) < 1;
    out.push({
      id: 'semana:' + w.ate,
      titulo: { pt: 'Sua semana: ' + reais(w.total), en: 'Your week: ' + reais(w.total) },
      texto: {
        pt: (igual ? '' : reais(Math.abs(dif)) + (dif > 0 ? ' a mais' : ' a menos') + ' que na anterior. ') + cat(w.topo) + ' foi a maior parte.',
        en: (igual ? '' : reais(Math.abs(dif)) + (dif > 0 ? ' more' : ' less') + ' than the one before. ') + cat(w.topo, 'en') + ' was the largest part.'
      }, ir: 'semana'
    });
  }

  estranhas(tx, hoje).slice(0, 2).forEach(({ tipo, tx: t, normal }) => out.push({
    id: 'estranha:' + t.id,
    titulo: tipo === 'repetida' ? { pt: nameFor(t.desc) + ' cobrou duas vezes?', en: nameFor(t.desc) + ' charged twice?' } : { pt: nameFor(t.desc) + ' veio mais alto', en: nameFor(t.desc) + ' is higher than usual' },
    texto: tipo === 'repetida' ? { pt: 'Há duas cobranças de ' + reais(t.amount) + '. Confira se você comprou as duas.', en: 'There are two charges of ' + reais(t.amount) + '. Check that both are yours.' } : { pt: reais(t.amount) + '. O normal é perto de ' + reais(normal) + '.', en: reais(t.amount) + '. It is usually near ' + reais(normal) + '.' },
    ir: 'tx:' + t.id
  }));

  const correntes = (d.accounts || []).filter((a) => a.kind === 'checking' && a.balance != null), fim = preverFimDoMes(correntes.length ? correntes.reduce((a, c) => a + c.balance!, 0) : null, todas, hoje);
  if (fim && fim.valor < 0) out.push({
    id: 'saldo:' + cur,
    titulo: { pt: 'Sua conta pode fechar o mês em ' + redondo(fim.valor), en: 'Your account may end the month at ' + redondo(fim.valor) },
    texto: { pt: 'No ritmo de sempre, sai mais do que entra.', en: 'At your usual pace, more goes out than comes in.' }, ir: 'balance'
  });

  faturas(d.accounts || [], todas, hoje).forEach((ft, i, l) => {
    const falta = distancia(hoje, ft.vence), de = l.length > 1 ? ' ' + ft.cartao : '';
    if (!ft.fechada || falta < 0 || falta > 2) return;
    out.push({
    id: 'fatura:' + ft.vence + (i ? ':' + i : ''),
    titulo: falta ? { pt: 'A fatura' + de + ' vence em ' + falta + (falta > 1 ? ' dias' : ' dia'), en: 'Card statement' + de + ' due in ' + falta + (falta > 1 ? ' days' : ' day') } : { pt: 'A fatura' + de + ' vence hoje', en: 'Card statement' + de + ' due today' },
    texto: { pt: 'Cerca de ' + reais(ft.valor) + '. Confira o valor exato no app do banco.', en: 'About ' + reais(ft.valor) + '. Check the exact amount in your bank app.' }, ir: 'bill'
    });
  });

  anuais(tx, s.yearly || {}, hoje).filter((a) => { const n = distancia(hoje, a.proxima); return n >= 0 && n <= 15; }).forEach((a) => out.push({
    id: 'anual:' + a.key + ':' + a.proxima,
    titulo: { pt: nameFor(a.desc) + ' deve vir até dia ' + Number(a.proxima.slice(8)), en: nameFor(a.desc) + ' is due around the ' + Number(a.proxima.slice(8)) },
    texto: { pt: 'No ano passado foi ' + reais(a.amount) + '.', en: 'Last year it was ' + reais(a.amount) + '.' }, ir: 'annual'
  }));

  (s.goals || []).forEach((g) => {
    if (g.target > 0 && g.saved >= g.target) out.push({ id: 'meta-ok:' + g.id + ':' + g.target, titulo: { pt: 'Meta atingida: ' + g.name, en: 'Goal reached: ' + g.name }, texto: { pt: 'Você juntou ' + reais(g.saved) + '.', en: 'You saved ' + reais(g.saved) + '.' }, ir: 'saved' });
    else if (metaVencida(g, cur)) out.push({ id: 'meta-prazo:' + g.id + ':' + g.until, titulo: { pt: 'O prazo de ' + g.name + ' passou', en: g.name + ' is past its deadline' }, texto: { pt: 'Faltam ' + reais(g.target - g.saved) + '. Que tal uma nova data?', en: reais(g.target - g.saved) + ' to go. How about a new date?' }, ir: 'saved' });
  });

  const ate = d.meta.consentExpiresAt, dias = ate ? distancia(hoje, ate) : 99, leitura = d.meta.itemUpdatedAt ? String(d.meta.itemUpdatedAt).slice(0, 10) : null;
  if (ate && dias <= 7) out.push({ id: 'banco:' + ate + ':' + (dias < 0 ? 0 : dias <= 1 ? 1 : 7), titulo: dias < 0 ? { pt: 'A autorização do banco venceu', en: 'Bank authorization expired' } : { pt: 'A autorização do banco vence logo', en: 'Bank authorization expires soon' }, texto: { pt: 'Renove no Meu Pluggy para o Cora continuar atualizando.', en: 'Renew it in Meu Pluggy so Cora keeps updating.' }, ir: '' });
  else if (leitura && distancia(leitura, hoje) >= 3) out.push({ id: 'parado:' + leitura, titulo: { pt: 'O banco parou de atualizar', en: 'The bank stopped updating' }, texto: { pt: 'A última leitura foi há ' + distancia(leitura, hoje) + ' dias. Abra o Cora e toque em atualizar.', en: 'The last sync was ' + distancia(leitura, hoje) + ' days ago. Open Cora and tap refresh.' }, ir: '' });
  return out;
}
