import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { categorize } from '../lib/normalize';
const chat = require('../front/conversa');
const p = (s: string) => chat.parseMessage(s);

test('mensagem: registra gasto', () => {
  assert.deepEqual(p('gastei 89 na shein'), { type: 'add', amount: 89, desc: 'Shein', method: null, ago: 0 });
  assert.deepEqual(p('Paguei R$ 1.250,90 de Condomínio no boleto ontem'), { type: 'add', amount: 1250.9, desc: 'Condomínio', method: 'Boleto', ago: 1 });
  assert.deepEqual(p('comprei 2 cafés por 15 no pix'), { type: 'add', amount: 15, desc: '2 cafés', method: 'Pix', ago: 0 });
  assert.deepEqual(p('gastei 20 no 99'), { type: 'add', amount: 20, desc: '99', method: null, ago: 0 });
  assert.deepEqual(p('padaria 12,50 em dinheiro'), { type: 'add', amount: 12.5, desc: 'Padaria', method: 'Dinheiro', ago: 0 });
  assert.equal(p('gastei 2 mil no notebook').amount, 2000);
  assert.equal(p('gastei 30').desc, 'Gasto');
});

test('valor falado por extenso', () => {
  assert.equal(chat.spoken('gastei cento e vinte e três'), 'gastei 123');
  assert.equal(chat.spoken('dois mil e quinhentos'), '2500');
  assert.equal(chat.spoken('um café e uma água'), 'um café e uma água');
  assert.deepEqual(p('deu dezoito no Uber'), { type: 'add', amount: 18, desc: 'Uber', method: null, ago: 0 });
  assert.equal(p('gastei dezoito e cinquenta na padaria').amount, 18.5);
  assert.equal(p('gastei vinte e cinco reais e noventa centavos na farmácia').amount, 25.9);
  assert.equal(p('spent thirty-five at the bakery').amount, 35);
});

test('mensagem em inglês: registra, calcula e soma', () => {
  assert.deepEqual(p('I spent 30 at the bakery'), { type: 'add', amount: 30, desc: 'Bakery', method: null, ago: 0 });
  assert.deepEqual(p('paid 1,200.50 for college in cash yesterday'), { type: 'add', amount: 1200.5, desc: 'College', method: 'Dinheiro', ago: 1 });
  assert.deepEqual(p('can I afford 200 shoes?'), { type: 'fit', amount: 200, desc: 'shoes' });
  assert.deepEqual(p('how much did I spend on iFood this month?'), { type: 'sum', term: 'ifood' });
  assert.equal(p("I didn't spend 50"), null);
});

test('mensagem: não registra o que não é um gasto', () => {
  for (const s of ['não gastei 50 hoje', 'gastei 50 com o quê?', 'quanto gastei em 2026', 'recebi 200 da minha mãe', 'gastei muito?', 'oi', '50', 'dia 24', 'meta 3000', 'meu maior gasto']) {
    const r = p(s);
    assert.notEqual(r && r.type, 'add', s);
  }
  assert.deepEqual(chat.parseMessage('comprei um tênis de 300 em 3x', '2027-01-01'), { type: 'parc', amount: 100, n: 3, desc: 'Tênis', ago: 0 });
});

test('mensagem: pergunta se cabe e quanto foi', () => {
  assert.deepEqual(p('cabe um tênis de 200?'), { type: 'fit', amount: 200, desc: 'tênis' });
  assert.equal(p('posso gastar 1.200 hoje?').amount, 1200);
  assert.deepEqual(p('quanto gastei com iFood esse mês?'), { type: 'sum', term: 'ifood' });
  assert.equal(p('quanto posso gastar por dia?'), null);
  assert.equal(chat.matchQuestion('quanto posso gastar por dia?'), 'day');
  assert.equal(chat.matchQuestion('What is due this week?'), 'week');
});

test('categoria sugerida: o histórico vence a regra', () => {
  const txs = [{ kind: 'expense', desc: 'PADARIA DO ZE', category: 'Lazer', date: '2026-05-01' }];
  assert.equal(chat.suggestCategory('padaria', txs), 'Lazer');
  assert.equal(chat.suggestCategory('padaria', []), 'Alimentação');
  assert.equal(chat.suggestCategory('padaria', [], () => false), null);
  assert.equal(chat.suggestCategory('xyz', txs), null);
});

