import test from 'node:test';
import assert from 'node:assert/strict';

(globalThis as unknown as { document: object }).document = {};
const { legivel, esc, BRL } = require('../front/util');

const luz = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string): number => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };
const CORES = ['#FF6200', '#820AD1', '#FF7A00', '#00A6DB', '#11A858', '#EAB308', '#84CC16', '#334155', '#7F1D1D', '#FFFFFF', '#000000'];

test('cor legível: chega a 4,5:1 no claro e no escuro', () => {
  for (const c of CORES) {
    assert.ok(contraste(legivel(c), '#FFFFFF') >= 4.5, c + ' no claro');
    assert.ok(contraste(legivel(c, true), '#26221D') >= 4.5, c + ' no escuro');
  }
});

test('cor legível: não mexe na cor que já tem contraste', () => {
  assert.equal(legivel('#820AD1'), '#820ad1');
});

test('texto vindo do banco é escapado antes de virar HTML', () => {
  assert.equal(esc('<img src=x onerror="a(\'b\')">&'), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  assert.equal(esc(null), '');
  assert.equal(BRL(null), BRL(0));
});
