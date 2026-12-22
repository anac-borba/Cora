import test from 'node:test';
import assert from 'node:assert/strict';
const calc = require('../public/calc.js');

const tx = (date: string, amount: number, o: object = {}) => ({ date, amount, desc: 'X', key: 'x', kind: 'expense', category: null, inst: null, method: 'Pix', ...o });
const CUR = '2026-05';

test('lê valores digitados no formato brasileiro', () => {
  for (const [s, v] of [['R$ 1.234,56', 1234.56], ['2.000', 2000], ['12.50', 12.5], ['12,5', 12.5], ['', 0], ['abc', 0], ['-5', 0]]) assert.equal(calc.parseNum(s), v, String(s));
});

test('soma meses virando o ano', () => {
  assert.equal(calc.addM('2026-11', 3), '2027-02');
  assert.equal(calc.addM('2026-01', -1), '2025-12');
  assert.equal(calc.diffM('2025-12', '2026-02'), 2);
});

test('orçamento: o definido vence; senão, média + 10% com piso', () => {
  assert.equal(calc.budgetValue(1800, 5000), 1800);
  assert.equal(calc.budgetValue(null, 2000), 2200);
  assert.equal(calc.budgetValue(null, 2010), 2300);
  assert.equal(calc.budgetValue(null, 100), 500);
  assert.equal(calc.budgetValue(null, 0), 3000);
});

test('parcela: sem juros divide igual; com juros segue a tabela Price', () => {
  assert.equal(calc.installment(1200, 0, 12), 100);
  assert.ok(Math.abs(calc.installment(1000, 0.02, 12) - 94.56) < 0.005);
});

test('parcelas em andamento contam só até acabar', () => {
  const f = calc.detectFixed([tx('2026-05-10', 100, { inst: { n: 10, total: 12 } }), tx('2026-06-10', 100, { inst: { n: 11, total: 12 } })], CUR);
  assert.equal(f.items.length, 1);
  assert.deepEqual([0, 1, 2, 3].map(f.at), [100, 100, 100, 0]);
});

test('parcela do mês passado que ainda não caiu neste mês continua contando', () => {
  const f = calc.detectFixed([tx('2026-04-10', 50, { inst: { n: 2, total: 4 } })], CUR);
  assert.deepEqual([0, 1, 2].map(f.at), [50, 50, 0]);
  assert.equal(calc.detectFixed([tx('2026-04-10', 50, { inst: { n: 4, total: 4 } })], CUR).items.length, 0);
});

test('gasto fixo: precisa repetir 3 meses com valor parecido', () => {
  const rep = (vals: number[], o = {}) => calc.detectFixed(vals.map((v, i) => tx(calc.addM(CUR, i - vals.length + 1) + '-08', v, o)), CUR).items;
  assert.equal(rep([40, 40, 40], { category: 'Assinaturas' })[0].type, 'sub');
  assert.equal(rep([40, 40]).length, 0);
  assert.equal(rep([40, 90, 20]).length, 0);
  assert.equal(rep([50, 60, 55]).length, 0, 'variação de 18% passa do limite comum');
  assert.equal(rep([50, 60, 55], { category: 'Contas e planos' }).length, 1, 'contas podem variar mais');
});

test('gasto fixo: respeita o que ela escondeu ou marcou', () => {
  const list = [0, 1, 2].map((i) => tx(calc.addM(CUR, -i) + '-08', 40));
  assert.equal(calc.detectFixed(list, CUR, { hidden: { x: true } }).items.length, 0);
  assert.equal(calc.detectFixed([tx('2026-05-01', 40)], CUR, { marked: { x: true } }).items[0].marked, true);
});

test('simulação: acha o mês mais apertado', () => {
  const r = calc.projectPurchase({ start: 1, n: 2, parcela: 300 }, 500, { at: (i: number) => (i < 2 ? 200 : 0) }, 1200);
  assert.deepEqual(r.totals.slice(0, 4), [700, 1000, 800, 500]);
  assert.equal(r.worst, 1);
  assert.equal(r.gap, 200);
});

test('investimento: juros compostos e prazo até a meta', () => {
  assert.ok(Math.abs(calc.fv(1000, 0, 12, 12) - 1120) < 1e-6);
  assert.equal(calc.fv(100, 10, 0, 5), 150);
  assert.equal(calc.monthsTo(150, 100, 10, 0), 5);
  assert.equal(calc.monthsTo(100, 100, 0, 0), 0);
  assert.equal(calc.monthsTo(1e9, 1, 0, 0), null);
});

test('reajuste: avisa quando uma assinatura estável muda de valor no mês atual', () => {
  const nf = (m: string, v: number) => tx(m + '-08', v, { key: 'netflix', desc: 'Netflix' });
  const r = calc.priceChanges([nf('2026-01', 39.9), nf('2026-02', 39.9), nf('2026-03', 39.9), nf('2026-04', 39.9), nf('2026-05', 44.9)], CUR);
  assert.equal(r.length, 1);
  assert.deepEqual([r[0].from, r[0].to, r[0].pct], [39.9, 44.9, 13]);
});

test('reajuste: gasto que sempre varia (mercado) não gera aviso', () => {
  const mk = (m: string, v: number) => tx(m + '-10', v, { key: 'mercado' });
  assert.deepEqual(calc.priceChanges([mk('2026-01', 80), mk('2026-02', 120), mk('2026-03', 95), mk('2026-04', 140), mk('2026-05', 60)], CUR), []);
});

test('reajuste: mudança antiga ou pouco histórico não gera aviso', () => {
  const nf = (m: string, v: number) => tx(m + '-08', v, { key: 'netflix' });
  assert.deepEqual(calc.priceChanges([nf('2026-03', 39.9), nf('2026-04', 39.9), nf('2026-05', 44.9)], CUR), []);
  assert.deepEqual(calc.priceChanges([nf('2026-01', 39.9), nf('2026-02', 39.9), nf('2026-03', 39.9), nf('2026-04', 44.9)], CUR), []);
});

test('acima da média: só passa de 10% e de R$ 30, piores primeiro', () => {
  const avg = { Lazer: 100, Gatos: 500, Saúde: 0, Compras: 200 };
  const r = calc.overAverage([['Lazer', 105], ['Gatos', 700], ['Saúde', 300], ['Compras', 230], ['Outros', 90]], avg);
  assert.deepEqual(r.map((x: { c: string }) => x.c), ['Gatos', 'Compras']);
  assert.equal(r[0].extra, 200);
  assert.equal(r[0].pct, 140);
  assert.deepEqual(calc.overAverage([['Lazer', 105]], avg, 0).map((x: { c: string }) => x.c), []);
});

test('meta com prazo: quanto guardar por mês e se o ritmo dá conta', () => {
  const g = { target: 3000, saved: 600, monthly: 300, until: '2027-06' };
  const p = calc.goalPace(g, '2026-12');
  assert.equal(p.months, 6);
  assert.equal(p.needed, 400);
  assert.equal(p.onTrack, false);
  assert.equal(calc.goalPace({ ...g, monthly: 400 }, '2026-12').onTrack, true);
  assert.equal(calc.goalPace({ ...g, saved: 3000 }, '2026-12').done, true);
  assert.equal(calc.goalPace({ ...g, until: '2026-12' }, '2026-12').late, true);
  assert.equal(calc.goalPace({ ...g, until: '' }, '2026-12'), null);
  assert.equal(calc.goalPace({ ...g, until: 'junho' }, '2026-12'), null);
});
