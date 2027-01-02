import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTx } from '../lib/normalize';
import { comHistorico, completar, ler } from '../lib/historico';
import { kv } from '../lib/kv';
import type { Tx } from '../lib/types';
import { setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';
const { montar } = require('../front/montar');

const HOJE = '2027-01-10';
let n = 0;
const cartao = (description: string, amount: number, date: string, o = {}): Tx => normalizeTx({ id: 't' + ++n, description, amount, date, ...o }, { kind: 'card' });
const conta = (description: string, amount: number, date: string): Tx => normalizeTx({ id: 't' + ++n, description, amount, date }, { kind: 'checking' });
type Linha = Tx & { total?: number; orig?: string };
const gastos = (l: Linha[]) => l.filter((t) => t.kind === 'expense').map((t) => [t.desc, t.amount]);

test('estorno: desconta da compra, some quando é inteiro e vira entrada quando não há compra', () => {
  const parcial = montar([cartao('SHEIN BR', 100, '2026-12-20'), cartao('ESTORNO SHEIN BR', -30, '2027-01-02')], {}, HOJE);
  assert.deepEqual(gastos(parcial), [['SHEIN BR', 70]]);
  assert.equal(parcial.filter((t: Tx) => t.kind === 'income').length, 0);
  assert.deepEqual(gastos(montar([cartao('SHEIN BR', 100, '2026-12-20'), cartao('CREDITO LOJA', -100, '2027-01-02')], {}, HOJE)), []);
  assert.equal(montar([cartao('ESTORNO ALGO', -30, '2027-01-02')], {}, HOJE)[0].kind, 'income');
  assert.deepEqual(gastos(montar([conta('Pix mercado', -50, '2026-12-20'), conta('Pix recebido mãe', 50, '2026-12-21')], {}, HOJE)), [['Pix mercado', 50]], 'Pix recebido não é estorno');
});

test('entrada lançada à mão não conta de novo quando chega do banco', () => {
  const m = { id: 'm1', date: '2027-01-05', desc: 'Pai', amount: 500, method: 'Pix', kind: 'income', wait: true, seen: [] };
  const l = montar([conta('PIX RECEBIDO JOAO', 500, '2027-01-06')], { manual: [m] }, HOJE);
  assert.equal(l.filter((t: Tx) => t.kind === 'income').length, 1);
});

test('compra dividida, nome próprio e categoria só desta', () => {
  const a = cartao('RESTAURANTE X', 100, '2027-01-03'), b = cartao('RESTAURANTE X', 60, '2027-01-04');
  const l: Linha[] = montar([a, b], { shares: { [a.id]: 50 }, names: { [a.key]: 'Cantina' }, onlyCat: { [b.id]: 'Lazer' }, rules: { [a.key]: 'Outros' } }, HOJE);
  assert.deepEqual(l.map((t) => [t.desc, t.orig, t.amount, t.total, t.category]), [['Cantina', 'RESTAURANTE X', 60, undefined, 'Lazer'], ['Cantina', 'RESTAURANTE X', 50, 100, 'Outros']]);
  const m = { id: 'm1', date: '2027-01-03', desc: 'Jantar', amount: 50, total: 100, method: 'Cartão', kind: 'expense', wait: true, seen: [] };
  assert.deepEqual(gastos(montar([a], { manual: [m] }, HOJE)), [['RESTAURANTE X', 50]], 'a divisão continua quando o banco manda a compra inteira');
});

test('compra parcelada à mão: uma parcela por mês até hoje, e sai quando o banco manda', () => {
  const m = { id: 'm1', date: '2026-11-30', desc: 'Tênis', amount: 100, method: 'Cartão', kind: 'expense', parc: 3, wait: true, seen: [] };
  assert.deepEqual(montar([], { manual: [m] }, HOJE).map((t: Tx) => [t.id, t.date, t.inst?.n]), [['m1~1', '2026-12-30', 2], ['m1', '2026-11-30', 1]]);
  const banco = cartao('NETSHOES', 100.01, '2026-12-10', { creditCardMetadata: { installmentNumber: 1, totalInstallments: 3 } });
  assert.deepEqual(gastos(montar([banco], { manual: [m] }, HOJE)), [['NETSHOES', 100.01]]);
});

test('histórico: completa os meses que o banco não manda mais e ignora leitura pela metade', () => {
  const t = (id: string, date: string): Tx => ({ ...cartao('X', 1, date), id });
  const velho = [t('a', '2026-01-05')], cheio = ['b', 'c', 'd'].map((id) => t(id, '2026-12-05'));
  const r = completar([t('b', '2026-12-05'), t('z', '2027-01-02')], { '2026-01': velho, '2026-12': cheio }, '2027-01');
  assert.deepEqual(r.transacoes.map((x) => x.id).sort(), ['a', 'b', 'c', 'd', 'z']);
  assert.deepEqual(r.gravar, {});
  assert.deepEqual(Object.keys(completar([...cheio, t('e', '2026-12-09'), t('z', '2027-01-02')], { '2026-12': cheio }, '2027-01').gravar), ['2026-12'], 'o mês aberto não é guardado');
});

test('histórico com Redis: guarda trancado e continua abrindo depois de trocar o segredo', { skip: !temRedis }, async () => {
  setEnv();
  const r = await ligarRedis();
  try {
    const dados = (transactions: Tx[]) => ({ meta: { demo: false, generatedAt: '', consentExpiresAt: null }, accounts: [], transactions, investments: [] });
    const t = cartao('LOJA SECRETA', 10, '2026-11-05'), c = kv()!;
    await comHistorico(c, dados([t]), await ler(c), '2027-01');
    assert.ok(!String(await r.mandar('HGET', 'cora:historico:v1', '2026-11')).includes('SECRETA'));
    process.env.SESSION_SECRET_ANTERIOR = process.env.SESSION_SECRET; process.env.SESSION_SECRET = 'y'.repeat(48);
    const h = await ler(c);
    assert.deepEqual(h.trancarDeNovo, ['2026-11']);
    assert.deepEqual((await comHistorico(c, dados([]), h, '2027-01')).transactions, [JSON.parse(JSON.stringify(t))]);
    delete process.env.SESSION_SECRET_ANTERIOR;
    assert.equal((await ler(c)).meses['2026-11']!.length, 1, 'não depende mais do segredo antigo');
  } finally { r.desligar(); delete process.env.SESSION_SECRET_ANTERIOR; }
});

test('pagar a fatura não é gasto: as compras do cartão já contam', () => {
  const contas = [{ id: 'c', kind: 'card', name: 'Cartão', balance: null, bank: 'Itaú', credit: { limit: null, available: null, dueDate: '2027-01-07', closeDate: null } }];
  const so = (desc: string, data = '2027-01-07', s = {}, valor = 2093.63) => gastos(montar([cartao('LOJA', 50, '2026-12-20'), conta(desc, -valor, data)], s, HOJE, contas)).length === 1;
  for (const d of ['ITAU', 'PAGTO ELETRON COBRANCA ITAU UNIBANCO', 'INT ITAU BLACK 1234-5678', 'ITAUCARD', 'BOLETO ITAU ALGO MAIS']) assert.ok(so(d), d);
  assert.ok(so('ITAU', '2026-12-22'), 'só o nome do banco vale em qualquer dia');
  for (const d of ['PIX ENVIADO ITAU JOAO', 'EMPRESTIMO ITAU', 'SEGURO ITAU', 'TAR PACOTE ITAU', 'NUBANK', 'MERCADO X']) assert.ok(!so(d), d + ' continua gasto');
  assert.ok(!so('BOLETO ITAU ALGO MAIS', '2026-12-22'), 'com outras palavras, só perto do vencimento');
  const x = conta('BOLETO 123 QUALQUER', -80, '2027-01-05');
  assert.deepEqual(gastos(montar([x], { bills: { [x.key]: true } }, HOJE, contas)), [], 'a pessoa marcou');
  const par = [conta('DEB AUTOR XPTO', -321.5, '2027-01-05'), cartao('Pagamento recebido', -321.5, '2027-01-06')];
  assert.deepEqual(gastos(montar(par, {}, HOJE)), [], 'o cartão registrou a entrada do mesmo valor');
  assert.equal(gastos(montar([conta('ITAU', -90, '2027-01-07')], {}, HOJE)).length, 1, 'sem cartão conectado, o pagamento é o único registro');
});
