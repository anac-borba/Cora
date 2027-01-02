import { execFileSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { chromium, type Browser, type Page } from 'playwright';

const HOJE = new Date('2026-12-23T15:00:00-03:00');
const PORTA = 3793;
const demo = path.join(__dirname, '..', 'dist-demo');
const destino = path.join(demo, 'imagens');
const TIPOS: Record<string, string> = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', wasm: 'application/wasm' };

const PERGUNTAS = {
  pt: ['por que gastei mais?', 'quanto gastei com os gatos?'],
  en: ['why did I spend more?', 'how much did I spend on the cats?'],
};
type Idioma = keyof typeof PERGUNTAS;

const servidor = http.createServer((req, res) => {
  const pedido = decodeURIComponent((req.url || '/').split('?')[0]!);
  const arquivo = path.join(demo, pedido.endsWith('/') ? pedido + 'index.html' : pedido);
  if (!arquivo.startsWith(demo) || !fs.existsSync(arquivo)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(arquivo).slice(1)] || 'application/octet-stream' }).end(fs.readFileSync(arquivo));
});

async function abrir(nav: Browser, idioma: Idioma, celular: boolean, escuro = false): Promise<Page> {
  const contexto = await nav.newContext({
    viewport: celular ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: 2, isMobile: celular, hasTouch: celular, serviceWorkers: 'block',
    locale: idioma === 'pt' ? 'pt-BR' : 'en-US', timezoneId: 'America/Sao_Paulo', colorScheme: escuro ? 'dark' : 'light',
  });
  await contexto.addInitScript(([i, t]) => { localStorage.setItem('mg-lang', i!); localStorage.setItem('mg-theme', t!); }, [idioma, escuro ? 'dark' : 'light']);
  const p = await contexto.newPage();
  p.on('pageerror', (e) => { throw e; });
  await p.clock.setFixedTime(HOJE);
  await p.goto(`http://localhost:${PORTA}/`);
  await p.waitForSelector('.dash');
  await p.waitForTimeout(2500);
  return p;
}
const aba = async (p: Page, nome: string) => { await p.click(`.dock [data-tab=${nome}]`); await p.waitForTimeout(1500); };

async function main(): Promise<void> {
  await new Promise<void>((ok) => servidor.listen(PORTA, ok));
  const nav = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    for (const idioma of Object.keys(PERGUNTAS) as Idioma[]) {
      const pasta = path.join(destino, idioma);
      fs.mkdirSync(pasta, { recursive: true });
      const foto = (p: Page, nome: string) => p.screenshot({ path: path.join(pasta, nome + '.png') });

      const claro = await abrir(nav, idioma, false);
      await foto(claro, 'inicio-claro');
      await aba(claro, 'calendario');
      await foto(claro, 'gastos');
      await claro.context().close();

      const escuro = await abrir(nav, idioma, false, true);
      await foto(escuro, 'inicio-escuro');
      await escuro.context().close();

      const quadros: [string, number][] = [];
      const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cora-'));
      const cel = await abrir(nav, idioma, true);
      const quadro = async (segundos: number) => {
        const f = path.join(temp, quadros.length + '.png');
        await cel.screenshot({ path: f });
        quadros.push([f, segundos]);
      };
      await foto(cel, 'celular-inicio');
      await quadro(2);
      await aba(cel, 'calendario');
      await foto(cel, 'celular-gastos');
      await quadro(2.2);
      await aba(cel, 'penny');
      await quadro(1);
      for (const pergunta of PERGUNTAS[idioma]) {
        for (let i = 4; i < pergunta.length + 4; i += 4) { await cel.fill('#pnq', pergunta.slice(0, i)); await quadro(0.12); }
        await cel.press('#pnq', 'Enter');
        await cel.waitForTimeout(3000);
        await quadro(3);
      }
      await foto(cel, 'celular-penny');
      await cel.context().close();

      const lista = path.join(temp, 'lista.txt');
      fs.writeFileSync(lista, [...quadros, quadros.at(-1)!].map(([f, s]) => `file '${f}'\nduration ${s}`).join('\n'));
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-vf', 'fps=12,scale=390:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none', '-loop', '0', path.join(pasta, 'demo.gif')]);
      fs.rmSync(temp, { recursive: true });
      console.log(idioma, fs.readdirSync(pasta).join(' '));
    }
  } finally {
    await nav.close();
    servidor.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
