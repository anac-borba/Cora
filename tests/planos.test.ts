import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lembretes } from '../lib/lembretes';
import type { Account, AppData, Tx } from '../lib/types';
const { anuais, estranhas, fatura, retrospectiva } = require('../front/planos');

let n = 0;
const tx = (date: string, desc: string, amount: number, o: Partial<Tx> = {}): Tx => ({ id: 't' + ++n, account: 'card', date, desc, amount, dir: 'out', method: 'Cartão', category: 'Compras', kind: 'expense', key: desc.toLowerCase(), status: 'POSTED', inst: null, purchaseDate: null, ...o });
const cartao: Account = { id: 'c', kind: 'card', name: 'Cartão', balance: null, bank: 'Itaú', credit: { limit: 1000, available: 700, dueDate: '2027-01-05', closeDate: '2026-12-28' } };
const dados = (transactions: Tx[], o: Partial<AppData> = {}): AppData => ({ meta: { demo: false, generatedAt: '', consentExpiresAt: null, itemUpdatedAt: null }, accounts: [], transactions, investments: [], ...o });
const ids = (d: AppData, hoje: string, s = {}) => lembretes(d, { budget: 99999, ...s }, hoje).map((l) => l.id);

test('fatura: mostra a fechada até ser paga e, depois, a aberta', () => {
  const l = [tx('2026-12-10', 'A', 100), tx('2026-12-28', 'B', 50), tx('2026-12-30', 'C', 30)], ver = (x: Tx[]) => { const f = fatura([cartao], x, '2027-01-02'); return [f.fechada, f.valor, f.vence, f.usado]; };
  assert.deepEqual(ver(l), [true, 150, '2027-01-05', 300]);
  assert.deepEqual(ver([...l, tx('2027-01-02', 'Pagamento de fatura', 150, { kind: 'internal', account: 'bank' })]), [false, 30, '2027-02-05', 300]);
  assert.equal(fatura([], l, '2027-01-02'), null);
});

test('contas anuais: acha as que voltaram um ano depois e respeita o que foi marcado', () => {
  const l = [tx('2026-02-10', 'Seguro', 1200), tx('2025-02-12', 'Seguro', 1100), tx('2026-03-01', 'Domínio', 60), tx('2026-12-01', 'Mercado', 90)];
  assert.deepEqual(anuais(l, {}, '2027-01-02').map((a: { desc: string; proxima: string }) => [a.desc, a.proxima]), [['Seguro', '2027-02-10']]);
  assert.deepEqual(anuais(l, { 'domínio': true, seguro: false }, '2027-01-02').map((a: { desc: string }) => a.desc), ['Domínio']);
});

test('cobrança estranha: repetida e acima do normal, sem acusar quem sempre repete', () => {
  const q = (l: Tx[]) => estranhas(l, '2027-01-02').map((e: { tipo: string }) => e.tipo);
  assert.deepEqual(q([tx('2027-01-02', 'Loja', 80), tx('2027-01-02', 'Loja', 80)]), ['repetida']);
  assert.deepEqual(q([tx('2027-01-02', 'Ônibus', 10), tx('2027-01-02', 'Ônibus', 10), tx('2026-12-10', 'Ônibus', 10), tx('2026-12-10', 'Ônibus', 10)]), []);
  assert.deepEqual(q([tx('2027-01-02', 'Farmácia', 400), ...['10', '11', '12'].map((m) => tx('2026-' + m + '-03', 'Farmácia', 40))]), ['alta']);
  assert.deepEqual(q([tx('2026-12-20', 'Loja', 80), tx('2026-12-20', 'Loja', 80)]), [], 'o que é antigo não vira aviso');
});

test('lembretes: fechamento, limite, fatura, meta, banco e saldo', () => {
  const l = [tx('2026-11-10', 'A', 100), tx('2026-12-10', 'A', 150)];
  const [m] = lembretes(dados(l), { budget: 99999 }, '2027-01-02');
  assert.deepEqual([m!.id, m!.titulo.pt.replace(/\s/g, ' '), m!.texto.pt.replace(/\s/g, ' '), m!.ir], ['mes:2026-12', 'Dezembro fechou em R$ 150,00', 'R$ 50,00 a mais que em novembro. Compras foi a maior parte.', 'close']);
  assert.deepEqual(ids(dados(l), '2027-01-04'), []);
  assert.deepEqual(ids(dados(l), '2026-12-11', { limits: { Compras: 180 } }), ['limite:Compras:2026-12:80']);
  assert.deepEqual(ids(dados([tx('2026-12-10', 'A', 150)], { accounts: [cartao] }), '2027-01-04'), ['fatura:2027-01-05']);
  const meta = { id: 'g', name: 'Videogame', target: 100, saved: 100, monthly: 0 };
  assert.deepEqual(ids(dados([]), '2027-01-10', { goals: [meta, { ...meta, id: 'h', saved: 10, until: '2026-12' }] }), ['meta-ok:g:100', 'meta-prazo:h:2026-12']);
  const banco = (o: object): AppData => dados([], { meta: { demo: false, generatedAt: '', consentExpiresAt: null, itemUpdatedAt: null, ...o } });
  assert.deepEqual([ids(banco({ consentExpiresAt: '2027-01-15' }), '2027-01-10'), ids(banco({ itemUpdatedAt: '2027-01-05T10:00:00Z' }), '2027-01-10')], [['banco:2027-01-15:7'], ['parado:2027-01-05']]);
  const conta = { ...cartao, kind: 'checking' as const, balance: 100, credit: null }, aluguel = ['08', '09', '10', '11', '12'].map((x) => tx('2026-' + x + '-25', 'Aluguel', 900, { account: 'bank' }));
  assert.ok(ids(dados(aluguel, { accounts: [conta] }), '2027-01-10').includes('saldo:2027-01'));
});

test('retrospectiva: conta só os meses que existem', () => {
  const r = retrospectiva([tx('2026-06-10', 'A', 100), tx('2026-07-10', 'B', 300), tx('2026-07-11', 'B', 100), tx('2027-01-01', 'C', 9)], '2026', '2027-01-02');
  assert.deepEqual([r.de, r.ate, r.total, r.media, r.maior.ym, r.loja.desc], ['2026-06', '2026-07', 500, 250, '2026-07', 'B']);
});
