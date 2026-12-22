// Mede a categorização automática em lançamentos fictícios rotulados à mão.
// Uso: npm run eval            (mostra o resultado e os erros do grupo de ajuste)
//      npm run eval -- --rules /caminho/normalize.js   (compara com outra versão das regras)
//      npm run eval -- --min 85  (falha se o grupo de teste ficar abaixo de 85%)
import fs from 'fs';
import path from 'path';
import * as current from '../lib/normalize';

interface Row { id: string; est: string; desc: string; pluggy: string; certa: string; grupo: string; vez: number }
type Rules = Pick<typeof current, 'categorize' | 'merchantKey'>;

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const rulesPath = arg('--rules');
const rules: Rules = rulesPath ? require(path.resolve(rulesPath)) : current;

// CSV simples: campos com vírgula vêm entre aspas.
const cells = (l: string) => Array.from(l.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g), (m) => m[1] ?? m[2] ?? '');
const rows: Row[] = fs.readFileSync(path.join(__dirname, 'transacoes.csv'), 'utf8').trim().split('\n').slice(1).map((l) => {
  const [id, est, desc, pluggy, certa, grupo, vez] = cells(l) as [string, string, string, string, string, string, string];
  return { id, est, desc, pluggy, certa, grupo, vez: Number(vez) };
});

const predict = (r: Row) => rules.categorize(r.desc, r.pluggy || null) || '';
const pct = (ok: number, n: number) => (100 * ok / n).toFixed(1).replace('.', ',') + '% (' + ok + '/' + n + ')';
const hits = (list: Row[], f: (r: Row) => string) => list.filter((r) => f(r) === r.certa).length;

// Simula o uso real: na 1ª compra ela corrige o que veio errado; a correção vale
// para as próximas compras com a mesma chave de estabelecimento, como no app.
const learned: Record<string, string> = {};
rows.filter((r) => r.vez === 1).forEach((r) => { if (predict(r) !== r.certa) learned[rules.merchantKey(r.desc, r.id)] = r.certa; });
const withLearning = (r: Row) => learned[rules.merchantKey(r.desc, r.id)] ?? predict(r);

for (const g of ['ajuste', 'teste']) {
  const list = rows.filter((r) => r.grupo === g);
  const second = list.filter((r) => r.vez === 2);
  console.log(`\nGrupo de ${g}: ${list.length} lançamentos`);
  console.log('  Acerto automático ............ ' + pct(hits(list, predict), list.length));
  console.log('  2ª compra, sem correção ...... ' + pct(hits(second, predict), second.length));
  console.log('  2ª compra, após correções .... ' + pct(hits(second, withLearning), second.length));
  const filled = list.filter((r) => predict(r));
  console.log('  Precisão quando categoriza ... ' + pct(hits(filled, predict), filled.length));
}

const test = rows.filter((r) => r.grupo === 'teste');
console.log('\nErros do grupo de ajuste (os do teste ficam ocultos para não guiar as regras):');
rows.filter((r) => r.grupo === 'ajuste' && predict(r) !== r.certa).forEach((r) => console.log(`  ${r.desc} → ${predict(r) || 'sem categoria'} (certo: ${r.certa || 'sem categoria'})`));

const min = Number(arg('--min') || 0);
const score = 100 * hits(test, predict) / test.length;
if (score < min) { console.error(`\nAbaixo do mínimo: ${score.toFixed(1)}% < ${min}%`); process.exit(1); }
