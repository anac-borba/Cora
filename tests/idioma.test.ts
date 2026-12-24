import test from 'node:test';
import assert from 'node:assert/strict';
const lang = require('../public/idioma.js');

test('inglês: frases fixas, frases com valores e nomes dentro da frase', () => {
  assert.equal(lang.translate('Configurações'), 'Settings');
  assert.equal(lang.translate(' Saídas '), ' Out ');
  assert.equal(lang.translate('dia 24 de 31 · 85% do combinado'), 'day 24 of 31 · 85% of budget');
  assert.equal(lang.translate('A maior parte foi para Alimentação.'), 'Most of it went to Food.');
  assert.equal(lang.translate('de R$\u00a0738,37'), 'of R$\u00a0738,37');
});

test('inglês: o que não está no dicionário fica como veio', () => {
  for (const s of ['MERCADO BAIRRO', 'R$ 10,00', '', '24']) assert.equal(lang.translate(s), s);
});

test('inglês: traduzir de novo não muda o resultado', () => {
  for (const pt of Object.keys(lang.EN)) { const en = lang.translate(pt); assert.equal(lang.translate(en), en, pt); }
});
