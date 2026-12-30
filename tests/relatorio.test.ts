import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Pdf } = require('../front/pdf');
const { relatorioDoMes } = require('../front/relatorio');
const { translate } = require('../front/idioma');

const latin = (b: Uint8Array): string => Buffer.from(b).toString('latin1');
const textos = (b: Uint8Array): string[] => Array.from(latin(b).matchAll(/<([0-9a-f]+)> Tj/g), (m) => new TextDecoder('windows-1252').decode(Buffer.from(m[1]!, 'hex')));
const tx = (o: Record<string, unknown>) => ({ id: Math.random().toString(36), date: '2026-12-01', desc: 'Mercado', amount: 10.5, dir: 'out', kind: 'expense', category: 'food', method: 'Cartão', inst: null, key: 'k', ...o });
const jeito = { T: (s: string) => s, valor: (n: number) => 'R$\u00a0' + n.toFixed(2).replace('.', ','), dia: (d: string) => d.slice(8, 10) + ' dez', nome: (d: string) => d };
const mes = (o: Record<string, unknown> = {}) => ({ nomeDoMes: 'Dezembro de 2026', idioma: 'pt-BR', gastos: [tx({})], entradas: [], combinado: 3000, categorias: [{ nome: 'Alimentação', valor: 10.5, media: 8, cor: '#16A34A' }], fixos: [], ...o });

test('pdf: o índice aponta para o começo de cada objeto', () => {
  const p = new Pdf('Título com ção', 'pt-BR');
  p.texto('um', 10, 10); p.novaPagina(); p.texto('dois', 10, 10);
  const s = latin(p.bytes()), inicio = Number(/startxref\n(\d+)/.exec(s)![1]);
  assert.ok(s.slice(inicio).startsWith('xref'));
  const entradas = Array.from(s.slice(inicio).matchAll(/(\d{10}) 00000 n/g), (m) => Number(m[1]));
  entradas.forEach((pos, i) => assert.ok(s.slice(pos).startsWith(`${i + 1} 0 obj`), `objeto ${i + 1}`));
  assert.match(s, /\/Count 2/);
});

test('pdf: acentos ficam, emoji sai e o que não cabe termina em reticências', () => {
  const p = new Pdf('t', 'pt-BR');
  p.texto('Pão de açúcar 🍞 – à vista', 10, 10);
  p.texto('Um nome de loja comprido demais para a coluna', 10, 30, { max: 80 });
  const [um, dois] = textos(p.bytes());
  assert.equal(um, 'Pão de açúcar  – à vista');
  assert.ok(dois!.endsWith('…') && p.medir(dois, 10) <= 80);
});

test('pdf: parênteses e barras no texto não quebram o arquivo', () => {
  const p = new Pdf('a (b) \\ c', 'pt-BR');
  p.texto('Loja (centro) \\ ) Tj ET', 10, 10);
  assert.deepEqual(textos(p.bytes()), ['Loja (centro) \\ ) Tj ET']);
});

test('relatório: soma o mês, separa os fixos e não repete nada nas listas', () => {
  const luz = tx({ desc: 'Luz', amount: 120 }), gastos = [luz, tx({ desc: 'Padaria', amount: 30.4 }), tx({ desc: 'Tênis', amount: 200, inst: { n: 2, total: 5 } })];
  const t = textos(relatorioDoMes(mes({ gastos, entradas: [tx({ desc: 'Salário', amount: 1000, kind: 'income', dir: 'in' })], fixos: [luz] }), jeito));
  assert.ok(t.includes('R$ 350,40') && t.includes('R$ 649,60') && t.includes('gastos no mês, dentro do combinado'));
  assert.ok(t.includes('Gastos fixos · 1 · R$ 120,00') && t.includes('Outros gastos · 2 · R$ 230,40') && t.includes('Entradas · 1 · R$ 1000,00'));
  assert.equal(t.filter((x) => x === 'Luz').length, 1);
  assert.ok(t.includes('Cartão 2/5'));
});

test('relatório: avisa quando passou do combinado e mostra o saldo negativo', () => {
  const t = textos(relatorioDoMes(mes({ gastos: [tx({ amount: 3500 })] }), jeito));
  assert.ok(t.includes('gastos no mês, acima do combinado') && t.includes('– R$ 3500,00'));
});

test('relatório: um mês cheio ocupa várias páginas, com tudo dentro da folha', () => {
  const gastos = Array.from({ length: 180 }, (_, i) => tx({ desc: 'Compra ' + i, amount: i + 1, date: '2026-12-' + String(1 + (i % 28)).padStart(2, '0') }));
  const b = relatorioDoMes(mes({ gastos, categorias: Array.from({ length: 14 }, (_, i) => ({ nome: 'Categoria ' + i, valor: 100 - i, media: 50, cor: '#2563EB' })) }), jeito), s = latin(b);
  assert.ok(Number(/\/Count (\d+)/.exec(s)![1]) >= 5);
  for (const m of s.matchAll(/rg (-?[\d.]+) (-?[\d.]+) Td/g)) assert.ok(Number(m[1]) >= 40 && Number(m[1]) < 560 && Number(m[2]) > 20 && Number(m[2]) < 800);
  const lidas = new Set(textos(b));
  for (let i = 0; i < 180; i++) assert.ok(lidas.has('Compra ' + i));
});

test('relatório: todo texto fixo tem tradução', () => {
  const vistos: string[] = [];
  relatorioDoMes(mes({ fixos: [tx({})] }), { ...jeito, T: (s: string) => { vistos.push(s); return s; } });
  for (const s of vistos.filter((x) => x && x !== 'Alimentação')) assert.notEqual(translate(s), s, s);
});
