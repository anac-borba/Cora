import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectFixed } from '../front/calc';
import { assinaturas, contasAVencer, dividas, ondeCortar, porDiaDaSemana, porQue, semana } from '../front/analises';
import { assuntoSolto, continuar, matchQuestion, parseMessage } from '../front/conversa';
import type { Tx } from '../front/tipos';

let n = 0;
const tx = (date: string, desc: string, amount: number, category: string | null = 'Compras', o: Partial<Tx> = {}): Tx => ({ id: 't' + ++n, account: 'card', date, desc, amount, dir: 'out', method: 'Cartão', category, kind: 'expense', key: desc.toLowerCase(), inst: null, ...o });
const todoMes = (desc: string, dia: string, v: number, cat: string, meses = ['2026-09', '2026-10', '2026-11', '2026-12']): Tx[] => meses.map((m) => tx(m + '-' + dia, desc, v, cat));

test('contas a vencer: só as que ainda faltam neste mês', () => {
  const l = [...todoMes('Netflix', '08', 40, 'Assinaturas'), ...todoMes('Luz', '05', 100, 'Contas e planos'), ...todoMes('Internet', '20', 90, 'Contas e planos')], ver = (x: Tx[], hoje: string) => contasAVencer(detectFixed(x, hoje.slice(0, 7)), x, hoje);
  assert.equal(ver(l, '2027-01-02'), 230);
  assert.equal(ver([...l, tx('2027-01-05', 'Luz', 100, 'Contas e planos')], '2027-01-05'), 130);
  assert.equal(ver(l, '2027-01-21'), 0);
});

test('assinaturas: aparecem antes de cobrar e mostram o preço antigo', () => {
  const l = [...todoMes('Netflix', '08', 40, 'Assinaturas'), ...todoMes('Spotify', '12', 20, 'Assinaturas')];
  const antes = assinaturas(l, detectFixed(l, '2027-01'), '2027-01');
  assert.deepEqual(antes.map((x) => [x.desc, x.amount, x.paga, x.antes]), [['Netflix', 40, false, null], ['Spotify', 20, false, null]]);
  const m = [...l, tx('2027-01-08', 'Netflix', 45, 'Assinaturas'), tx('2027-01-09', 'Claude', 110, 'Assinaturas')];
  assert.deepEqual(assinaturas(m, detectFixed(m, '2027-01'), '2027-01').map((x) => [x.desc, x.amount, x.paga, x.antes]), [['Claude', 110, true, null], ['Netflix', 45, true, 40], ['Spotify', 20, false, null]]);
});

test('por que gastei mais: no começo do mês, compara o mês que fechou', () => {
  const l = [tx('2026-09-10', 'A', 100, 'Lazer'), tx('2026-10-10', 'A', 100, 'Lazer'), tx('2026-11-10', 'A', 100, 'Lazer'), tx('2026-12-10', 'A', 250, 'Lazer'), tx('2027-01-01', 'B', 10)];
  const m = porQue(l, '2027-01-02')!;
  assert.deepEqual([m.ym, m.parcial, m.total, m.normal], ['2026-12', false, 250, 100]);
  const k = porQue(l, '2026-12-15')!;
  assert.deepEqual([k.ym, k.parcial, k.total, k.normal], ['2026-12', true, 250, 100]);
  assert.equal(porQue([tx('2027-01-01', 'B', 10)], '2027-01-10'), null);
});

test('economizar: não sugere cortar mercado nem conta fixa', () => {
  const l = ['2026-10', '2026-11', '2026-12'].flatMap((m) => ['03', '09', '15', '22'].flatMap((d, i) => [tx(m + '-' + d, 'iFood', 40 + i * 9, 'Alimentação'), tx(m + '-' + d, 'Mercado Bairro', 200 + i * 9, 'Alimentação')]));
  assert.deepEqual(ondeCortar(l, detectFixed(l, '2027-01'), '2027-01-02').map((x) => [x.tipo, x.desc, x.vezes]), [['loja', 'iFood', 4]]);
});