test('categoria sugerida: não contradiz as regras do servidor', () => {
  const lines = fs.readFileSync(path.join(__dirname, '../eval/transacoes.csv'), 'utf8').trim().split('\n').slice(1);
  const bad = lines.map((l) => l.split(',')[2] || '').filter((d) => { const a = chat.suggestCategory(d, []), b = categorize(d); return a && b && a !== b; });
  assert.deepEqual(bad, []);
});

test('lançamento à mão some quando o mesmo gasto chega do banco', () => {
  const m = { id: 'm1', amount: 89, date: '2026-05-10', kind: 'expense', wait: true, seen: ['velho'] };
  const t = (id: string, date: string, amount = 89) => ({ id, date, amount, kind: 'expense' });
  assert.deepEqual(chat.reconcile([m], [t('velho', '2026-05-10'), t('b1', '2026-05-12')]), { m1: 'b1' });
  assert.deepEqual(chat.reconcile([m], [t('velho', '2026-05-10')]), {});
  assert.deepEqual(chat.reconcile([m], [t('b1', '2026-05-20'), t('b2', '2026-05-10', 90)]), {});
  assert.deepEqual(chat.reconcile([{ ...m, wait: false }], [t('b1', '2026-05-10')]), {});
  assert.deepEqual(chat.reconcile([m, { ...m, id: 'm2' }], [t('b1', '2026-05-10')]), { m1: 'b1' });
});

test('mensagem: categoria é reconhecida no singular, no plural e pelo apelido', () => {
  for (const t of ['gatos', 'gato', 'os gatos', 'gatinhos', 'pet']) assert.ok(chat.mesmoAssunto(t, 'Gatos'), t);
  assert.ok(chat.mesmoAssunto('alimentacao', 'Alimentação'));
  assert.ok(chat.mesmoAssunto('comida', 'Alimentação'));
  assert.ok(chat.mesmoAssunto('contas e planos', 'Contas e planos'));
  assert.ok(!chat.mesmoAssunto('uber', 'Transporte'));
  assert.ok(chat.citado('gatos', 'Pix enviado · ração do gato'));
  assert.ok(!chat.citado('gatos', 'Regatas Brasil'));
  assert.deepEqual(p('quanto gastei com os gatos?'), { type: 'sum', term: 'gatos' });
  assert.deepEqual(p('Quanto gastei de alimentação?'), { type: 'sum', term: 'alimentacao' });
});

test('mensagem: sem dizer o período é só este mês; com período, vale o que foi dito', () => {
  const s = (per: object) => ({ type: 'sum', term: 'gatos', per });
  assert.deepEqual(p('quanto gastei com gatos este mês?'), { type: 'sum', term: 'gatos' });
  assert.deepEqual(p('quanto gastei com gatos no mês passado?'), s({ atras: 1 }));
  assert.deepEqual(p('quanto gastei mês passado com os gatos?'), s({ atras: 1 }));
  assert.deepEqual(p('quanto gastei com gatos nos últimos três meses?'), s({ meses: 3 }));
  assert.deepEqual(p('quanto gastei com gatos nos últimos 6 meses?'), s({ meses: 6 }));
  assert.deepEqual(p('quanto gastei no total com gatos?'), s({ tudo: true }));
  assert.deepEqual(p('quanto gastei com gatos em novembro?'), s({ mes: 11 }));
  assert.deepEqual(p('quanto gastei com gatos em março?'), s({ mes: 3 }));
  assert.deepEqual(p('how much did I spend on gatos last month?'), s({ atras: 1 }));
  assert.deepEqual(p('quanto gastei no mês passado?'), { type: 'sum', term: '', per: { atras: 1 } });
});

