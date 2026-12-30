import { buildSync, transformSync } from 'esbuild';
import fs from 'fs';
import path from 'path';
import { buildFront } from './build';

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-demo');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'public'), out, { recursive: true });
fs.copyFileSync(path.join(root, 'demo/monitor.js'), path.join(out, 'monitor.js'));
buildFront(path.join(out, 'app.js'), true);
buildSync({ entryPoints: [path.join(root, 'demo/mock-api.ts')], outfile: path.join(out, 'mock-api.js'), bundle: true, minify: true, sourcemap: true, target: 'es2022', charset: 'utf8' });

for (const [f, loader] of [['sw.js', 'js'], ['styles.css', 'css']] as const) {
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

const csp = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://t3.gstatic.com/faviconV2; connect-src 'self' https://81a0hhino9.execute-api.us-east-2.amazonaws.com; base-uri 'none'; form-action 'self'";
edit('index.html', (s) => {
  s = s.replace(/(href|src)="\/(?!\/)/g, '$1="./');
  s = replaceOnce(s, '<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${csp}">`);
  s = replaceOnce(s, '<meta name="robots" content="noindex, nofollow">\n', '');
  s = replaceOnce(s, '<title>Cora</title>', '<title>Cora · demonstração</title>');
  return replaceOnce(s, '<script src="./app.js', '<script src="./monitor.js"></script>\n<script src="./mock-api.js" defer></script>\n<script src="./app.js');
});
edit('manifest.webmanifest', (s) => s.replace(/"\/(mascote[^"]*)"/g, '"./$1"').replace('"start_url": "/"', '"start_url": "./"'));
console.log('Demo gerada em dist-demo/');
