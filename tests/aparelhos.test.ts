import test from 'node:test';
import assert from 'node:assert/strict';
import aparelhos from '../api/aparelhos';
import data from '../api/data';
import login from '../api/login';
import logout from '../api/logout';
import webauthn from '../api/webauthn';
import { nomeDe } from '../lib/acesso';
import { sign } from '../lib/session';
import type { Req } from '../lib/types';
import { call, cookiePair, FakeDevice, PASSWORD, setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
const entrar = async (ua = MAC) => cookiePair(await call(login, 'POST', { body: { password: PASSWORD }, headers: { 'user-agent': ua } }));
const abre = async (cookie: string, ua = MAC) => (await call(data, 'GET', { headers: { cookie, 'user-agent': ua } })).status;
const lista = async (cookie: string) => (await call(aparelhos, 'GET', { headers: { cookie } })).json.aparelhos as Array<{ id: string; nome: string; este: boolean; faceId: boolean }>;
async function comFace(cookie: string, ua: string) {
  const d = new FakeDevice(), headers = { cookie, 'user-agent': ua };
  const o = await call(webauthn, 'POST', { body: { step: 'reg-options' }, headers });
  const r = await call(webauthn, 'POST', { body: { step: 'reg-verify', token: o.json.token, ...d.register(o.json.publicKey.challenge) }, headers });
  return cookiePair(r);
}
const faceAtivo = async (pk: string) => (await call(webauthn, 'GET', { headers: { cookie: pk } })).json.enabled;

test('nome do aparelho sai do navegador, e um desconhecido não quebra', () => {
  const n = (ua?: string) => nomeDe({ headers: { 'user-agent': ua } } as unknown as Req);
  assert.equal(n(IPHONE), 'iPhone · Safari');
  assert.equal(n(MAC), 'Mac · Chrome');
  assert.equal(n(), 'Aparelho desconhecido');
});

test('aviso no Discord: só acessos, sem IP, e nada se o endereço não for do Discord', async () => {
  setEnv();
  const original = globalThis.fetch, foi: Array<{ url: string; texto: string }> = [];
  globalThis.fetch = (async (url: string, i: { body: string }) => { foi.push({ url, texto: JSON.parse(i.body).content }); return new Response(null, { status: 204 }); }) as typeof fetch;
  try {
    process.env.AVISO_WEBHOOK = 'https://golpe.test/api/webhooks/1/a';
    await entrar();
    assert.equal(foi.length, 0);
    process.env.AVISO_WEBHOOK = 'https://discord.com/api/webhooks/1/abc';
    await entrar(IPHONE);
    assert.match(foi[0]!.texto, /Novo acesso com senha \(iPhone · Safari\)/);
    for (let i = 0; i < 5; i++) await call(login, 'POST', { body: { password: 'errada' }, headers: { 'x-forwarded-for': '10.7.7.7', 'user-agent': MAC } });
    assert.equal(foi.length, 2, 'um aviso só por bloqueio');
    assert.match(foi[1]!.texto, /Bloqueei um acesso/);
    assert.ok(foi.every((f) => !f.texto.includes('10.')));
    globalThis.fetch = (async () => { throw new Error('fora do ar'); }) as typeof fetch;
    assert.equal((await call(login, 'POST', { body: { password: PASSWORD } })).status, 200, 'o Discord fora do ar não impede o login');
  } finally { globalThis.fetch = original; delete process.env.AVISO_WEBHOOK; }
});

test('sem Redis, tudo segue como antes', async () => {
  setEnv();
  const c = await entrar();
  assert.equal(await abre(c), 200);
  assert.deepEqual((await call(aparelhos, 'GET', { headers: { cookie: c } })).json, { mode: 'local' });
  assert.equal((await call(aparelhos, 'GET')).status, 401);
});

test('aparelhos conectados com Redis de verdade', { skip: temRedis ? false : 'redis-server não está instalado' }, async (t) => {
  let r: Awaited<ReturnType<typeof ligarRedis>>;
  t.before(async () => { setEnv(); r = await ligarRedis(6398); });
  t.after(() => r.desligar());
  t.beforeEach(async () => { await r.mandar('FLUSHALL'); });

  await t.test('encerrar um aparelho derruba só ele, com o Face ID junto', async () => {
    const mac = await entrar(MAC), fone = await entrar(IPHONE);
    const pkFone = await comFace(fone, IPHONE), pkMac = await comFace(mac, MAC);
    assert.equal(await abre(fone + '; ' + pkFone, IPHONE), 200);
    assert.equal(await abre(mac + '; ' + pkMac, MAC), 200);
    const l = await lista(mac);
    assert.deepEqual(l.map((a) => [a.nome, a.este]).sort(), [['Mac · Chrome', true], ['iPhone · Safari', false]].sort());
    const alvo = l.find((a) => !a.este)!;
    assert.equal((await call(aparelhos, 'POST', { body: { id: alvo.id }, headers: { cookie: mac } })).status, 200);
    assert.equal(await abre(fone, IPHONE), 401);
    assert.equal(await faceAtivo(pkFone), false);
    assert.equal(await abre(mac), 200);
    assert.equal(await faceAtivo(pkMac), true);
    assert.equal((await lista(mac)).length, 1);
  });

  await t.test('uma passkey encerrada não entra nem com a assinatura certa', async () => {
    const mac = await entrar(MAC), fone = await entrar(IPHONE), d = new FakeDevice(), headers = { cookie: fone };
    const o = await call(webauthn, 'POST', { body: { step: 'reg-options' }, headers });
    const pk = cookiePair(await call(webauthn, 'POST', { body: { step: 'reg-verify', token: o.json.token, ...d.register(o.json.publicKey.challenge) }, headers }));
    await abre(fone + '; ' + pk, IPHONE);
    const a = await call(webauthn, 'POST', { body: { step: 'auth-options' }, headers: { cookie: pk } });
    await call(aparelhos, 'POST', { body: { id: (await lista(mac)).find((x) => !x.este)?.id || (await (async () => { await abre(mac); return (await lista(mac)).find((x) => !x.este)!.id; })()) }, headers: { cookie: mac } });
    const v = await call(webauthn, 'POST', { body: { step: 'auth-verify', token: a.json.token, ...d.assert(a.json.publicKey.challenge) }, headers: { cookie: pk } });
    assert.equal(v.status, 401);
  });

  await t.test('encerrar os outros alcança sessão antiga que nem apareceu na lista', async () => {
    const corpo = Buffer.from(JSON.stringify({ exp: Date.now() + 20 * 86400_000 })).toString('base64url');
    const antiga = 'mg_session=' + corpo + '.' + sign(corpo, process.env.SESSION_SECRET!);
    const eu = await entrar();
    const meuFace = await comFace(eu, MAC);
    assert.equal((await call(aparelhos, 'POST', { body: { outros: true }, headers: { cookie: eu + '; ' + meuFace } })).status, 200);
    assert.equal(await abre(antiga), 401);
    assert.equal(await abre(eu), 200);
    assert.equal(await faceAtivo(meuFace), true);
    await new Promise((ok) => setTimeout(ok, 5));
    const nova = await entrar(IPHONE);
    assert.equal(await abre(nova, IPHONE), 200, 'um login depois do corte vale');
  });

  await t.test('sessão antiga continua valendo e aparece na lista ao ser usada', async () => {
    const corpo = Buffer.from(JSON.stringify({ exp: Date.now() + 86400_000 })).toString('base64url');
    const antiga = 'mg_session=' + corpo + '.' + sign(corpo, process.env.SESSION_SECRET!);
    assert.equal(await abre(antiga, IPHONE), 200);
    assert.equal((await lista(antiga))[0]!.nome, 'iPhone · Safari');
  });

  await t.test('sair encerra no servidor: o cookie copiado não serve mais', async () => {
    const c = await entrar();
    assert.equal(await abre(c), 200);
    await call(logout, 'POST', { headers: { cookie: c } });
    assert.equal(await abre(c), 401);
  });

  await t.test('não aceita pedido de outro site, id estranho nem encerrar a si mesmo', async () => {
    const c = await entrar();
    await abre(c);
    const eu = (await lista(c))[0]!.id;
    assert.equal((await call(aparelhos, 'POST', { body: { outros: true }, headers: { cookie: c, origin: 'https://golpe.test' } })).status, 403);
    for (const id of [eu, 'corte', '../x', '']) assert.equal((await call(aparelhos, 'POST', { body: { id }, headers: { cookie: c } })).status, 400);
    assert.equal((await call(aparelhos, 'POST', { body: { id: 'a'.repeat(22) }, headers: { cookie: c } })).status, 404);
  });
});