test('mensagem: os quatro assuntos do antigo menu caem na Penny', () => {
  for (const [f, id] of [['meus fixos', 'fixed'], ['quais são meus gastos fixos?', 'fixed'], ['quanto tenho guardado?', 'saved'], ['minhas metas', 'saved'], ['e se eu guardar?', 'save'], ['minhas categorias', 'cats'], ['onde gastei mais?', 'spend'], ['o que vence esta semana?', 'week']] as const) assert.equal(chat.matchQuestion(f), id, f);
  assert.deepEqual(p('simular 2000'), { type: 'sim', amount: 2000 });
  assert.deepEqual(p('simula um videogame de 2.000 em 6x'), { type: 'sim', amount: 2000, n: 6 });
  assert.deepEqual(p('limite de 600 para alimentação'), { type: 'limit', amount: 600, term: 'alimentacao' });
  for (const [f, id] of [['quanto vem na fatura?', 'bill'], ['quantas parcelas faltam?', 'inst'], ['quanto já gastei do mês que vem?', 'next'], ['como foi dezembro?', 'close'], ['retrospectiva', 'year'], ['contas anuais', 'annual']]) assert.equal(chat.matchQuestion(f), id, f);
  assert.deepEqual(p('simular uma compra'), { type: 'sim', amount: null });
});

test('mensagem: a data dita na frase vale, e não vira parte do nome', () => {
  const q = (s: string) => { const r = chat.parseMessage(s, '2027-01-06'); return [r.desc, r.amount, r.ago]; };
  assert.deepEqual(q('gastei 50 no mercado dia 15'), ['Mercado', 50, 22]);
  assert.deepEqual(q('dia 2 gastei 50 no mercado'), ['Mercado', 50, 4]);
  assert.deepEqual(q('gastei 50 no mercado dia 3 de dezembro'), ['Mercado', 50, 34]);
  assert.deepEqual(q('gastei 50 no mercado em 5/1'), ['Mercado', 50, 1]);
  assert.deepEqual(q('gastei 50 no mercado na sexta'), ['Mercado', 50, 5]);
  assert.deepEqual(q('gastei 50 no mercado na quarta'), ['Mercado', 50, 0]);
});

test('mensagem: vários gastos, entrada, parcelas e compra dividida', () => {
  const H = '2027-01-06', p2 = (s: string) => chat.parseMessage(s, H), v = (s: string) => chat.parseVarios(s, H)?.map((r: { desc: string; amount: number; ago: number }) => [r.desc, r.amount, r.ago]) ?? null;
  assert.deepEqual(v('ontem gastei 30 na padaria, 20 no uber e 15 na farmácia'), [['Padaria', 30, 1], ['Uber', 20, 1], ['Farmácia', 15, 1]]);
  for (const s of ['30 na padaria, no Pix', 'gastei 12 no café e pão', 'paguei 30 reais e 50 centavos no pão', 'gastei 100 no jantar e dividi com a Bia']) assert.equal(v(s), null, s);
  assert.deepEqual(p2('recebi 200 do cliente no pix ontem'), { type: 'income', amount: 200, desc: 'Cliente', method: 'Pix', ago: 1 });
  assert.deepEqual(p2('comprei um notebook em 10x de 350'), { type: 'parc', amount: 350, n: 10, desc: 'Notebook', ago: 0 });
  assert.deepEqual(p2('gastei 100 no jantar e dividi com a Bia'), { type: 'add', amount: 100, desc: 'Jantar', method: null, ago: 0, split: 2, com: ['Bia'] });
  assert.deepEqual(p2('dividi 90 no uber por 3'), { type: 'add', amount: 90, desc: 'Uber', method: null, ago: 0, split: 3 });
  assert.deepEqual(p2('dividi o jantar por 3'), { type: 'split', term: 'jantar', n: 3 });
  assert.deepEqual(p2('guardei 200 para o videogame'), { type: 'save', amount: 200, term: 'videogame' });
  assert.deepEqual(p2('apaga a padaria'), { type: 'del', term: 'padaria' });
  assert.deepEqual(p2('muda a padaria para lazer'), { type: 'recat', term: 'padaria', cat: 'lazer' });
});

test('pergunta: saldo não é conta a vencer, e este ano não é desde sempre', () => {
  for (const s of ['quanto tenho na conta?', 'qual meu saldo?']) assert.equal(chat.matchQuestion(s), 'balance');
  assert.equal(chat.matchQuestion('quais contas vencem?'), 'week');
  assert.deepEqual(chat.parseMessage('quanto gastei com ifood este ano?').per, { ano: true });
  assert.deepEqual(chat.parseMessage('quanto gastei ontem?'), { type: 'sum', term: '', per: { dia: 1 } });
});
