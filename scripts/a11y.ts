import { spawn } from 'child_process';
import fs from 'fs';

const PORT = 3792;
const BASE = 'http://localhost:' + PORT;
const HOJE = '2026-12-23T15:00:00';
const TELAS = ['inicio', 'gastos', 'penny', 'calendario', 'fixos', 'invest', 'config', 'simular'];
const PERGUNTAS = ['owe', 'why', 'economy', 'wday', 'semana', 'reg', 'next', 'bill', 'inst', 'annual', 'fixed', 'saved', 'sim', 'cats', 'spend', 'subs', 'day', 'save'];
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
  const srv = spawn(process.execPath, ['--import', 'tsx', 'scripts/dev-server.ts'], { env: { ...process.env, PORT: String(PORT), DEMO: '1', DEMO_HOJE: HOJE, APP_PASSWORD: 'demo-1234' }, stdio: 'ignore' });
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
        await page.clock.setFixedTime(new Date(HOJE));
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
        await page.waitForSelector('#login:not([hidden])');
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
        await page.click('.chip-t'); await confere('menu da penny'); await page.keyboard.press('Escape');
        for (const frase of ['o Leo me deve 30 do cinema', 'quanto gastei com uber?', 'compara dezembro com novembro', 'quando acaba o notebook?', 'cancela a netflix', 'qual o sentido da vida']) { await page.fill('#pnq', frase); await page.press('#pnq', 'Enter'); await confere('penny ' + frase); }
        for (const pergunta of PERGUNTAS) {
          await page.click('.chip-t'); await page.click('.pm [data-id=' + pergunta + ']');
          await confere('penny ' + pergunta);
        }
        await vai('gastos');
        await page.locator('.tx').first().click();
        await confere('janela compra'); await page.click('[data-act=tx-editar]'); await confere('janela editar compra');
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
        await vai('fixos'); await page.locator('.ln').first().click(); await confere('folha do fixo'); await page.keyboard.press('Escape');
        await vai('inicio'); await page.click('.h-bell');
        await confere('avisos');
        await page.keyboard.press('Escape');
        await page.click('.h-av');
        for (const janela of ['aparelhos', 'backup']) {
          await page.click('[data-act=' + janela + ']');
          await confere('janela ' + janela);
          await page.keyboard.press('Escape');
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
