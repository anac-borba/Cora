// Teste ponta a ponta: sobe o servidor local em modo demo e usa um navegador de verdade (Playwright).
// Roda no CI (job "e2e"). Local: npm i --no-save playwright && npx playwright install chromium && npm run e2e
import { spawn } from 'child_process';

const PORT = 3791;
const BASE = 'http://localhost:' + PORT;

async function waitUp(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE)).ok) return; } catch (e) { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('servidor não subiu');
}
function check(ok: boolean, msg: string): void {
  console.log((ok ? 'ok   ' : 'FALHA ') + msg);
  if (!ok) process.exitCode = 1;
}

async function main(): Promise<void> {
  const srv = spawn(process.execPath, ['--import', 'tsx', 'scripts/dev-server.ts'], { env: { ...process.env, PORT: String(PORT), DEMO: '1', APP_PASSWORD: 'demo-1234' }, stdio: 'ignore' });
  try {
    await waitUp();
    const mod = 'playwright'; // nome em variável: o typecheck não exige o pacote instalado
    const { chromium } = await import(mod);
    const browser = await chromium.launch();
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
    const erros: string[] = [];
    page.on('pageerror', (e: Error) => erros.push(e.message));

    await page.goto(BASE);
    await page.click('#welcomeGo2');
    await page.fill('#pw', 'wrong-password');
    await page.click('#loginBtn');
    await page.waitForTimeout(500);
    check(await page.locator('.dash').count() === 0, 'senha errada não entra');

    await page.fill('#pw', 'demo-1234');
    await page.click('#loginBtn');
    await page.waitForSelector('.dash');
    const inicio = await page.locator('.dash').innerText();
    check(/Pode gastar/.test(inicio), 'Início mostra quanto pode gastar');
    await page.click('.h-bell'); await page.waitForSelector('#sheetB:not([hidden])');
    check(/subiu \d+%/.test(await page.locator('#sheetB').innerText()), 'Avisos mostram o reajuste da assinatura');
    await page.keyboard.press('Escape');

    await page.click('.dock [data-tab=gastos]');
    await page.waitForSelector('button.tx');
    await page.locator('button.tx').filter({ hasText: /Mercado|Uber|Ração/ }).first().click();
    const sw = page.locator('button.sw[data-act=toggle-fixed]');
    await sw.waitFor();
    await sw.click();
    check(await sw.getAttribute('aria-checked') === 'true', 'marcar compra como gasto fixo');
    await page.keyboard.press('Escape');

    await page.click('.dock [data-tab=inicio]');
    await page.click('.h-bell'); await page.click('#sheetB [data-act=goto-uncat]');
    await page.waitForSelector('.tx');
    check(await page.locator('.tx .amber').count() > 0, 'botão Classificar abre as compras sem categoria');

    await page.click('.h-av'); await page.click('.sh-i[data-tab=fixos]');
    await page.waitForSelector('.fcal .cd');
    await page.click('[data-act=cal-next]');
    check(/A pagar em/.test(await page.locator('.fcal .ftot').innerText()), 'calendário de fixos avança o mês');
    await page.click('.fcal .cd.has');
    check(await page.locator('.fcal .cd.sel').count() === 1, 'calendário seleciona o dia tocado');
    await page.click('[data-act=cal-prev]');
    check(/Restante neste mês/.test(await page.locator('.fcal .ftot').innerText()), 'calendário volta ao mês atual');

    await page.click('.h-av'); await page.click('.sh-i[data-tab=config]');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export-csv]')]);
    check(/\.csv$/.test(dl.suggestedFilename()), 'exporta CSV');

    const [bk] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=backup]')]);
    check(/^lumiere-backup-.*\.json$/.test(bk.suggestedFilename()), 'faz backup em JSON');
    const bkPath = await bk.path();
    const bkTxt = require('fs').readFileSync(bkPath, 'utf8');
    check(JSON.parse(bkTxt).app === 'lumiere', 'o backup é do Lumière');

    await page.click('.h-av'); await page.click('.sh-i[data-tab=invest]');
    await page.click('[data-act=goal]');
    await page.fill('#g-name', 'Viagem');
    await page.fill('#g-target', '3000');
    await page.fill('#g-saved', '600');
    await page.fill('#g-monthly', '100');
    await page.fill('#g-until', '2099-12');
    await page.click('#fGoal button[type=submit]');
    await page.waitForFunction(() => /guarde R\$/.test(document.body.innerText));
    check(/guarde R\$/.test(await page.locator('body').innerText()), 'meta com prazo mostra quanto guardar por mês');
    await page.click('.h-av'); await page.click('.sh-i[data-tab=config]');

    await page.click('[data-act=toggle-offline]');
    check(await page.evaluate(() => !!localStorage.getItem('mg-snap')), 'ver sem internet guarda a cópia ao ligar');
    await page.click('[data-act=toggle-offline]');
    check(await page.evaluate(() => !localStorage.getItem('mg-snap')), 'desligar apaga a cópia');

    check(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
    await browser.close();
  } finally {
    srv.kill();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
