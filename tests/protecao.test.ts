import test from 'node:test';
import assert from 'node:assert/strict';
import aparelhos from '../api/aparelhos';
import codigo from '../api/codigo';
import data from '../api/data';
import login from '../api/login';
import logo from '../api/logo';
import logout from '../api/logout';
import store from '../api/store';
import { INATIVO_MS } from '../lib/acesso';
import { cifrar, decifrar } from '../lib/cifra';
import { base32, codigoEm, passoCerto, passoDe } from '../lib/codigo';
import { geralPreso, MAX_GERAL } from '../lib/ratelimit';
import { call, cookiePair, PASSWORD, setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';

const entrar = (extra = {}, ip = '10.0.0.1') => call(login, 'POST', { body: { password: PASSWORD, ...extra }, headers: { 'x-forwarded-for': ip } });
const abre = async (cookie: string) => (await call(data, 'GET', { headers: { cookie } })).status;

test('código: bate com os vetores da RFC 6238 e aceita só um passo de diferença', () => {
  const s = base32(Buffer.from('12345678901234567890'));
  for (const [t, c] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [20000000000, '353130']] as const) assert.equal(codigoEm(s, passoDe(t * 1000)), c);
  assert.notEqual(passoCerto(s, '287082', 89_000), null);
  assert.equal(passoCerto(s, '287082', 150_000), null);
  assert.equal(passoCerto(s, '28708', 59_000), null);
});

test('cifra: abre com o segredo anterior, e não com outro uso, outro segredo ou texto alterado', () => {
  setEnv();
  const t = cifrar('{"a":1}', 'store');
  assert.ok(!t.includes('"a"'));
  assert.equal(decifrar(t, 'store'), '{"a":1}');
  assert.throws(() => decifrar(t, 'codigo'));
  assert.throws(() => decifrar(t.slice(0, -2) + (t.endsWith('AA') ? 'BB' : 'AA'), 'store'));
  process.env.SESSION_SECRET = 'y'.repeat(48);
  assert.throws(() => decifrar(t, 'store'));
  process.env.SESSION_SECRET_ANTERIOR = 'x'.repeat(48);
  assert.equal(decifrar(t, 'store'), '{"a":1}');
  delete process.env.SESSION_SECRET_ANTERIOR;
  setEnv();
});

test('logo: exige sessão, recusa endereço estranho e só devolve imagem', async () => {
  setEnv();
  const cookie = cookiePair(await entrar()), original = globalThis.fetch, foi: string[] = [];
  let tipo = 'image/png';
  globalThis.fetch = (async (u: string) => { foi.push(String(u)); return new Response('x', { headers: { 'content-type': tipo } }); }) as typeof fetch;
  try {
    assert.equal((await call(logo, 'GET', { url: '/api/logo?d=petz.com.br' })).status, 401);
    for (const d of ['127.0.0.1', 'a b.com', 'x.com/../y', 'x.com%26url=z', '']) assert.equal((await call(logo, 'GET', { url: '/api/logo?d=' + d, headers: { cookie } })).status, 400, d);
    assert.equal(foi.length, 0);
    tipo = 'image/svg+xml';
    assert.equal((await call(logo, 'GET', { url: '/api/logo?d=petz.com.br', headers: { cookie } })).status, 404);
    assert.ok(foi.every((u) => u.startsWith('https://t3.gstatic.com/faviconV2?')));
  } finally { globalThis.fetch = original; }
});

