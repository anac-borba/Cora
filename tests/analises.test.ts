import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectFixed } from '../front/calc';
import { assinaturas, contasAVencer, dividas, ondeCortar, porDiaDaSemana, porQue, salario, semana } from '../front/analises';
import { assuntoSolto, continuar, matchQuestion, parseMessage, parseVarios } from '../front/conversa';
import { faturas } from '../front/planos';
import { vencimentoDoBoleto } from '../lib/normalize';
import type { Account, Tx } from '../front/tipos';

let n = 0;
const tx = (date: string, desc: string, amount: number, category: string | null = 'Compras', o: Partial<Tx> = {}): Tx => ({ id: 't' + ++n, account: 'card', date, desc, amount, dir: 'out', method: 'Cartão', category, kind: 'expense', key: desc.toLowerCase(), inst: null, ...o });
const todoMes = (desc: string, dia: string, v: number, cat: string, meses = ['2026-09', '2026-10', '2026-11', '2026-12']): Tx[] => meses.map((m) => tx(m + '-' + dia, desc, v, cat));

test('contas a vencer: só as que ainda faltam neste mês', () => {
  const l = [...todoMes('Netflix', '08', 40, 'Assinaturas'), ...todoMes('Luz', '05', 100, 'Contas e planos'), ...todoMes('Internet', '20', 90, 'Contas e planos')], ver = (x: Tx[], hoje: string) => contasAVencer(detectFixed(x, hoje.slice(0, 7)), x, hoje);
  assert.equal(ver(l, '2027-01-02'), 230);
  assert.equal(ver([...l, tx('2027-01-05', 'Luz', 100, 'Contas e planos')], '2027-01-05'), 130);
  assert.equal(ver(l, '2027-01-08'), 230, 'a que venceu há poucos dias e não chegou continua contando');
  assert.equal(ver(l, '2027-01-12'), 130);
  assert.equal(ver(l, '2027-01-27'), 0);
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
  assert.deepEqual(parseMessage('o Léo me deve 30 do cinema'), { type: 'owe', who: ['Léo'], amount: 30, desc: 'Cinema' });
  assert.deepEqual(parseMessage('emprestei 50 para a Bia'), { type: 'owe', who: ['Bia'], amount: 50, desc: 'Empréstimo' });
  assert.deepEqual(parseMessage('a Bia me pagou'), { type: 'paid', who: 'Bia' });
  assert.deepEqual(parseMessage('a Bia me pagou 45'), { type: 'paid', who: 'Bia', amount: 45 });
  assert.deepEqual(parseMessage('devo 50 para a Bia do jantar'), { type: 'owe', who: ['Bia'], amount: 50, desc: 'Jantar', eu: true });
  assert.deepEqual(parseMessage('a Bia e o Leo me devem 30'), { type: 'owe', who: ['Bia', 'Leo'], amount: 15, desc: '' });
  assert.deepEqual(parseMessage('dividi a pizza de 60 com a Bia e o Leo'), { type: 'add', amount: 60, desc: 'Pizza', method: null, ago: 0, split: 3, com: ['Bia', 'Leo'] });
  for (const s of ['quem me deve?', 'quanto a Bia me deve?', 'a Bia não me pagou']) assert.equal(parseMessage(s), null, s);
  assert.equal(parseMessage('paguei 30 no mercado')?.type, 'add');
});

