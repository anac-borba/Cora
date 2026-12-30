import { buildSync } from 'esbuild';
import path from 'path';

const root = path.join(__dirname, '..');

export function buildFront(outfile = path.join(root, 'public/app.js'), sourcemap = false): void {
  buildSync({ entryPoints: [path.join(root, 'front/main.ts')], outfile, bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', sourcemap });
}

if (require.main === module) {
  buildFront();
  console.log('Front gerado em public/app.js');
}
