'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { categorize, merchantKey, normalizeTx, normalizeAccount, normalizeInvestment } = require('../lib/normalize');

const bank = { kind: 'checking' };
const card = { kind: 'card' };

test('categorize: reconhece estabelecimentos comuns, ignorando acento e caixa', () => {
  assert.equal(categorize('PETZ GOIANIA'), 'Gatos');
  assert.equal(categorize('Ração premium'), 'Gatos');
  assert.equal(categorize('NETFLIX.COM'), 'Assinaturas');
  assert.equal(categorize('Uber *trip'), 'Transporte');
  assert.equal(categorize('Mercado Bairro'), 'Alimentação');
});

test('categorize: sem regra, usa a categoria do banco; sem nada, devolve null', () => {
  assert.equal(categorize('XYZ LTDA', 'Pharmacy'), 'Saúde');
  assert.equal(categorize('XYZ LTDA'), null);
});

test('merchantKey: ignora palavras genéricas e números', () => {
  assert.equal(merchantKey('Pix enviado Uber 1234'), 'uber');
  assert.equal(merchantKey('PAGAMENTO Spotify AB'), 'spotify ab');
  // o mesmo lugar com valores/códigos diferentes gera a mesma chave
  assert.equal(merchantKey('Netflix 12/05'), merchantKey('NETFLIX 12/06'));
});

test('merchantKey: sem nome útil, a chave é única por transação', () => {
  assert.equal(merchantKey('Pix enviado', 'abc'), 'id:abc');
  assert.notEqual(merchantKey('Pix enviado', 'a'), merchantKey('Pix enviado', 'b'));
});

test('normalizeTx: débito vira despesa com valor positivo', () => {
  const t = normalizeTx({ id: '1', type: 'DEBIT', amount: -25.5, description: 'Uber', date: '2026-12-05T10:00:00Z' }, bank);
  assert.equal(t.kind, 'expense');
  assert.equal(t.dir, 'out');
  assert.equal(t.amount, 25.5);
  assert.equal(t.date, '2026-12-05');
  assert.equal(t.category, 'Transporte');
});

test('normalizeTx: pagamento de fatura e cofrinho não contam como gasto', () => {
  assert.equal(normalizeTx({ id: '2', type: 'DEBIT', amount: -900, description: 'Pagamento de fatura' }, bank).kind, 'internal');
  assert.equal(normalizeTx({ id: '3', type: 'DEBIT', amount: -100, description: 'Aplicação Cofrinho' }, bank).kind, 'internal');
});

test('normalizeTx: entrada vira income', () => {
  const t = normalizeTx({ id: '4', type: 'CREDIT', amount: 500, description: 'Salário' }, bank);
  assert.equal(t.kind, 'income');
  assert.equal(t.dir, 'in');
});

test('normalizeTx: parcelas vêm do banco ou do final da descrição (só cartão)', () => {
  const a = normalizeTx({ id: '5', amount: 100, description: 'Loja', creditCardMetadata: { installmentNumber: 2, totalInstallments: 6 } }, card);
  assert.deepEqual(a.inst, { n: 2, total: 6 });
  const b = normalizeTx({ id: '6', amount: 100, description: 'Notebook 03/12' }, card);
  assert.deepEqual(b.inst, { n: 3, total: 12 });
  const c = normalizeTx({ id: '7', amount: -100, description: 'Notebook 03/12' }, bank);
  assert.equal(c.inst, null);
  const d = normalizeTx({ id: '8', amount: 100, description: 'Loja 13/12' }, card);
  assert.equal(d.inst, null, 'parcela maior que o total não é parcela');
});

test('normalizeTx: forma de pagamento', () => {
  assert.equal(normalizeTx({ id: '9', amount: -1, description: 'Pix enviado João' }, bank).method, 'Pix');
  assert.equal(normalizeTx({ id: '10', amount: -1, description: 'Boleto conta' }, bank).method, 'Boleto');
  assert.equal(normalizeTx({ id: '11', amount: 1, description: 'Loja' }, card).method, 'Cartão');
});

test('normalizeAccount: cartão traz limite e datas; conta corrente não', () => {
  const c = normalizeAccount({ id: 'c', type: 'CREDIT', subtype: 'CREDIT_CARD', name: 'Itaú', creditData: { creditLimit: '8000', availableCreditLimit: 6673.6, balanceDueDate: '2027-01-05T00:00:00Z' } });
  assert.equal(c.kind, 'card');
  assert.equal(c.credit.limit, 8000);
  assert.equal(c.credit.dueDate, '2027-01-05');
  assert.equal(normalizeAccount({ id: 'b', subtype: 'CHECKING_ACCOUNT' }).credit, null);
});

test('normalizeInvestment: números inválidos viram null', () => {
  const i = normalizeInvestment({ id: 'i', balance: 'abc', amount: '10.5' });
  assert.equal(i.balance, null);
  assert.equal(i.amount, 10.5);
  assert.equal(i.name, 'Investimento');
});
