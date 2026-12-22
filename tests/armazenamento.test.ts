import { test } from 'node:test';
import assert from 'node:assert/strict';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const S = require('../public/armazenamento.js');

function storage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
const resp = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) });

test('valores padrão: cada chamada devolve um objeto novo', () => {
  const a = S.defaultStore(), b = S.defaultStore();
  a.goals.push(1);
  assert.equal(b.goals.length, 0);
  assert.equal(a.invest.rate, 13);
});

test('dados de versões antigas ganham os campos novos', () => {
  const s = S.withDefaults({ goals: [{ id: 1 }] });
  assert.equal(s.goals.length, 1);
  assert.deepEqual(s.look, { accent: 'blue', face: 'big', body: 'classic' });
});

test('load: servidor com dados usa a nuvem', async () => {
  const r = await S.load(() => resp({ mode: 'server', store: { budget: 2500 } }), storage({ 'mg-store': JSON.stringify({ budget: 1 }) }));
  assert.equal(r.mode, 'server');
  assert.equal(r.store.budget, 2500);
  assert.equal(r.migrate, false);
});

test('load: nuvem vazia leva para lá o que já estava no aparelho, uma vez', async () => {
  const r = await S.load(() => resp({ mode: 'server', store: null }), storage({ 'mg-store': JSON.stringify({ budget: 1800 }) }));
  assert.equal(r.mode, 'server');
  assert.equal(r.store.budget, 1800);
  assert.equal(r.migrate, true);
});

test('load: nuvem vazia e aparelho vazio não migra nada', async () => {
  const r = await S.load(() => resp({ mode: 'server', store: null }), storage());
  assert.equal(r.migrate, false);
  assert.deepEqual(r.store, S.defaultStore());
});

test('load: modo local lê o aparelho', async () => {
  const r = await S.load(() => resp({ mode: 'local' }), storage({ 'mg-store': JSON.stringify({ budget: 900 }) }));
  assert.equal(r.mode, 'local');
  assert.equal(r.store.budget, 900);
});

test('load: sem rede ou com erro cai para o aparelho', async () => {
  const semRede = await S.load(() => Promise.reject(new Error('offline')), storage({ 'mg-store': JSON.stringify({ budget: 700 }) }));
  assert.equal(semRede.mode, 'local');
  assert.equal(semRede.store.budget, 700);
  const erro = await S.load(() => resp({}, false), storage());
  assert.equal(erro.mode, 'local');
});

test('load: JSON quebrado no aparelho não derruba o app', async () => {
  const r = await S.load(() => resp({ mode: 'local' }), storage({ 'mg-store': '{quebrado' }));
  assert.deepEqual(r.store, S.defaultStore());
});

test('put: envia o corpo certo e rejeita quando o servidor recusa', async () => {
  let enviado: { url: string; init: { method: string; body: string } } | null = null;
  await S.put((url: string, init: { method: string; body: string }) => { enviado = { url, init }; return resp({}); }, { a: 1 });
  assert.equal(enviado!.url, '/api/store');
  assert.equal(enviado!.init.method, 'PUT');
  assert.deepEqual(JSON.parse(enviado!.init.body), { store: { a: 1 } });
  await assert.rejects(S.put(() => resp({}, false), {}), /save_failed/);
});

test('writeLocal grava e readLocal lê de volta; armazenamento quebrado não lança erro', () => {
  const st = storage();
  S.writeLocal(st, { budget: 5 });
  assert.equal(S.readLocal(st).budget, 5);
  const ruim = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.doesNotThrow(() => S.writeLocal(ruim, {}));
  assert.equal(S.readLocal(ruim), null);
});