test('dia da semana e semana: médias por dia e o domingo fecha no sábado', () => {
  const l = Array.from({ length: 12 }, (_, i) => tx(new Date(Date.UTC(2026, 9, 2 + i * 7)).toISOString().slice(0, 10), 'Bar ' + i, 70, 'Lazer'));
  assert.equal(porDiaDaSemana(l, detectFixed(l, '2026-12'), '2026-12-20')!.maior, 4);
  assert.equal(porDiaDaSemana(l.slice(0, 2), detectFixed([], '2026-12'), '2026-12-20'), null);
  const s = semana([tx('2026-12-26', 'A', 10), tx('2026-12-27', 'B', 99), tx('2026-12-19', 'C', 30)], '2026-12-27');
  assert.deepEqual([s.de, s.ate, s.total, s.antes, s.dias[6]], ['2026-12-20', '2026-12-26', 10, 30, 10]);
});

test('quem deve: o Pix do mesmo valor, com o nome, quita uma dívida só', () => {
  const pix = (date: string, desc: string, v: number): Tx => tx(date, desc, v, null, { kind: 'income', dir: 'in' });
  const d = [{ id: 'a', who: 'Bia', amount: 45, desc: 'Jantar', date: '2026-12-20' }, { id: 'b', who: 'Bia', amount: 45, desc: 'Cinema', date: '2026-12-21' }, { id: 'c', who: 'Léo', amount: 30, desc: '', date: '2026-12-21' }];
  assert.deepEqual(dividas(d, [pix('2026-12-22', 'PIX RECEBIDO BIA SOUZA', 45), pix('2026-12-22', 'PIX LEONARDO', 30), pix('2026-12-19', 'PIX LEO', 30)]).map((x) => [x.id, x.paid]), [['a', true], ['b', false], ['c', false]]);
  assert.equal(dividas(d, [pix('2026-12-23', 'Pix Leo', 30)])[2]!.paid, true);
});

test('mensagem: dívidas, sem confundir pergunta com registro', () => {
  assert.deepEqual(parseMessage('o Léo me deve 30 do cinema'), { type: 'owe', who: 'Léo', amount: 30, desc: 'Cinema' });
  assert.deepEqual(parseMessage('emprestei 50 para a Bia'), { type: 'owe', who: 'Bia', amount: 50, desc: 'Empréstimo' });
  assert.deepEqual(parseMessage('a Bia me pagou'), { type: 'paid', who: 'Bia' });
  for (const s of ['quem me deve?', 'quanto a Bia me deve?', 'a Bia não me pagou']) assert.equal(parseMessage(s), null, s);
  assert.equal(parseMessage('paguei 30 no mercado')?.type, 'add');
});

test('conversa: continua a pergunta anterior', () => {
  const uber = { type: 'sum' as const, term: 'uber' };
  assert.deepEqual(continuar('e em novembro?', uber), { type: 'sum', term: 'uber', per: { mes: 11 } });
  assert.deepEqual(continuar('mês passado?', uber), { type: 'sum', term: 'uber', per: { atras: 1 } });
  assert.deepEqual(continuar('e com o ifood?', { ...uber, per: { atras: 1 } }), { type: 'sum', term: 'ifood', per: { atras: 1 } });
  assert.deepEqual(continuar('e em 3x?', { type: 'fit', amount: 300, desc: 'tênis' }), { type: 'sim', amount: 300, n: 3 });
  for (const s of ['e a fatura?', 'e gastei 30 no pix', 'quanto tenho na conta?', 'uber']) assert.equal(continuar(s, uber), null, s);
  assert.equal(continuar('e em novembro?', null), null);
  assert.deepEqual(assuntoSolto('uber mês passado'), { type: 'sum', term: 'uber', per: { atras: 1 } });
});

test('perguntas: cada uma cai no assunto certo', () => {
  const casos: Array<[string, string]> = [['qual dia da semana gasto mais?', 'wday'], ['onde posso economizar?', 'economy'], ['por que gastei mais esse mês?', 'why'], ['quem me deve?', 'owe'], ['quais assinaturas eu tenho?', 'subs'], ['o que vence esta semana?', 'week'], ['como foi minha semana?', 'semana'], ['oi', 'oi'], ['obrigada!', 'valeu'], ['o que você sabe fazer?', 'menu'], ['quanto posso gastar por dia?', 'day'], ['quanto tenho na conta?', 'balance'], ['qual o sentido da vida', 'help']];
  for (const [frase, id] of casos) assert.equal(matchQuestion(frase), id, frase);
});
