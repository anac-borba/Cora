import test from 'node:test';
import assert from 'node:assert/strict';
const { parse } = require('../public/cupom.js');
const HOJE = '2026-12-24';

test('cupom: loja, total, data e forma de pagamento', () => {
  const t = 'PADARIA PAO QUENTE LTDA\nCNPJ: 12.345.678/0001-90\nRUA DAS FLORES, 100\n22/12/2026 08:14\nCUPOM FISCAL\nCAFE COM LEITE 6,50\nPAO NA CHAPA 7,50\nSUBTOTAL 14,00\nTOTAL R$ 14,00\nDINHEIRO 20,00\nTROCO 6,00';
  assert.deepEqual(parse(t, HOJE), { amount: 14, desc: 'PADARIA PAO QUENTE LTDA', date: '2026-12-22', method: 'Dinheiro' });
});

test('cupom: valor a pagar vence o total bruto, e o valor pode vir na linha de baixo', () => {
  assert.equal(parse('MERCADO BOM\nVALOR TOTAL R$ 1.250,90\nDESCONTO 50,90\nVALOR A PAGAR R$ 1.200,00\nCARTAO DE CREDITO', HOJE).amount, 1200);
  assert.equal(parse('MERCADO BOM\nTOTAL\nR$ 33,40', HOJE).amount, 33.4);
});

test('comprovante de Pix: usa quem recebeu', () => {
  const r = parse('Comprovante de Pix\nValor\nR$ 89,90\n23/12/2026 - 19:02\nPara\nMaria da Silva\nCPF ***.123.456-**', HOJE);
  assert.deepEqual(r, { amount: 89.9, desc: 'Maria da Silva', date: '2026-12-23', method: 'Pix' });
});

test('cupom: data no futuro ou impossível vira hoje, e sem valor não inventa', () => {
  assert.equal(parse('LOJA\nTOTAL 10,00\n31/12/2026', HOJE).date, HOJE);
  assert.equal(parse('LOJA\nTOTAL 10,00\n45/13/2026', HOJE).date, HOJE);
  assert.equal(parse('foto tremida', HOJE), null);
  assert.equal(parse('', HOJE), null);
});