test('com Redis', { skip: !temRedis }, async (t) => {
  setEnv();
  const r = await ligarRedis(6397);
  const agora = Date.now;
  t.after(() => { Date.now = agora; r.desligar(); });

  await t.test('metas e lançamentos ficam ilegíveis no banco, e o que era texto é trancado na leitura', async () => {
    const cookie = cookiePair(await entrar()), headers = { cookie };
    await r.mandar('SET', 'meus-gastos:store:v1', '{"budget":777}');
    assert.equal((await call(store, 'GET', { headers })).json.store.budget, 777);
    assert.ok(!String(await r.mandar('GET', 'meus-gastos:store:v1')).includes('777'));
    assert.equal((await call(store, 'GET', { headers })).json.store.budget, 777);
    const g = await call(store, 'PUT', { headers, body: { store: { budget: 888 }, rev: null } });
    assert.equal(g.status, 409);
    assert.equal(g.json.store.budget, 777);
    await r.mandar('SET', 'meus-gastos:store:v1', 'v1.' + 'A'.repeat(60));
    assert.equal((await call(store, 'GET', { headers })).status, 502, 'sem a chave certa, avisa em vez de fingir que está vazio');
  });

  await t.test('sessão parada deixa de valer, mesmo com o cookie', async () => {
    const cookie = cookiePair(await entrar());
    assert.equal(await abre(cookie), 200);
    const t0 = agora();
    Date.now = () => t0 + INATIVO_MS - 60_000;
    assert.equal(await abre(cookie), 200, 'o uso renova o prazo');
    Date.now = () => t0 + INATIVO_MS + 60_000;
    assert.equal(await abre(cookie), 200);
    Date.now = () => t0 + 3 * INATIVO_MS;
    assert.equal(await abre(cookie), 401);
    Date.now = agora;
  });

  await t.test('travar encerra na hora e o aparelho continua na lista', async () => {
    const a = cookiePair(await entrar()), b = cookiePair(await entrar());
    await abre(a); await abre(b);
    const antes = (await call(aparelhos, 'GET', { headers: { cookie: b } })).json.aparelhos.length;
    await call(logout, 'POST', { headers: { cookie: a }, body: { travar: true } });
    assert.equal(await abre(a), 401);
    assert.equal((await call(aparelhos, 'GET', { headers: { cookie: b } })).json.aparelhos.length, antes);
  });

  await t.test('código: liga, passa a ser exigido, vale uma vez e desliga', async () => {
    const headers = { cookie: cookiePair(await entrar()), 'x-forwarded-for': '10.1.0.1' };
    const pede = (body: object) => call(codigo, 'POST', { headers, body });
    assert.deepEqual((await call(codigo, 'GET', { headers })).json, { disponivel: true, ligado: false });
    assert.equal((await pede({ acao: 'novo', senha: 'errada' })).status, 403);
    const n = (await pede({ acao: 'novo', senha: PASSWORD })).json;
    const c = (d: number) => codigoEm(n.segredo, passoDe(Date.now()) + d);
    assert.equal((await entrar()).status, 200, 'antes de confirmar, nada muda');
    assert.equal((await pede({ acao: 'ligar', token: n.token, codigo: c(9) })).status, 403);
    assert.equal((await pede({ acao: 'ligar', token: n.token, codigo: c(-1) })).status, 200);
    assert.ok(!String(await r.mandar('GET', 'cora:codigo')).includes(n.segredo));
    assert.equal((await entrar()).json.error, 'codigo');
    assert.equal((await entrar({ codigo: c(9) })).json.error, 'codigo_errado');
    const certo = c(0);
    assert.equal((await entrar({ codigo: certo })).status, 200);
    assert.equal((await entrar({ codigo: certo })).json.error, 'codigo_errado', 'o mesmo código não serve duas vezes');
    assert.equal((await pede({ acao: 'desligar', senha: PASSWORD, codigo: '000' })).status, 403);
    process.env.CODIGO_DESLIGADO = '1';
    assert.equal((await entrar()).status, 200, 'saída de emergência pela Vercel');
    delete process.env.CODIGO_DESLIGADO;
    const url = process.env.KV_REST_API_URL;
    process.env.KV_REST_API_URL = 'http://127.0.0.1:1';
    assert.equal((await entrar()).status, 503, 'sem saber se está ligado, não deixa entrar só com a senha');
    process.env.KV_REST_API_URL = url;
    assert.equal((await pede({ acao: 'desligar', senha: PASSWORD, codigo: c(1) })).status, 200);
    assert.equal((await entrar()).status, 200);
  });

  await t.test('erros de endereços diferentes somam e bloqueiam a senha', async () => {
    for (let i = 0; i < MAX_GERAL && !(await geralPreso()); i++) await call(login, 'POST', { body: { password: 'errada' }, headers: { 'x-forwarded-for': '10.2.0.' + i } });
    assert.ok((await geralPreso()) > 3000);
    assert.equal((await entrar({}, '10.3.0.1')).status, 429);
  });
});
