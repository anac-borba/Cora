import { spawn } from 'child_process';
import fs from 'fs';

const PORT = 3792;
const BASE = 'http://localhost:' + PORT;
const TELAS = ['inicio', 'gastos', 'penny', 'calendario', 'fixos', 'invest', 'config', 'simular'];
const PERGUNTAS = ['spend', 'subs', 'day', 'save'];
const REGRAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'];
type Achado = { id: string; help: string; nodes: Array<{ target: unknown[]; failureSummary?: string }> };

async function sobe(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const ok = await fetch(BASE).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('servidor não subiu');
}

async function main(): Promise<void> {
  const srv = spawn(process.execPath, ['--import', 'tsx', 'scripts/dev-server.ts'], { env: { ...process.env, PORT: String(PORT), DEMO: '1', APP_PASSWORD: 'demo-1234' }, stdio: 'ignore' });
  const vistos = new Map<string, { help: string; onde: Set<string>; resumo: string }>();
  let verificadas = 0;
  try {
    await sobe();
    const { chromium } = await import('playwright');
    const axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
    const browser = await chromium.launch();
    for (const [aparelho, viewport] of [['celular', { width: 390, height: 844 }], ['computador', { width: 1280, height: 900 }]] as const) {
      for (const tema of ['light', 'dark'] as const) {
        const ctx = await browser.newContext({ viewport, colorScheme: tema, reducedMotion: 'reduce', bypassCSP: true, locale: 'pt-BR' });
        const page = await ctx.newPage();
        const confere = async (tela: string): Promise<void> => {
          await page.waitForTimeout(250);
          const achados = await page.evaluate(async (regras) => {
            const w = window as unknown as { axe: { run: (alvo: Document, o: object) => Promise<{ violations: Achado[] }> } };
            return (await w.axe.run(document, { runOnly: { type: 'tag', values: regras } })).violations;
          }, REGRAS);
          verificadas++;
          for (const v of achados) for (const n of v.nodes) {
            const chave = v.id + ' | ' + n.target.join(' ');
            const reg = vistos.get(chave) || { help: v.help, onde: new Set<string>(), resumo: n.failureSummary || '' };
            reg.onde.add([tela, aparelho, tema === 'dark' ? 'escuro' : 'claro'].join('/'));
            vistos.set(chave, reg);
          }
        };
        await page.goto(BASE);
        await page.addScriptTag({ content: axe });
        await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}' });
        await page.waitForSelector('#welcome:not([hidden])');
        await confere('boas-vindas');
        await page.click('#welcomeGo2');
        await confere('entrar');
        await page.fill('#pw', 'demo-1234');
        await page.click('#loginBtn');
        await page.waitForSelector('.dash');
        const vai = (tela: string): Promise<void> => page.evaluate((t) => {
          const b = document.createElement('button');
          if (t === 'simular') b.dataset.act = 'goto-sim'; else b.dataset.tab = t;
          document.body.appendChild(b); b.click(); b.remove();
        }, tela);
        for (const tela of TELAS) { await vai(tela); await confere(tela); }
        await vai('penny');
        for (const [i, pergunta] of PERGUNTAS.entries()) {
          await page.locator('.chip-q').nth(i).click();
          await confere('penny ' + pergunta);
        }
        await vai('gastos');
        await page.locator('.tx').first().click();
        await confere('janela compra');
        await page.keyboard.press('Escape');
        await page.click('[data-act=filter-open]');
        await confere('janela filtros');
        await page.keyboard.press('Escape');
        await vai('calendario');
        await page.locator('.fcal .cd.has').first().click();
        await page.waitForSelector('.cpop.on');
        await confere('balão do dia');
        await page.keyboard.press('Escape');
        await vai('invest');
        await page.click('[data-act=goal]');
        await confere('janela meta');
        await page.keyboard.press('Escape');
        await page.click('.h-bell');
        await confere('avisos');
        await page.keyboard.press('Escape');
        await page.click('.h-av');
        await confere('menu');
        await page.click('.sh-i[data-tab=config]');
        for (const [secao, janelas] of [['seguranca', ['aparelhos', 'toggle-offline']], ['dados', ['backup']]] as const) {
          await page.click('[data-act=cfg][data-id=' + secao + ']');
          await confere(secao);
          for (const janela of janelas) {
            await page.click('[data-act=' + janela + ']');
            await confere('janela ' + janela);
            await page.keyboard.press('Escape');
          }
          await page.click('.h-back');
        }
        await page.click('.dock [data-tab=inicio]'); await page.click('[data-act=budget]');
        await confere('janela budget');
        await page.keyboard.press('Escape');
        await ctx.close();
      }
    }
    await browser.close();
  } finally {
    srv.kill();
  }
  for (const [chave, v] of vistos) console.log('FALHA ' + chave + '\n      ' + v.help + '\n      ' + v.resumo.split('\n').slice(1).join(' ').trim() + '\n      em: ' + Array.from(v.onde).join(', '));
  console.log(verificadas + ' telas verificadas, ' + vistos.size + ' problemas');
  if (vistos.size) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exit(1); });
