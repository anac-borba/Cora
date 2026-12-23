// Gera a demo estática em dist-demo/: os mesmos arquivos de public/ + uma API simulada.
import { buildSync, transformSync } from 'esbuild';
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-demo');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
buildSync({ entryPoints: [path.join(root, 'demo/mock-api.ts')], outfile: path.join(out, 'mock-api.js'), bundle: true, minify: true, target: 'es2022', charset: 'utf8' });

// Minifica os arquivos do app só na demo (menos bytes = carrega mais rápido no GitHub Pages).
for (const [f, loader] of [['app.js', 'js'], ['calc.js', 'js'], ['exportar.js', 'js'], ['armazenamento.js', 'js'], ['servicos.js', 'js'], ['ilustracoes.js', 'js'], ['sw.js', 'js'], ['styles.css', 'css']] as const) {
  const p = path.join(out, f);
  fs.writeFileSync(p, transformSync(fs.readFileSync(p, 'utf8'), { loader, minify: true, target: 'es2022', charset: 'utf8' }).code);
}

const edit = (name: string, f: (s: string) => string) => {
  const p = path.join(out, name);
  fs.writeFileSync(p, f(fs.readFileSync(p, 'utf8')));
};
const replaceOnce = (s: string, a: string, b: string) => {
  if (s.split(a).length !== 2) throw new Error('Trecho esperado não encontrado: ' + a);
  return s.replace(a, b);
};

// O GitHub Pages serve em /nome-do-repositorio/, então os caminhos viram relativos.
// Ele também não aceita headers próprios: a CSP vai em <meta>.
const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://t3.gstatic.com/faviconV2; connect-src 'self'; base-uri 'none'; form-action 'self'";
edit('index.html', (s) => {
  s = s.replace(/(href|src)="\/(?!\/)/g, '$1="./');
  s = replaceOnce(s, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
  s = replaceOnce(s, '<meta name="robots" content="noindex, nofollow">\n', '');
  s = replaceOnce(s, '<title>Lumière</title>', '<title>Lumière · demonstração</title>');
  return replaceOnce(s, '<script src="./calc.js', '<script src="./mock-api.js" defer></script>\n<script src="./calc.js');
});
edit('manifest.webmanifest', (s) => s.replace(/"\/(mascote[^"]*)"/g, '"./$1"').replace('"start_url": "/"', '"start_url": "./"'));
console.log('Demo gerada em dist-demo/');
