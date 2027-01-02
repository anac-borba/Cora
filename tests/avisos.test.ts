import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import login from '../api/login';
import avisos from '../api/avisos';
import lembrar from '../api/lembrar';
import logout from '../api/logout';
import store from '../api/store';
import { lembretes } from '../lib/lembretes';
import { inscricaoOk, trancar } from '../lib/push';
import type { AppData, Tx } from '../lib/types';
import { call, cookiePair, PASSWORD, setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';

const b64 = (s: string): Buffer => Buffer.from(s, 'base64url');
class Celular {
  private e = crypto.createECDH('prime256v1');
  private auth = crypto.randomBytes(16);
  readonly recebidos: Array<{ titulo: string; texto: string; tag: string }> = [];
  constructor(readonly endpoint: string) { this.e.generateKeys(); }
  get sub() { return { endpoint: this.endpoint, keys: { p256dh: this.e.getPublicKey().toString('base64url'), auth: this.auth.toString('base64url') } }; }
  abrir(b: Buffer): void {
    const h = (ikm: Buffer, sal: Buffer, info: Buffer | string, n: number) => Buffer.from(crypto.hkdfSync('sha256', ikm, sal, info, n));
    const sal = b.subarray(0, 16), deles = b.subarray(21, 86), ikm = h(this.e.computeSecret(deles), this.auth, Buffer.concat([Buffer.from('WebPush: info\0'), this.e.getPublicKey(), deles]), 32);
    const d = crypto.createDecipheriv('aes-128-gcm', h(ikm, sal, 'Content-Encoding: aes128gcm\0', 16), h(ikm, sal, 'Content-Encoding: nonce\0', 12));
    d.setAuthTag(b.subarray(-16));
    const t = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]);
    assert.equal(t[t.length - 1], 2);
    this.recebidos.push(JSON.parse(t.subarray(0, -1).toString()));
  }
}

