import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import login from '../api/login';
import logout from '../api/logout';
import data from '../api/data';
import store from '../api/store';
import webauthn from '../api/webauthn';
import { createToken, sign, verifyToken } from '../lib/session';
import { FakeDevice, PASSWORD, call, cookiePair, setEnv } from './helpers';

beforeEach(setEnv);
const SECRET = 'x'.repeat(48);
const session = () => 'mg_session=' + createToken(SECRET);

test('sessão: aceita a válida e recusa adulterada, vencida ou de outro segredo', () => {
  const tok = createToken(SECRET);
  assert.equal(verifyToken(tok, SECRET), true);
  assert.equal(verifyToken(tok, 'y'.repeat(48)), false);
  assert.equal(verifyToken('A' + tok.slice(1), SECRET), false);
  assert.equal(verifyToken(tok + '.x', SECRET), false);
  const old = Buffer.from(JSON.stringify({ exp: Date.now() - 1 })).toString('base64url');
  assert.equal(verifyToken(old + '.' + sign(old, SECRET), SECRET), false);
});

test('login: senha certa cria cookie protegido que abre os dados', async () => {
  const r = await call(login, 'POST', { body: { password: PASSWORD } });
  assert.equal(r.status, 200);
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(r.cookies[0]!.includes(flag), flag);
  const d = await call(data, 'GET', { headers: { cookie: cookiePair(r) } });
  assert.equal(d.status, 200);
  assert.equal(d.json.meta.demo, true);
  assert.equal(d.headers['cache-control'], 'no-store');
});

test('login: bloqueia o IP depois de 5 erros, até com a senha certa', async () => {
  const headers = { 'x-forwarded-for': '10.9.9.9' };
  for (let i = 0; i < 5; i++) assert.equal((await call(login, 'POST', { body: { password: 'errada' }, headers })).status, 401);
  assert.equal((await call(login, 'POST', { body: { password: PASSWORD }, headers })).status, 429);
});

test('recusa pedidos vindos de outro site', async () => {
  const headers = { origin: 'https://golpe.test' };
  assert.equal((await call(login, 'POST', { body: { password: PASSWORD }, headers })).status, 403);
  assert.equal((await call(logout, 'POST', { headers })).status, 403);
});

test('sem sessão ninguém lê dados nem lançamentos', async () => {
  assert.equal((await call(data, 'GET')).status, 401);
  assert.equal((await call(store, 'GET')).status, 401);
  assert.equal((await call(webauthn, 'POST', { body: { step: 'reg-options' } })).status, 401);
});

test('configuração fraca impede o app de abrir', async () => {
  process.env.SESSION_SECRET = 'curto';
  const r = await call(login, 'POST', { body: { password: PASSWORD } });
  assert.equal(r.status, 500);
  assert.equal(r.json.error, 'config');
});

async function enrolled() {
  const d = new FakeDevice();
  const o = await call(webauthn, 'POST', { body: { step: 'reg-options' }, headers: { cookie: session() } });
  const r = await call(webauthn, 'POST', { body: { step: 'reg-verify', token: o.json.token, ...d.register(o.json.publicKey.challenge) }, headers: { cookie: session() } });
  assert.equal(r.status, 200);
  return { d, cookie: cookiePair(r) };
}

test('Face ID: cadastro e login completos, com desafio de uso único', async () => {
  const { d, cookie } = await enrolled();
  const o = await call(webauthn, 'POST', { body: { step: 'auth-options' }, headers: { cookie } });
  const body = { step: 'auth-verify', token: o.json.token, ...d.assert(o.json.publicKey.challenge) };
  const ok = await call(webauthn, 'POST', { body, headers: { cookie } });
  assert.equal(ok.status, 200);
  assert.equal((await call(data, 'GET', { headers: { cookie: cookiePair(ok) } })).status, 200);
  assert.equal((await call(webauthn, 'POST', { body, headers: { cookie } })).status, 401, 'repetir a mesma resposta não pode funcionar');
});

// Regressão: o token do desafio é entregue antes da biometria e tinha o mesmo formato
// da sessão. Quem estivesse com o aparelho podia usá-lo como login e pular o Face ID.
test('Face ID: o token do desafio não serve como sessão', async () => {
  const { cookie } = await enrolled();
  const o = await call(webauthn, 'POST', { body: { step: 'auth-options' }, headers: { cookie } });
  assert.equal((await call(data, 'GET', { headers: { cookie: 'mg_session=' + o.json.token } })).status, 401);
});

test('Face ID: chave pública forjada no cookie é ignorada', async () => {
  const p = Buffer.from(JSON.stringify({ id: 'x', jwk: {} })).toString('base64url');
  const r = await call(webauthn, 'GET', { headers: { cookie: 'mg_pk=' + p + '.' + crypto.randomBytes(32).toString('base64url') } });
  assert.equal(r.json.enabled, false);
});
