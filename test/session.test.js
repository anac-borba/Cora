'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

process.env.APP_PASSWORD = 'senha-de-teste';
process.env.SESSION_SECRET = 'x'.repeat(40);
const { createToken, isAuthed, parseCookies, sign, configOk, COOKIE } = require('../lib/session');
const { sameOrigin } = require('../lib/http');

const reqWith = (cookie) => ({ headers: { cookie } });

test('sessão: token válido autentica', () => {
  const token = createToken(process.env.SESSION_SECRET);
  assert.equal(isAuthed(reqWith(COOKIE + '=' + token)), true);
});

test('sessão: token adulterado ou assinado com outra chave é recusado', () => {
  const token = createToken(process.env.SESSION_SECRET);
  const [payload, sig] = token.split('.');
  assert.equal(isAuthed(reqWith(COOKIE + '=' + payload + '.' + sig.slice(0, -2) + 'AA')), false);
  assert.equal(isAuthed(reqWith(COOKIE + '=' + createToken('y'.repeat(40)))), false);
  assert.equal(isAuthed(reqWith(COOKIE + '=lixo')), false);
  assert.equal(isAuthed(reqWith('')), false);
});

test('sessão: token expirado é recusado', () => {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() - 1000 })).toString('base64url');
  const token = payload + '.' + sign(payload, process.env.SESSION_SECRET);
  assert.equal(isAuthed(reqWith(COOKIE + '=' + token)), false);
});

test('configuração exige senha e segredo longos', () => {
  assert.equal(configOk().ok, true);
  const old = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = 'curto';
  assert.equal(configOk().ok, false);
  assert.equal(isAuthed(reqWith(COOKIE + '=' + createToken(old))), false);
  process.env.SESSION_SECRET = old;
});

test('parseCookies ignora cookies quebrados', () => {
  assert.deepEqual(parseCookies('a=1; b=%E0%A4%A; c=3'), { a: '1', c: '3' });
});

test('sameOrigin: aceita o mesmo site e recusa outro', () => {
  assert.equal(sameOrigin({ headers: { host: 'app.vercel.app', origin: 'https://app.vercel.app' } }), true);
  assert.equal(sameOrigin({ headers: { host: 'app.vercel.app', origin: 'https://malvado.com' } }), false);
});
