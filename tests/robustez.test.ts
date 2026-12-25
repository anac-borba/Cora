import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { diaNoBrasil } from '../lib/normalize';
import { get, listTransactions, PluggyError } from '../lib/pluggy';
const { csvFrom } = require('../front/exportar');

const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
function simular(respostas: Array<number | Error>) {
  const pedidos: string[] = [];
  globalThis.fetch = (async (u: string, init: RequestInit) => {
    assert.ok(init.signal, 'toda consulta precisa de prazo');
    if (String(u).endsWith('/auth')) return new Response('{"apiKey":"k"}');
    pedidos.push(String(u));
    const r = respostas.shift() ?? 200;
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify({ results: [{ id: 'x' }] }), { status: r });
  }) as typeof fetch;
  return pedidos;
}

test('a data da compra é a do Brasil, não a de Londres', () => {
  assert.equal(diaNoBrasil('2026-12-25T01:30:00.000Z'), '2026-12-24');
  assert.equal(diaNoBrasil('2027-01-01T02:59:59Z'), '2026-12-31');
  assert.equal(diaNoBrasil('2026-12-24T03:00:00.000Z'), '2026-12-24');
  assert.equal(diaNoBrasil('2026-12-24T15:00:00.000Z'), '2026-12-24');
  assert.equal(diaNoBrasil('2026-12-24T00:00:00.000Z'), '2026-12-24');
  assert.equal(diaNoBrasil('2026-12-24T22:10:00-03:00'), '2026-12-24');
  assert.equal(diaNoBrasil('2026-12-24'), '2026-12-24');
  assert.equal(diaNoBrasil(null), '');
});

test('Pluggy sobrecarregada ou rede caindo: tenta mais uma vez', async () => {
  for (const falha of [503, 429, new TypeError('fetch failed')]) {
    const pedidos = simular([falha, 200]);
    assert.equal((await listTransactions('a', '2026-01-01')).length, 1);
    assert.equal(pedidos.length, 2);
  }
});

test('Pluggy fora do ar: desiste com um erro conhecido', async () => {
  simular([500, 500]);
  await assert.rejects(get('/accounts'), (e: unknown) => e instanceof PluggyError && e.status === 500);
  simular([new TypeError('x'), new TypeError('x')]);
  await assert.rejects(get('/accounts'), (e: unknown) => e instanceof PluggyError && e.step === '/accounts');
});

test('descrição que parece fórmula entra no Excel como texto', () => {
  const t = { id: '1', date: '2026-12-01', desc: '=HYPERLINK("http://x")', amount: 5, dir: 'out', method: 'Pix', category: '+soma', kind: 'expense', key: 'k', inst: null };
  const csv = csvFrom([t], () => false);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/x""\)"/);
  assert.match(csv, /"'\+soma"/);
  assert.match(csv, /"-5,00"/);
});
