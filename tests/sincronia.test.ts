import { test } from 'node:test';
import assert from 'node:assert/strict';
import login from '../api/login';
import store from '../api/store';
import { call, cookiePair, PASSWORD, setEnv } from './helpers';
import { ligarRedis, temRedis } from './redis';
const A = require('../front/armazenamento');
const { juntar, Nuvem } = require('../front/sincronia');

const gasto = (id: string, amount = 10) => ({ id, date: '2026-12-20', desc: 'Gasto ' + id, amount, method: 'Pix', kind: 'expense' });
const meta = (id: string, o = {}) => ({ id, name: id, target: 100, saved: 0, monthly: 10, ...o });

test('juntar: cada aparelho mexeu numa coisa e as duas ficam', () => {
  const base = A.limpar({ manual: [gasto('a')], rules: { uber: 'Transporte' }, budget: 1000 });
  const r = juntar(base, { ...base, manual: [gasto('a'), gasto('b')], budget: 1200 }, { ...base, manual: [gasto('a'), gasto('c')], rules: { uber: 'Transporte', petz: 'Gatos' } });
  assert.deepEqual(r.manual.map((m: { id: string }) => m.id).sort(), ['a', 'b', 'c']);
  assert.equal(r.budget, 1200);
  assert.deepEqual(r.rules, { uber: 'Transporte', petz: 'Gatos' });
});

test('juntar: apagar vale, e apagar contra editar mantém o editado', () => {
  const base = [gasto('a'), gasto('b')];
  assert.deepEqual(juntar(base, [gasto('b')], [gasto('a'), gasto('b'), gasto('c')]).map((x: { id: string }) => x.id), ['b', 'c']);
  assert.deepEqual(juntar(base, [gasto('b')], [gasto('a', 99), gasto('b')]).map((x: { amount: number }) => x.amount).sort(), [10, 99]);
  assert.deepEqual(juntar({ x: '1', y: '2' }, { y: '2' }, { x: '1', y: '3' }), { y: '3' });
});

test('juntar: na mesma meta, campos diferentes se somam; no mesmo campo vale o daqui', () => {
  const [m] = juntar([meta('v')], [meta('v', { saved: 50, name: 'meu' })], [meta('v', { monthly: 30, name: 'deles' })]);
  assert.deepEqual([m.saved, m.monthly, m.name], [50, 30, 'meu']);
});

test('juntar: a ordem das categorias trocada aqui é mantida', () => {
  const c = (id: string) => ({ id, name: id, color: '#000000' });
  assert.deepEqual(juntar([c('a'), c('b')], [c('b'), c('a')], [c('a'), c('b'), c('d')]).map((x: { id: string }) => x.id), ['b', 'a', 'd']);
});

test('limpar: campo com formato errado não impede o app de abrir', () => {
  const s = A.limpar({ manual: 'x', goals: { a: 1 }, rules: [1], budget: 'muito', cats: 3, invest: 'não', look: null, notes: { a: 1, b: 'ok' } });
  assert.deepEqual([s.manual, s.goals, s.rules, s.budget, s.cats, s.invest, s.notes], [[], [], {}, null, null, { rate: 13, monthly: null }, { b: 'ok' }]);
  assert.equal(A.limpar({ manual: [gasto('a'), { id: 'b' }, null, { ...gasto('c'), amount: 'dez' }] }).manual.length, 1);
});

function guarda() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

