import test from 'node:test';
import assert from 'node:assert/strict';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { domainFor, iconUrl } = require('../public/servicos.js');

test('reconhece serviços pela descrição do banco', () => {
  assert.equal(domainFor('NETFLIX.COM'), 'netflix.com');
  assert.equal(domainFor('Spotify'), 'spotify.com');
  assert.equal(domainFor('GOOGLE ONE'), 'one.google.com');
  assert.equal(domainFor('DM *IFOOD'), 'ifood.com.br');
  assert.equal(domainFor('Pix enviado Uber do Brasil'), 'uber.com');
  assert.equal(domainFor('Claro plano celular'), 'claro.com.br');
  assert.equal(domainFor('iCloud'), 'icloud.com');
});

test('descrição desconhecida não vira domínio', () => {
  assert.equal(domainFor('Clínica veterinária'), null);
  assert.equal(domainFor(''), null);
  assert.equal(domainFor(null), null);
  assert.equal(domainFor('Maxima padaria'), null);
});

test('endereço do ícone só leva o domínio e recusa lixo', () => {
  const u = iconUrl('netflix.com');
  assert.match(u, /^https:\/\/t3\.gstatic\.com\/faviconV2\?/);
  assert.match(u, /url=https%3A%2F%2Fnetflix\.com$/);
  assert.equal(iconUrl('javascript:alert(1)'), null);
  assert.equal(iconUrl('a b.com'), null);
  assert.equal(iconUrl(null), null);
});
