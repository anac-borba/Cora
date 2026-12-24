import test from 'node:test';
import assert from 'node:assert/strict';
import { bankOf, categorize, merchantKey, normalizeAccount, normalizeTx } from '../lib/normalize';
import type { PluggyTx } from '../lib/types';

const card = { kind: 'card' as const }, bank = { kind: 'checking' as const };
const tx = (o: Partial<PluggyTx>): PluggyTx => ({ id: 't1', description: 'LOJA X', amount: 10, date: '2026-05-04T03:00:00Z', ...o });

test('sentido: usa o tipo do banco e, sem ele, o sinal do valor', () => {
  assert.equal(normalizeTx(tx({ type: 'CREDIT', amount: -5 }), bank).dir, 'in');
  assert.equal(normalizeTx(tx({ amount: -5 }), bank).dir, 'out');
  assert.equal(normalizeTx(tx({ amount: 5 }), card).dir, 'out');
  assert.equal(normalizeTx(tx({ amount: -5 }), card).amount, 5);
});

test('fatura e aplicação são movimentos internos, não gasto', () => {
  for (const d of ['Pagamento de fatura cartão', 'Aplicação Cofrinho', 'RESGATE CDB']) {
    const t = normalizeTx(tx({ description: d, type: 'DEBIT' }), bank);
    assert.equal(t.kind, 'internal', d);
    assert.equal(t.category, null);
  }
});

test('parcelas: prefere os dados do banco e cai para "03/12" na descrição', () => {
  assert.deepEqual(normalizeTx(tx({ creditCardMetadata: { installmentNumber: 2, totalInstallments: 6 } }), card).inst, { n: 2, total: 6 });
  assert.deepEqual(normalizeTx(tx({ description: 'NOTEBOOK 03/12' }), card).inst, { n: 3, total: 12 });
  assert.equal(normalizeTx(tx({ description: 'NOTEBOOK 13/12' }), card).inst, null);
  assert.equal(normalizeTx(tx({ description: 'PIX 03/12' }), bank).inst, null, 'na conta, 03/12 é uma data');
  assert.equal(normalizeTx(tx({ creditCardMetadata: { totalInstallments: 1 } }), card).inst, null);
});

test('forma de pagamento', () => {
  assert.equal(normalizeTx(tx({ description: 'PIX ENVIADO ANA' }), bank).method, 'Pix');
  assert.equal(normalizeTx(tx({ paymentData: { paymentMethod: 'BOLETO' } }), bank).method, 'Boleto');
  assert.equal(normalizeTx(tx({ description: 'TED 123' }), bank).method, 'Transferência');
  assert.equal(normalizeTx(tx({ description: 'PIX' }), card).method, 'Cartão');
});

test('dados incompletos do banco não quebram o app', () => {
  const t = normalizeTx({ id: 'x' }, bank);
  assert.equal(t.desc, 'Sem descrição');
  assert.equal(t.amount, 0);
  assert.equal(normalizeAccount({ id: 'a', type: 'CREDIT' }).credit!.limit, null);
});

test('chave do estabelecimento ignora números e palavras genéricas', () => {
  assert.equal(merchantKey('Pix enviado Uber do Brasil', '1'), merchantKey('UBER BRASIL 0042', '2'));
  assert.notEqual(merchantKey('PIX ENVIADO 123', '1'), merchantKey('PIX ENVIADO 456', '2'));
});

test('categorias: palavras curtas não casam no meio de outras', () => {
  assert.equal(categorize('IMPOSTO IPTU'), 'Contas e planos');
  assert.equal(categorize('AUTO POSTO BUENO'), 'Transporte');
  assert.equal(categorize('MERCADO LIVRE'), 'Compras');
  assert.equal(categorize('MINIMERCADO SOL'), 'Alimentação');
  assert.equal(categorize('LOJA PRAIA'), null);
});

test('categorias: a do banco só entra quando nenhuma regra casa', () => {
  assert.equal(categorize('OUTBACK', 'Restaurants'), 'Alimentação');
  assert.equal(categorize('PETZ', 'Shopping'), 'Gatos');
  assert.equal(categorize('LOJA 4471', null), null);
});

test('banco da conta: conector, código do banco ou nome da conta', () => {
  assert.equal(bankOf('Itaú Personnalité', []), 'Itaú');
  assert.equal(bankOf('MeuPluggy', [{ id: 'a', bankData: { transferNumber: '260/0001/123-4' } }]), 'Nubank');
  assert.equal(bankOf('MeuPluggy', [{ id: 'a', name: 'CONTA CORRENTE' }]), null);
  assert.equal(bankOf(null, [{ id: 'a', marketingName: 'Banco Inter Conta' }]), 'Inter');
});
