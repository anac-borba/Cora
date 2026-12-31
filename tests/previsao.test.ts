import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mudancaAteOFim, preverFimDoMes } from '../front/previsao';
import type { Tx } from '../front/tipos';

const tx = (date: string, desc: string, valor: number, extra: Partial<Tx> = {}): Tx => ({
  id: date + desc, account: 'bank', date, desc, amount: Math.abs(valor), dir: valor > 0 ? 'in' : 'out', method: 'Pix', category: null, kind: valor > 0 ? 'income' : 'expense', key: desc, inst: null, ...extra
});
const meses = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const iguais = meses.flatMap((m) => [tx(m + '-05', 'mesada', 300), tx(m + '-15', 'celular', -50), tx(m + '-20', 'fatura', -400, { kind: 'internal' })]);

test('conta o que costuma vir e ainda não veio', () => {
  const agora = [...iguais, tx('2026-12-05', 'mesada', 300)];
  assert.deepEqual(preverFimDoMes(1000, agora, '2026-12-10'), { valor: 550, erro: 0, meses: 6 });
});

test('o que já veio adiantado não é contado de novo', () => {
  const agora = [...iguais, tx('2026-12-02', 'mesada', 300), tx('2026-12-03', 'celular', -50)];
  assert.equal(preverFimDoMes(1000, agora, '2026-12-04')!.valor, 600);
});

test('compra no cartão não mexe no saldo, só a fatura', () => {
  const agora = [...iguais, ...meses.map((m) => tx(m + '-25', 'mercado', -200, { account: 'card' }))];
  assert.equal(preverFimDoMes(1000, agora, '2026-12-16')!.valor, 1000 + 300 - 50 - 400);
});

test('gasto que não se repete entra pela mediana, e o erro mostra a variação', () => {
  const soltos = [10, 20, 30, 40, 500, 60].map((v, i) => tx(meses[i] + '-22', 'avulso ' + i, -v));
  const p = preverFimDoMes(1000, [...iguais, ...soltos, tx('2026-12-05', 'mesada', 300)], '2026-12-10')!;
  assert.equal(p.valor, 550 - 35);
  assert.ok(p.erro > 400);
});

test('sem saldo, sem histórico ou no último dia, não inventa', () => {
  assert.equal(preverFimDoMes(null, iguais, '2026-12-10'), null);
  assert.equal(preverFimDoMes(1000, iguais.slice(-6), '2026-12-10'), null);
  assert.equal(preverFimDoMes(1000, iguais, '2026-12-31'), null);
  assert.equal(mudancaAteOFim([], '2026-12', 10), null);
});