test('com Redis de verdade', { skip: temRedis ? false : 'redis-server não está instalado' }, async (t) => {
  let r: Awaited<ReturnType<typeof ligarRedis>>, cookie = '';
  t.before(async () => { setEnv(); cookie = cookiePair(await call(login, 'POST', { body: { password: PASSWORD } })); r = await ligarRedis(6397); });
  t.after(() => r.desligar());
  t.beforeEach(async () => { if (r) await r.mandar('FLUSHALL'); });
  const api = (method: string, body?: unknown) => call(store, method, { body, headers: { cookie } });

  let rede = true;
  const buscar = async (_: string, init: { method?: string; body?: string } = {}) => {
    if (!rede) throw new Error('offline');
    const x = await api(init.method || 'GET', init.body ? JSON.parse(init.body) : undefined);
    return { ok: x.status < 400, status: x.status, json: async () => x.json };
  };
  async function aparelho(guardar = guarda()) {
    const falhas: string[] = [];
    const a = { s: A.defaultStore(), falhas, guardar, nuvem: null as unknown as InstanceType<typeof Nuvem>, carga: null as unknown, mexer(f: (s: Record<string, unknown>) => void) { f(a.s); a.nuvem.anotar(); return a.nuvem.enviar(); } };
    a.nuvem = new Nuvem({ buscar, guardar, atual: () => a.s, trocar: (s: unknown) => { a.s = s; }, falhou: (m: string) => falhas.push(m) });
    const c = a.carga = await A.load(buscar, guardar);
    if (!(c as { falhou: boolean }).falhou) A.gravarModo(guardar, (c as { mode: string }).mode);
    a.s = a.nuvem.abrir((c as { store: unknown }).store, (c as { rev: string }).rev);
    return a;
  }
  const naNuvem = async () => (await api('GET')).json.store;

  await t.test('dois aparelhos abertos: nenhum apaga o que o outro lançou', async () => {
    const mac = await aparelho(), iphone = await aparelho();
    await iphone.mexer((s) => { (s.manual as unknown[]).push(gasto('do-iphone')); });
    await mac.mexer((s) => { (s.goals as unknown[]).push(meta('do-mac')); });
    const n = await naNuvem();
    assert.deepEqual([n.manual.length, n.goals.length], [1, 1]);
    assert.equal((mac.s as { manual: unknown[] }).manual.length, 1);
    await iphone.mexer((s) => { s.budget = 900; });
    assert.equal((await naNuvem()).goals.length, 1);
  });

  await t.test('salvando ao mesmo tempo, os dois lançamentos ficam', async () => {
    const a = await aparelho(), b = await aparelho();
    await Promise.all([a.mexer((s) => { (s.manual as unknown[]).push(gasto('a')); }), b.mexer((s) => { (s.manual as unknown[]).push(gasto('b')); })]);
    assert.deepEqual((await naNuvem()).manual.map((m: { id: string }) => m.id).sort(), ['a', 'b']);
  });

  await t.test('lançado sem internet sobe quando o app abre de novo', async () => {
    const antes = await aparelho();
    await antes.mexer((s) => { (s.manual as unknown[]).push(gasto('velho')); });
    rede = false;
    await antes.mexer((s) => { (s.manual as unknown[]).push(gasto('offline')); });
    assert.deepEqual(antes.falhas, ['rede']);
    rede = true;
    const outro = await aparelho();
    await outro.mexer((s) => { (s.manual as unknown[]).push(gasto('outro')); });
    const depois = await aparelho(antes.guardar);
    assert.equal(depois.nuvem.temPendente(), true);
    await depois.nuvem.enviar();
    assert.deepEqual((await naNuvem()).manual.map((m: { id: string }) => m.id).sort(), ['offline', 'outro', 'velho']);
    assert.equal(depois.nuvem.temPendente(), false);
  });

  await t.test('se a leitura falhar na abertura, salvar depois não apaga a nuvem', async () => {
    const a = await aparelho();
    await a.mexer((s) => { (s.manual as unknown[]).push(gasto('antigo')); s.budget = 2500; });
    rede = false;
    const b = await aparelho(a.guardar);
    assert.deepEqual([(b.carga as { mode: string }).mode, (b.carga as { falhou: boolean }).falhou], ['server', true]);
    rede = true;
    await b.mexer((s) => { (s.manual as unknown[]).push(gasto('novo')); });
    const n = await naNuvem();
    assert.deepEqual(n.manual.map((m: { id: string }) => m.id).sort(), ['antigo', 'novo']);
    assert.equal(n.budget, 2500);
  });

  await t.test('dados gravados antes das versões continuam valendo, e o app antigo ainda salva', async () => {
    await r.mandar('SET', 'meus-gastos:store:v1', JSON.stringify({ budget: 7 }));
    const a = await aparelho();
    assert.equal((a.s as { budget: number }).budget, 7);
    assert.equal((await api('PUT', { store: { budget: 8 } })).json.rev, '1');
    await a.mexer((s) => { s.cofrinho = 5; });
    const n = await naNuvem();
    assert.deepEqual([n.budget, n.cofrinho], [8, 5]);
  });

  await t.test('recusa lista no lugar dos dados e pacote grande demais', async () => {
    assert.equal((await api('PUT', { store: [] })).status, 400);
    assert.equal((await api('PUT', { store: { a: 'x'.repeat(210 * 1024) } })).status, 413);
  });
});
