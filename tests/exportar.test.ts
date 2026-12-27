import { test } from 'node:test';
import assert from 'node:assert/strict';
const { csvFrom, abrirBackup, backupComSenha, backupFrom, backupTemSenha, parseBackup } = require('../front/exportar');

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
