import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const { domainFor, known, brand, glyph, GLYPHS, nameFor, iconUrl } = require('../public/servicos.js');

test('reconhece serviços pela descrição do banco', () => {
  for (const [d, n] of [['NETFLIX.COM', 'Netflix'], ['Spotify', 'Spotify'], ['GOOGLE ONE', 'Google One'], ['DM *IFOOD', 'iFood'], ['Pix enviado Uber do Brasil', 'Uber'], ['UBER EATS', 'Uber Eats'], ['Claro plano celular', 'Claro'], ['iCloud', 'iCloud'], ['MERCADOPAGO*LOJA', 'Mercado Pago'], ['CLAUDE.AI SUBSCRIPTION', 'Claude']]) assert.equal(nameFor(d), n);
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

test('reconhece as descrições bagunçadas que o banco manda', () => {
  assert.equal(domainFor('PETLOVE SAUD*Petlove SSAO PAULOBRA'), 'petlove.com.br');
  assert.equal(nameFor('PETLOVE SAUD*Petlove SSAO PAULOBRA'), 'Petlove');
  assert.equal(nameFor('EBN*SPOTIFYCURITIBABRA'), 'Spotify');
});

test('nome limpo: tira prefixo de maquininha e não grita em maiúsculas', () => {
  assert.equal(nameFor('DM *LIVRARIA DO ZE'), 'Livraria Do Ze');
  assert.equal(nameFor('Clínica veterinária'), 'Clínica veterinária');
  assert.equal(nameFor(''), '');
  assert.equal(nameFor(null), '');
});

test('reconhece Linq e Vivo', () => {
  assert.equal(domainFor('LINQ TELECOMUNICACOES LTDA'), 'linq.net.br');
  assert.equal(nameFor('LINQ TELECOMUNICACOES LTDA'), 'Linq');
  assert.equal(domainFor('VIVO FIBRA'), 'vivo.com.br');
  assert.equal(domainFor('TELEFONICA BRASIL SA'), 'vivo.com.br');
});

test('ícone: marca local existe no projeto e a externa tem endereço', () => {
  for (const d of ['Netflix', 'Claude', 'Nubank', 'Steam', 'Mercado Pago']) {
    const b = brand(d);
    assert.ok(fs.existsSync(path.join(__dirname, '../public', b.src)), d);
  }
  const src = fs.readFileSync(path.join(__dirname, '../public/servicos.js'), 'utf8');
  for (const m of src.matchAll(/\{ s: '([a-z]+)' \}/g)) assert.ok(fs.existsSync(path.join(__dirname, '../public/marcas', m[1] + '.svg')), m[1]);
  assert.equal(brand('Petlove').mode, 'mono');
  assert.match(brand('Cinemark').src, /^https:\/\/t3\.gstatic\.com/);
  assert.equal(brand('Mercado Bairro'), null);
});

test('sem marca, o desenho vem da palavra e depois da categoria', () => {
  assert.equal(glyph('Padaria Pão Quente', 'Alimentação'), GLYPHS.bread);
  assert.equal(glyph('LOJA 4471', 'Transporte'), GLYPHS.car);
  assert.equal(glyph('Pix enviado João', null), GLYPHS.pix);
  assert.equal(glyph('LOJA 4471', null), GLYPHS.tag);
  assert.equal(known('LOJA 4471'), false);
});