test('push: a cifra bate com o exemplo oficial da RFC 8291', () => {
  const saida = trancar('When I grow up, I want to be a watermelon', {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg'
  }, { privada: b64('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), sal: b64('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(saida.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('push: só aceita endereço dos serviços de push dos navegadores', () => {
  const { keys } = new Celular('').sub;
  assert.ok(inscricaoOk({ endpoint: 'https://web.push.apple.com/abc', keys }));
  for (const endpoint of ['http://web.push.apple.com/a', 'https://web.push.apple.com.mau.com/a', 'https://mauapple.com/a', 'https://127.0.0.1/a', 'https://web.push.apple.com:8443/a']) assert.ok(!inscricaoOk({ endpoint, keys }), endpoint);
  assert.ok(!inscricaoOk({ endpoint: 'https://web.push.apple.com/a', keys: { p256dh: 'x', auth: 'y' } }));
});

const tx = (date: string, desc: string, amount: number, o: Partial<Tx> = {}): Tx => ({ id: date + desc, account: 'card', date, desc, amount, dir: 'out', method: 'Cartão', category: 'Assinaturas', kind: 'expense', key: desc.toLowerCase(), status: 'POSTED', inst: null, purchaseDate: null, ...o }) as Tx;
const dados = (transactions: Tx[]): AppData => ({ meta: { demo: false, generatedAt: '', consentExpiresAt: null, itemUpdatedAt: null }, accounts: [], transactions, investments: [] });
const mensal = (dia: string, meses: string[], v = 44.9): Tx[] => meses.map((m) => tx(m + '-' + dia, 'Netflix', v));

test('lembretes: conta que vence amanhã, na virada do mês e no fim de mês curto', () => {
  const ids = (l: Tx[], hoje: string, s = {}) => lembretes(dados(l), { budget: 99999, ...s }, hoje).map((x) => x.id);
  const l = mensal('28', ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(ids(l, '2026-12-27'), ['conta:2026-12-28']);
  assert.deepEqual(ids(l, '2026-12-26'), []);
  assert.deepEqual(ids([...l, tx('2026-12-24', 'Netflix', 44.9)], '2026-12-27'), ['semana:2026-12-26'], 'já paga neste mês; no domingo, só o resumo da semana');
  assert.deepEqual(ids(mensal('01', ['2026-10', '2026-11', '2026-12']), '2026-12-31'), ['conta:2027-01-01']);
  assert.deepEqual(ids(mensal('31', ['2026-10', '2026-12', '2027-01']), '2027-02-27'), ['conta:2027-02-28']);
  assert.deepEqual(ids(l, '2026-12-27', { fixedHidden: { netflix: true } }), []);
});

test('lembretes: assinatura que subiu e orçamento em 80% e 100%', () => {
  const l = [...mensal('05', ['2026-09', '2026-10', '2026-11']), tx('2026-12-05', 'Netflix', 59.9)];
  const [r] = lembretes(dados(l), { budget: 99999 }, '2026-12-10');
  assert.equal(r!.titulo.pt, 'Netflix subiu 33%');
  assert.deepEqual(lembretes(dados(l), { budget: 99999 }, '2027-01-10'), []);
  const de = (v: number) => lembretes(dados([tx('2026-12-02', 'Mercado', v)]), { budget: 1000 }, '2026-12-10').map((x) => x.id);
  assert.deepEqual([de(799), de(800), de(1000)], [[], ['orcamento:2026-12:80'], ['orcamento:2026-12:100']]);
});

test('avisos de ponta a ponta com Redis', { skip: !temRedis && 'redis-server não instalado' }, async (t) => {
  setEnv();
  const original = globalThis.fetch, agora = Date.now, envios: Array<{ url: string; h: Record<string, string> }> = [];
  const iphone = new Celular('https://web.push.apple.com/iphone'), velho = new Celular('https://web.push.apple.com/velho');
  let morto = false, caiu = false;
  globalThis.fetch = (async (u: string, i: { headers: Record<string, string>; body: Uint8Array }) => {
    if (u.startsWith('https://web.push.apple.com/')) {
      envios.push({ url: u, h: i.headers });
      if (morto) return new Response('', { status: 410 });
      (u === iphone.endpoint ? iphone : velho).abrir(Buffer.from(i.body));
      return new Response('', { status: 201 });
    }
    const p = new URL(u).pathname;
    if (caiu) return new Response('{}', { status: 400 });
    if (p === '/auth') return Response.json({ apiKey: 'k' });
    if (p.startsWith('/items/')) return Response.json({ connector: { name: 'Itaú' } });
    if (p === '/accounts') return Response.json({ results: [{ id: 'c1', type: 'CREDIT', name: 'Cartão', balance: 0 }] });
    if (p.includes('transactions')) return Response.json({ results: ['2026-09', '2026-10', '2026-11'].map((m) => ({ id: m, description: 'NETFLIX', amount: 44.9, type: 'DEBIT', date: m + '-28T15:00:00.000Z' })), totalPages: 1 });
    return Response.json({ results: [] });
  }) as unknown as typeof fetch;
  const r = await ligarRedis();
  Object.assign(process.env, { DEMO: '', PLUGGY_CLIENT_ID: 'a', PLUGGY_CLIENT_SECRET: 'b', PLUGGY_ITEM_IDS: 'i' });
  t.after(() => { Date.now = agora; r.desligar(); globalThis.fetch = original; for (const k of ['PLUGGY_CLIENT_ID', 'PLUGGY_CLIENT_SECRET', 'PLUGGY_ITEM_IDS', 'CRON_SECRET']) delete process.env[k]; });
  const as = (iso: string) => { const n = Date.parse(iso); Date.now = () => n; };
  const entrar = async () => cookiePair(await call(login, 'POST', { body: { password: PASSWORD } }));
  const ligar = (cookie: string, c: Celular, o = {}) => call(avisos, 'POST', { headers: { cookie }, body: { acao: 'ligar', sub: c.sub, lingua: 'pt', ...o } });
  const rodar = async (headers: Record<string, string> = {}) => { await r.mandar('DEL', 'cora:avisos:tentativa'); return (await call(lembrar, 'GET', { headers })).status; };

  as('2026-12-27T03:30:00-03:00');
  const cookie = await entrar();
  await t.test('pede sessão, e ligar manda uma confirmação que só o aparelho abre', async () => {
    assert.equal((await call(avisos, 'GET')).status, 401);
    assert.equal(b64((await call(avisos, 'GET', { headers: { cookie } })).json.chave).length, 65);
    assert.equal((await ligar(cookie, new Celular('https://exemplo.com/x'))).status, 400);
    assert.equal((await call(avisos, 'POST', { headers: { cookie, origin: 'https://mau.com' }, body: {} })).status, 403);
    assert.equal((await ligar(cookie, iphone, { novo: true })).status, 200);
    assert.equal(iphone.recebidos.pop()!.titulo, 'Avisos ligados');
    const [, jwt] = /t=([^,]+), k=/.exec(envios[0]!.h.Authorization!)!, partes = jwt!.split('.');
    assert.equal(JSON.parse(b64(partes[1]!).toString()).aud, 'https://web.push.apple.com');
    const k = b64(/k=(.+)$/.exec(envios[0]!.h.Authorization!)![1]!);
    const chave = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: k.subarray(1, 33).toString('base64url'), y: k.subarray(33).toString('base64url') } });
    assert.ok(crypto.verify('sha256', Buffer.from(partes[0] + '.' + partes[1]), { key: chave, dsaEncoding: 'ieee-p1363' }, b64(partes[2]!)));
    assert.ok(!JSON.stringify(await r.mandar('HGETALL', 'cora:avisos')).includes('apple.com'), 'a inscrição fica trancada no banco');
  });
  await t.test('de madrugada não avisa; de manhã avisa uma vez só', async () => {
    await call(store, 'PUT', { headers: { cookie }, body: { store: { budget: 99999 }, rev: null } });
    assert.equal(await rodar(), 200);
    assert.equal(iphone.recebidos.length, 0);
    as('2026-12-27T09:10:00-03:00');
    caiu = true;
    assert.equal(await rodar(), 502, 'banco fora do ar não gasta o aviso do dia');
    caiu = false;
    await rodar(); await rodar();
    assert.deepEqual(iphone.recebidos.map((x) => [x.titulo, x.texto.replace(/\s/g, ' ')]), [['Netflix vence amanhã', 'R$ 44,90']]);
  });
  await t.test('com CRON_SECRET, só a Vercel chama', async () => {
    process.env.CRON_SECRET = 'segredo-do-cron';
    assert.equal(await rodar(), 401);
    assert.equal(await rodar({ authorization: 'Bearer segredo-do-cron' }), 200);
  });
  await t.test('quem saiu não recebe, e inscrição cancelada é apagada', async () => {
    const outro = await entrar();
    await ligar(outro, velho);
    await call(logout, 'POST', { headers: { cookie: outro } });
    await r.mandar('DEL', 'cora:avisos:dia:2026-12-27');
    for (const k of await r.mandar('KEYS', 'cora:avisos:foi:*') as string[]) await r.mandar('DEL', k);
    morto = true;
    assert.equal(await rodar({ authorization: 'Bearer segredo-do-cron' }), 200);
    assert.equal(velho.recebidos.length, 0);
    assert.equal(await r.mandar('HLEN', 'cora:avisos'), 0);
    assert.deepEqual(await r.mandar('KEYS', 'cora:avisos:foi:*'), [], 'se ninguém recebeu, tenta de novo depois');
  });
});
