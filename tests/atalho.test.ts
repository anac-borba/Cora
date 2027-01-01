import { test } from 'node:test';
import assert from 'node:assert/strict';
import lancar from '../api/lancar';
import login from '../api/login';
import store from '../api/store';
import { MAX_HORA } from '../lib/atalho';
import { call, cookiePair, PASSWORD, setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';

test('atalho do iPhone e cópias diárias com Redis', { skip: !temRedis }, async (t) => {
  setEnv();
  const r = await ligarRedis();
  t.after(() => r.desligar());
  const cookie = cookiePair(await call(login, 'POST', { body: { password: PASSWORD } }));
  const mandar = (body: object, headers = {}) => call(lancar, 'POST', { body, headers });
  const ler = async (q = '') => (await call(store, 'GET', { url: '/api/store' + q, headers: { cookie } })).json;
  let chave = '';

  await t.test('criar a chave pede sessão e o mesmo site, e ela fica só como resumo', async () => {
    assert.equal((await mandar({ acao: 'ligar' })).status, 401);
    assert.equal((await mandar({ acao: 'ligar' }, { cookie, origin: 'https://mau.com' })).status, 403);
    chave = (await mandar({ acao: 'ligar' }, { cookie })).json.chave;
    assert.ok(chave.length >= 32 && !String(await r.mandar('GET', 'cora:atalho')).includes(chave));
  });

  await t.test('a chave só acrescenta: soma ao que já existe e a resposta não traz dados', async () => {
    await call(store, 'PUT', { headers: { cookie }, body: { store: { budget: 777, manual: [{ id: 'a', date: '2027-01-01', desc: 'Antes', amount: 1, method: 'Pix', kind: 'expense' }] } } });
    const s = await mandar({ chave, texto: '30 na padaria, no Pix' }, { origin: '' });
    assert.equal(s.json.resposta.replace(/\s/g, ' '), 'Anotado: Padaria, R$ 30,00.');
    assert.equal((await mandar({ chave, valor: 'R$ 1.234,50', loja: 'Uber' })).status, 200);
    const g = (await ler()).store;
    assert.deepEqual([g.budget, g.manual.map((m: { desc: string; amount: number; method: string; category?: string }) => [m.desc, m.amount, m.method, m.category])], [777, [['Antes', 1, 'Pix', undefined], ['Padaria', 30, 'Pix', 'Alimentação'], ['Uber', 1234.5, 'Cartão', 'Transporte']]]);
    assert.equal((await mandar({ chave, texto: 'oi' })).status, 422);
    assert.equal((await call(store, 'GET', { headers: { authorization: 'Bearer ' + chave } })).status, 401, 'a chave não abre o app');
  });

  await t.test('chave errada é recusada, trava depois de 10 erros e não trava a senha', async () => {
    const ip = { 'x-forwarded-for': '10.9.9.9' };
    for (let i = 0; i < 10; i++) assert.equal((await mandar({ chave: 'errada', texto: '1 x' }, ip)).status, 401);
    assert.equal((await mandar({ chave, texto: '30 na padaria' }, ip)).status, 429);
    assert.equal((await call(login, 'POST', { headers: ip, body: { password: PASSWORD } })).status, 200);
  });

  await t.test('há limite por hora, e desligar invalida a chave', async () => {
    let ultimo = 200;
    for (let i = 0; i < MAX_HORA; i++) ultimo = (await mandar({ chave, texto: '1 na padaria' })).status;
    assert.equal(ultimo, 429);
    await mandar({ acao: 'desligar' }, { cookie });
    assert.equal((await mandar({ chave, texto: '30 na padaria' })).status, 401);
  });

  await t.test('a primeira gravação do dia guarda como estava antes', async () => {
    const { store: s, rev } = await ler();
    await call(store, 'PUT', { headers: { cookie }, body: { rev, store: { ...s, budget: 1 } } });
    await call(store, 'PUT', { headers: { cookie }, body: { rev: String(Number(rev) + 1), store: { ...s, budget: 2 } } });
    const { dias } = await ler('?copias=1');
    assert.equal(dias.length, 1);
    assert.equal((await ler('?copia=' + dias[0])).store.budget, 777);
    assert.equal((await call(store, 'GET', { url: '/api/store?copias=1' })).status, 401);
    assert.ok(!String(await r.mandar('GET', 'meus-gastos:store:dia:' + dias[0])).includes('budget'), 'a cópia fica trancada');
  });
});
