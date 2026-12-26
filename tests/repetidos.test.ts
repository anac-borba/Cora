import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import data from '../api/data';
import { createToken } from '../lib/session';
import type { Tx } from '../lib/types';
import { call, setEnv } from './helpers';
const { limpar } = require('../front/armazenamento');

const original = globalThis.fetch;
beforeEach(setEnv);
afterEach(() => { globalThis.fetch = original; });

const compra = (id: string, o = {}) => ({ id, description: 'PADARIA', amount: -10, date: '2026-12-20', type: 'DEBIT', ...o });

test('linhas repetidas ou nulas da Pluggy não contam o gasto duas vezes', async () => {
  Object.assign(process.env, { DEMO: '0', PLUGGY_CLIENT_ID: 'a', PLUGGY_CLIENT_SECRET: 'b', PLUGGY_ITEM_IDS: 'x,y' });
  const paginas: Record<string, unknown> = {
    '/auth': { apiKey: 'k' },
    '/items/x': null, '/items/y': { connector: null },
    '/accounts': { results: [{ id: 'c1', subtype: 'CHECKING_ACCOUNT', balance: null }, null] },
    '/investments': { results: [{ id: 'i1', name: null, balance: 5 }, { id: 'i1', name: null, balance: 5 }, null] }
  };
  globalThis.fetch = (async (u: string) => {
    const url = new URL(u);
    const corpo = url.pathname === '/v2/transactions'
      ? url.searchParams.get('after') ? { results: [compra('2'), compra('3', { amount: null, description: null }), null] } : { results: [compra('1'), compra('2')], next: '?after=2' }
      : paginas[url.pathname];
    return new Response(JSON.stringify(corpo));
  }) as typeof fetch;
  const r = await call(data, 'GET', { url: '/api/data?refresh=1', headers: { cookie: 'mg_session=' + createToken(process.env.SESSION_SECRET!) } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.transactions.map((t: Tx) => t.id), ['1', '2', '3']);
  assert.equal(r.json.transactions.reduce((s: number, t: Tx) => s + t.amount, 0), 20, 'duas compras iguais, com ids diferentes, continuam sendo duas');
  assert.equal(r.json.accounts.length, 1);
  assert.equal(r.json.investments.length, 1);
});

test('limpar: item copiado some, e item diferente com o mesmo id ganha outro', () => {
  const m = { id: 'a', date: '2026-12-20', desc: 'Pão', amount: 5, method: 'Pix', kind: 'expense' };
  const { manual } = limpar({ manual: [m, { ...m }, { ...m, desc: 'Café' }] });
  assert.deepEqual(manual.map((x: { id: string; desc: string }) => [x.id, x.desc]), [['a', 'Pão'], ['a-2', 'Café']]);
  assert.deepEqual(limpar({ manual }).manual, manual);
});