test('mensagem: datas próprias, correção de valor e perguntas de soma', () => {
  assert.deepEqual(parseVarios('gastei 30 ontem e 20 hoje', '2027-01-02')?.map((r) => [r.amount, r.ago]), [[30, 1], [20, 0]]);
  assert.deepEqual(parseVarios('gastei 30 na padaria e 20 no uber ontem', '2027-01-02')?.map((r) => [r.desc, r.ago]), [['Padaria', 1], ['Uber', 1]]);
  for (const s of ['corrige para 40', 'não foi 30, foi 40']) assert.deepEqual(parseMessage(s), { type: 'valor', term: '', amount: 40 }, s);
  assert.deepEqual(parseMessage('muda o valor da padaria para 20'), { type: 'valor', term: 'padaria', amount: 20 });
  assert.equal(parseMessage('muda a padaria para lazer')?.type, 'recat');
  const casos: Array<[string, object]> = [['quanto recebi esse mês?', { tipo: 'entrou' }], ['quanto sobrou em dezembro?', { tipo: 'sobrou', per: { mes: 12 } }], ['média de gastos com mercado', { term: 'mercado', tipo: 'media' }], ['quanto gastei no total esse ano?', { per: { ano: true } }], ['gastei quanto em dezembro?', { per: { mes: 12 } }], ['quanto gastei no cartão?', { term: 'cartao' }]];
  for (const [s, r] of casos) assert.deepEqual(parseMessage(s), { type: 'sum', term: '', ...r }, s);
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
  const casos: Array<[string, string]> = [['qual dia da semana gasto mais?', 'wday'], ['onde posso economizar?', 'economy'], ['por que gastei mais esse mês?', 'why'], ['quem me deve?', 'owe'], ['quais assinaturas eu tenho?', 'subs'], ['o que vence esta semana?', 'week'], ['como foi minha semana?', 'semana'], ['oi', 'oi'], ['obrigada!', 'valeu'], ['o que você sabe fazer?', 'menu'], ['paguei o aluguel', 'valor'], ['me lembra de pagar a luz dia 10', 'lembra'], ['qual foi minha compra mais cara?', 'top'], ['tô no vermelho?', 'balance'], ['quanto posso gastar por dia?', 'day'], ['quanto tenho na conta?', 'balance'], ['qual o sentido da vida', 'help']];
  for (const [frase, id] of casos) assert.equal(matchQuestion(frase), id, frase);
});

test('salário: a entrada que se repete, e se já caiu', () => {
  const pix = (date: string, desc: string, v: number): Tx => tx(date, desc, v, null, { kind: 'income', dir: 'in' });
  const l = [pix('2026-10-05', 'Empresa X', 1200), pix('2026-11-06', 'Empresa X', 1200), pix('2026-12-05', 'Empresa X', 1300), pix('2026-12-09', 'Venda', 5000)];
  assert.deepEqual(salario(l, '2027-01-02'), { desc: 'Empresa X', valor: 1300, dia: 5, recebido: null });
  assert.equal(salario([...l, pix('2027-01-05', 'Empresa X', 1300)], '2027-01-08')!.recebido, '2027-01-05');
  assert.equal(salario(l.slice(3), '2027-01-02'), null);
});

test('faturas: cada cartão com as suas compras', () => {
  const cartao = (id: string, name: string, vence: string, fecha: string): Account => ({ id, kind: 'card', name, balance: null, bank: 'Itaú', credit: { limit: 1000, available: 700, dueDate: vence, closeDate: fecha } });
  const contas = [cartao('a', 'Azul', '2027-01-05', '2026-12-28'), cartao('b', 'Roxo', '2027-01-15', '2027-01-08')];
  const l = [tx('2026-12-10', 'X', 100, null, { card: 'a' }), tx('2026-12-11', 'Y', 40, null, { card: 'b' }), tx('2026-12-12', 'Antiga', 7)];
  assert.deepEqual(faturas(contas, l, '2027-01-02').map((f) => [f.cartao, f.valor, f.fechada, f.vence]), [['Azul', 107, true, '2027-01-05'], ['Roxo', 40, false, '2027-01-15']]);
});

test('todo mês: o gasto contado entra nos fixos e passa a seguir o banco', () => {
  const monthly = [{ id: 'm1', desc: 'Academia', amount: 90, day: 10 }], ver = (l: Tx[]) => detectFixed(l, '2027-01', { monthly }).items.map((x) => [x.key, x.amount, x.day]);
  assert.deepEqual(ver([]), [['mensal:m1', 90, 10]]);
  const pago = [tx('2027-01-11', 'Academia Corpo', 95)];
  assert.deepEqual(ver(pago), [['academia corpo', 95, 10]]);
  assert.equal(contasAVencer(detectFixed(pago, '2027-01', { monthly }), pago, '2027-01-11'), 0);
});

