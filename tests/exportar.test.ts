import { test } from 'node:test';
import assert from 'node:assert/strict';
const { csvFrom, offline, abrirBackup, backupComSenha, backupFrom, backupTemSenha, parseBackup } = require('../front/exportar');

const tx = (o: Record<string, unknown>) => ({ date: '2026-12-01', desc: 'Mercado', amount: 10.5, dir: 'out', kind: 'expense', category: 'Alimentação', method: 'Cartão', ...o });

test('csv: BOM, ponto e vírgula, vírgula decimal e saídas negativas', () => {
  const csv: string = csvFrom([tx({})], () => false);
  assert.ok(csv.startsWith('\ufeff"Data";"Descrição"'));
  assert.ok(csv.includes('"-10,50"'));
  assert.ok(csv.includes('"Gasto"'));
});

test('csv: ordena do mais novo para o mais antigo e marca fixo e parcela', () => {
  const csv: string = csvFrom([tx({ date: '2026-11-01', desc: 'Antiga' }), tx({ date: '2026-12-05', desc: 'Nova', inst: { n: 2, total: 6 } })], (t: { desc: string }) => t.desc === 'Nova');
  const linhas = csv.split('\r\n');
  assert.ok(linhas[1]!.includes('Nova') && linhas[1]!.includes('"2/6"') && linhas[1]!.endsWith('"sim"'));
  assert.ok(linhas[2]!.includes('Antiga'));
});

test('csv: aspas dentro do texto são escapadas', () => {
  const csv: string = csvFrom([tx({ desc: 'Loja "X"' })], () => false);
  assert.ok(csv.includes('"Loja ""X"""'));
});

function fakeStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), has: (k: string) => m.has(k) };
}

test('offline: desligado por padrão, não guarda nada', async () => {
  const st = fakeStorage(), off = offline(st);
  await off.save({ a: 1 });
  assert.equal(off.isOn(), false);
  assert.equal(st.has('mg-snap'), false);
  assert.equal(await off.load('x'), null);
});

test('offline: a cópia só abre com a senha, e nada fica legível no armazenamento', async () => {
  const st = fakeStorage();
  await offline(st).turnOn({ saldo: 'segredo-123' }, 'senha bem longa');
  assert.ok(!(st.getItem('mg-snap')! + st.getItem('mg-cofre')!).includes('segredo'));
  const depois = offline(st);
  assert.equal(await depois.load(), null, 'sem senha, nada');
  await assert.rejects(depois.load('errada'), /Senha incorreta/);
  assert.deepEqual((await depois.load('senha bem longa')).data, { saldo: 'segredo-123' });
  await depois.save({ saldo: 'novo' });
  assert.deepEqual((await depois.load()).data, { saldo: 'novo' }, 'aberta uma vez, não pede de novo');
});

test('offline: uma leitura nova é guardada sem pedir a senha', async () => {
  const st = fakeStorage();
  await offline(st).turnOn({ v: 1 }, 'senha bem longa');
  await offline(st).save({ v: 2 });
  assert.deepEqual((await offline(st).load('senha bem longa')).data, { v: 2 });
});

test('offline: cópia mexida não abre', async () => {
  const st = fakeStorage();
  await offline(st).turnOn({ v: 1 }, 'senha bem longa');
  const s = JSON.parse(st.getItem('mg-snap')!);
  st.setItem('mg-snap', JSON.stringify({ ...s, at: s.at + 1 }));
  await assert.rejects(offline(st).load('senha bem longa'));
});

test('offline: desligar apaga tudo, e a cópia antiga sem criptografia some', async () => {
  const st = fakeStorage(), off = offline(st);
  await off.turnOn({ a: 1 }, 'senha bem longa');
  off.turnOff();
  assert.ok(!st.has('mg-snap') && !st.has('mg-cofre') && !off.isOn());
  st.setItem('mg-offline', '1'); st.setItem('mg-snap', '{"at":1,"data":{"saldo":1}}');
  assert.equal(off.isOn(), false);
  assert.equal(off.semSenha(), true);
  assert.ok(!st.has('mg-snap') && !st.has('mg-offline'));
  assert.equal(off.semSenha(), false);
});

test('offline: armazenamento que falha não derruba o app', async () => {
  const quebrado = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  const off = offline(quebrado);
  await off.save({}); off.clear(); off.turnOff();
  assert.equal(off.semSenha(), false);
  assert.equal(await off.load('x'), null);
});

test('backup com senha: não dá para ler sem ela, e o antigo continua abrindo', async () => {
  const store = { budget: 2800, goals: [{ id: 'g1', name: 'Viagem secreta' }], cats: [] };
  const txt = await backupComSenha(store, 'senha do arquivo');
  assert.ok(!txt.includes('Viagem'));
  assert.equal(backupTemSenha(txt), true);
  assert.equal(backupTemSenha(backupFrom(store)), false);
  assert.throws(() => parseBackup(txt), /tem senha/);
  await assert.rejects(abrirBackup(txt, 'outra'), /Senha incorreta/);
  assert.deepEqual(await abrirBackup(txt, 'senha do arquivo'), store);
});

test('backup: exporta e lê de volta os mesmos dados', () => {
  const store = { budget: 2800, goals: [{ id: 'g1', name: 'Viagem', target: 3000, saved: 600, monthly: 300, until: '2027-06' }], cats: [] };
  const txt = backupFrom(store, Date.UTC(2026, 11, 22));
  assert.match(txt, /"exportedAt": "2026-12-22T00:00:00.000Z"/);
  assert.deepEqual(parseBackup(txt), store);
});

test('backup: aceita arquivo feito quando o app se chamava Tsumi', () => {
  assert.deepEqual(parseBackup('{"app":"tsumi","version":1,"store":{"budget":10}}'), { budget: 10 });
});

test('backup: recusa arquivo que não é do Cora, versão errada e dados vazios', () => {
  assert.throws(() => parseBackup('isso não é json'), /ilegível/);
  assert.throws(() => parseBackup('{"app":"outro","version":1,"store":{}}'), /não é um backup do Cora/);
  assert.throws(() => parseBackup('{"app":"cora","version":2,"store":{}}'), /Versão/);
  assert.throws(() => parseBackup('{"app":"cora","version":1}'), /sem dados/);
  assert.throws(() => parseBackup('{"app":"cora","version":1,"store":[]}'), /sem dados/);
});

test('backup: aceita arquivo feito quando o app se chamava Lumière', () => {
  assert.deepEqual(parseBackup('{"app":"lumiere","version":1,"store":{"budget":7}}'), { budget: 7 });
});
