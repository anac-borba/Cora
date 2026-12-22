import test from 'node:test';
import assert from 'node:assert/strict';
import { lockedFor, registerFail, clearFails, MAX_FAILS } from '../lib/ratelimit';

test('sem Redis: 5 erros bloqueiam o IP e acertar a senha libera', async () => {
  delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;
  const ip = '10.0.0.1';
  for (let i = 0; i < MAX_FAILS - 1; i++) { await registerFail(ip); assert.equal(await lockedFor(ip), 0); }
  await registerFail(ip);
  assert.ok((await lockedFor(ip)) > 800, 'bloqueado por cerca de 15 minutos');
  assert.equal(await lockedFor('10.0.0.2'), 0, 'outro IP não é afetado');
  await clearFails(ip);
  assert.equal(await lockedFor(ip), 0);
});

// Redis de mentira: entende só os comandos que o limitador usa.
function fakeRedis() {
  const data = new Map<string, number>(); const ttl = new Map<string, number>();
  const calls: string[][] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (_url: unknown, init: { body: string }) => {
    const a: string[] = JSON.parse(init.body); calls.push(a);
    const [c, k, v] = a as [string, string, string];
    let result: number | string | null = null;
    if (c === 'INCR') { data.set(k!, (data.get(k!) || 0) + 1); result = data.get(k!)!; }
    else if (c === 'EXPIRE') { ttl.set(k!, Number(v)); result = 1; }
    else if (c === 'GET') result = data.has(k!) ? String(data.get(k!)) : null;
    else if (c === 'TTL') result = ttl.get(k!) ?? -1;
    else if (c === 'DEL') { data.delete(k!); ttl.delete(k!); result = 1; }
    return new Response(JSON.stringify({ result }), { status: 200 });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = orig; } };
}

test('com Redis: o contador fica fora da memória e expira em 15 minutos', async () => {
  process.env.KV_REST_API_URL = 'https://redis.test'; process.env.KV_REST_API_TOKEN = 't';
  const r = fakeRedis();
  try {
    const ip = '10.0.0.3';
    for (let i = 0; i < MAX_FAILS; i++) await registerFail(ip);
    assert.equal(await lockedFor(ip), 900);
    assert.ok(r.calls.some((c) => c[0] === 'EXPIRE' && c[2] === '900'));
    await clearFails(ip);
    assert.equal(await lockedFor(ip), 0);
  } finally { r.restore(); delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; }
});

test('com Redis fora do ar: cai para a memória em vez de liberar todo mundo', async () => {
  process.env.KV_REST_API_URL = 'https://redis.test'; process.env.KV_REST_API_TOKEN = 't';
  const orig = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('rede'); }) as typeof fetch;
  try {
    const ip = '10.0.0.4';
    for (let i = 0; i < MAX_FAILS; i++) await registerFail(ip);
    assert.ok((await lockedFor(ip)) > 0);
  } finally { globalThis.fetch = orig; delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; }
});