test('mensagem: frases que caíam em outro assunto', () => {
  const casos: Array<[string, object | null]> = [
    ['desfaz', { type: 'desfaz' }], ['cancela a netflix', { type: 'conta', term: 'netflix', foco: 'cancela' }], ['quando acaba o notebook?', { type: 'conta', term: 'notebook', foco: 'acaba' }],
    ['qual meu limite de alimentação?', { type: 'teto', term: 'alimentacao' }], ['quanto posso gastar com comida?', { type: 'teto', term: 'comida' }], ['tira o limite de alimentação', { type: 'limit', amount: 0, term: 'alimentacao' }],
    ['quanto gastei entre dia 1 e 10?', { type: 'sum', term: '', per: { dias: [1, 10] } }], ['quanto gastei de segunda a sexta?', { type: 'sum', term: '', per: { naSemana: [0, 4] } }],
    ['gastos acima de 100', { type: 'sum', term: '', acima: 100 }], ['compara dezembro com novembro', { type: 'compara', a: 12, b: 11 }], ['o que eu comprei ontem?', { type: 'sum', term: '', per: { dia: 1 } }],
    ['cria uma meta de viagem de 3000', { type: 'meta', name: 'Viagem', amount: 3000 }], ['quero juntar 5000 para o Japão até junho', { type: 'meta', name: 'Japão', amount: 5000, ate: 6 }],
    ['todo mês pago 90 de academia dia 10', { type: 'mensal', amount: 90, desc: 'Academia', dia: 10 }], ['marca a academia como fixo', { type: 'fixar', term: 'academia' }],
    ['o uber de ontem foi 20', { type: 'add', amount: 20, desc: 'Uber', method: null, ago: 1 }], ['3 cervejas 30 reais', { type: 'add', amount: 30, desc: '3 cervejas', method: null, ago: 0 }],
    ['gastei 20 e paguei no pix', { type: 'add', amount: 20, desc: 'Gasto', method: 'Pix', ago: 0 }], ['35 de almoço no débito', { type: 'add', amount: 35, desc: 'Almoço', method: 'Débito', ago: 0 }],
    ['how much did I earn?', { type: 'sum', term: '', tipo: 'entrou' }], ['quanto gastei mais?', null]
  ];
  for (const [s, r] of casos) assert.deepEqual(parseMessage(s, '2027-01-02'), r, s);
  assert.deepEqual(parseVarios('gastei 50 no mercado 30 na farmácia', '2027-01-02')?.map((r) => [r.desc, r.amount]), [['Mercado', 50], ['Farmácia', 30]]);
  assert.equal(parseVarios('gastei 20 no mercado dia 10 no pix', '2027-01-02'), null);
});

test('vencimento: o do boleto vale mais que o dia do pagamento, e o da pessoa mais que todos', () => {
  const linq = (dias: number[], due?: string): Tx[] => dias.map((d, i) => tx('2026-' + String(12 - i).padStart(2, '0') + '-' + String(d).padStart(2, '0'), 'Linq Telecom', 99.99, null, { method: 'Boleto', ...(due && !i && { due }) }));
  const dia = (l: Tx[], days = {}) => { const x = detectFixed(l, '2027-01', { days }).items[0]!; return [x.day, x.certo]; };
  assert.deepEqual(dia(linq([4, 14, 15, 13])), [13, false]);
  assert.deepEqual(dia(linq([4, 14, 15, 13], '2026-12-15')), [15, true]);
  assert.deepEqual(dia(linq([4, 14, 15, 13]), { 'linq telecom': 20 }), [20, true]);
  assert.deepEqual(dia(linq([1, 30, 31])), [31, false]);
  assert.equal(vencimentoDoBoleto('00190.00009 00000.000000 00000.000000 8 16920000009999', '2027-01-04'), '2027-01-15');
  assert.equal(vencimentoDoBoleto('846700000017435900240209024050002435842210108119', '2027-01-04'), null);
  for (const f of ['a Linq vence dia 15', 'muda o vencimento da linq para dia 15']) assert.deepEqual(parseMessage(f, '2027-01-02'), { type: 'vence', term: 'linq', dia: 15 }, f);
  assert.equal(parseMessage('quanto vence dia 15?', '2027-01-02')?.type === 'vence', false);
});
