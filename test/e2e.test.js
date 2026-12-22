'use strict';
// Teste de ponta a ponta: sobe o servidor local em modo demonstração e usa um navegador de verdade.
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');

const PORT = 3100 + Math.floor(Math.random() * 500);
const BASE = 'http://localhost:' + PORT;
let server, browser, page;
const errors = [];

test.before(async () => {
  server = spawn(process.execPath, [path.join(__dirname, '..', 'scripts', 'dev-server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(BASE); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); }
  }
  browser = await chromium.launch();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) server.kill();
});

const login = async (senha) => {
  await page.goto(BASE);
  await page.fill('#pw', senha);
  await page.click('#loginBtn');
};

test('login: senha errada não entra', async () => {
  await login('senha-errada-123');
  await page.waitForTimeout(800);
  assert.equal(await page.locator('.tabs').isVisible(), false);
});

test('login: senha certa mostra o Início com o orçamento do mês', async () => {
  await login('demo-1234');
  await page.waitForSelector('.dash');
  assert.match(await page.locator('.dash').innerText(), /Pode gastar/);
  assert.match(await page.locator('.dash').innerText(), /Fixos do mês/);
});

test('marcar uma compra como fixa mostra o aviso e a etiqueta "fixo"', async () => {
  await page.click('[data-tab=gastos]');
  await page.waitForSelector('button.tx');
  const antes = await page.locator('.fxb').count();
  // pega uma despesa que ainda não é fixa
  const alvo = page.locator('button.tx').filter({ hasNotText: 'fixo' }).filter({ hasText: /Mercado|Uber|Ração/ }).first();
  await alvo.click();
  const sw = page.locator('button.sw[data-act=toggle-fixed]');
  await sw.waitFor();
  assert.equal(await sw.getAttribute('aria-checked'), 'false');
  await sw.click();
  assert.equal(await sw.getAttribute('aria-checked'), 'true');
  assert.match(await page.locator('.toast').first().innerText(), /fixo/i);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  assert.ok((await page.locator('.fxb').count()) > antes);
});

test('exportar CSV baixa um arquivo com as transações', async () => {
  await page.click('[data-tab=config]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export-csv]')]);
  assert.equal(dl.suggestedFilename(), 'tsumi-transacoes.csv');
  const txt = require('node:fs').readFileSync(await dl.path(), 'utf8');
  assert.match(txt, /^\ufeff"Data";"Descrição";"Valor"/);
  assert.ok(txt.split('\r\n').length > 5);
});

test('ícones das telas carregam no Início', async () => {
  await page.click('[data-tab=inicio]');
  await page.waitForSelector('.dash svg.ill');
  assert.ok((await page.locator('.dash svg.ill').count()) >= 3);
});

test('não houve erro de JavaScript na página', () => {
  assert.deepEqual(errors, []);
});
