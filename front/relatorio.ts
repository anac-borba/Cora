import type { Mapa, Tx } from './tipos';
import { Pdf } from './pdf';
import { sum } from './calc';

export interface DadosDoMes {
  nomeDoMes: string;
  idioma: string;
  gastos: Tx[];
  entradas: Tx[];
  combinado: number;
  /** Categoria, valor no mês, média dos meses anteriores e cor, da maior para a menor. */
  categorias: Array<{ nome: string; valor: number; media: number; cor: string }>;
  fixos: Tx[];
}
export interface Jeito { T: (s: string) => string; valor: (n: number) => string; dia: (data: string) => string; nome: (desc: string) => string }

const TEXTO = '#1D1D20', SUAVE = '#6B6B72', LINHA = '#E5E5E8', FUNDO = '#ECECEF', VERDE = '#2F7D4F', AMBAR = '#B45309';
const MARGEM = 48, FIM = 780;

/** O mês em um PDF: o resumo na primeira página e todas as transações em seguida. Montado no aparelho, sem mandar nada para fora. */
export function relatorioDoMes(d: DadosDoMes, { T, valor, dia, nome }: Jeito): Uint8Array {
  const p = new Pdf('Cora · ' + d.nomeDoMes, d.idioma), direita = p.largura - MARGEM, util = direita - MARGEM;
  let y = 0;
  const espaco = (altura: number): boolean => { if (y + altura <= FIM) return false; p.novaPagina(); y = 64; return true; };
  const titulo = (t: string, precisa = 60): void => { espaco(precisa + 34); y += 34; p.texto(t, MARGEM, y, { tam: 13, negrito: true }); y += 8; p.retangulo(MARGEM, y, util, 0.75, LINHA); y += 4; };

  const saiu = sum(d.gastos), entrou = sum(d.entradas), saldo = entrou - saiu;
  p.texto('Cora', MARGEM, 62, { tam: 12, negrito: true });
  p.texto(d.nomeDoMes, direita, 62, { tam: 12, cor: SUAVE, direita: true });
  p.texto(valor(saiu), MARGEM, 124, { tam: 38, negrito: true });
  p.texto(T(d.combinado <= 0 ? 'gastos no mês' : saiu > d.combinado ? 'gastos no mês, acima do combinado' : 'gastos no mês, dentro do combinado'), MARGEM, 144, { tam: 11, cor: d.combinado > 0 && saiu > d.combinado ? AMBAR : SUAVE });
  const coluna = util / 3;
  ([['Combinado', d.combinado > 0 ? valor(d.combinado) : '–', TEXTO], ['Entrou', valor(entrou), TEXTO], ['Saldo do mês', (saldo < 0 ? '− ' : '') + valor(Math.abs(saldo)), saldo < 0 ? AMBAR : VERDE]] as const).forEach(([r, v, c], i) => {
    p.texto(T(r), MARGEM + i * coluna, 180, { cor: SUAVE });
    p.texto(v, MARGEM + i * coluna, 197, { tam: 14, negrito: true, cor: c });
  });
  y = 204;

  if (d.categorias.length) {
    titulo(T('Por categoria'));
    const maior = Math.max(...d.categorias.map((c) => Math.max(c.valor, c.media)), 1), xBarra = MARGEM + 150, lBarra = 190;
    for (const c of d.categorias) {
      espaco(20);
      y += 20;
      p.texto(T(c.nome), MARGEM, y, { max: 140 });
      p.retangulo(xBarra, y - 7, lBarra, 7, FUNDO);
      p.retangulo(xBarra, y - 7, lBarra * (c.valor / maior), 7, c.cor);
      if (c.media > 0) p.retangulo(xBarra + lBarra * (c.media / maior) - 0.75, y - 9, 1.5, 11, TEXTO);
      p.texto(valor(c.valor), xBarra + lBarra + 84, y, { negrito: true, direita: true });
      p.texto(c.media > 0 ? T('média') + ' ' + valor(c.media) : '', direita, y, { tam: 9, cor: SUAVE, direita: true });
    }
  }

  const linha = (t: Tx, comData = true): void => {
    espaco(18);
    y += 18;
    if (comData) p.texto(dia(t.date), MARGEM, y, { cor: SUAVE });
    const x = MARGEM + 48, parcela = t.inst && t.inst.total > 1 ? t.inst.n + '/' + t.inst.total : '', quanto = (t.kind === 'income' ? '+ ' : '') + valor(t.amount);
    const max = direita - x - p.medir(quanto, 10, true) - 118, rotulo = nome(t.desc);
    p.texto(rotulo, x, y, { max });
    p.texto([T(t.method || ''), parcela].filter(Boolean).join(' '), direita - 92, y, { tam: 9, cor: SUAVE, direita: true });
    p.texto(quanto, direita, y, { negrito: true, direita: true, cor: t.kind === 'income' ? VERDE : TEXTO });
  };
  const maiores = d.gastos.slice().sort((a, b) => b.amount - a.amount).slice(0, 6);
  if (d.gastos.length > 6) { titulo(T('Maiores gastos'), 80); maiores.forEach((t) => linha(t)); }

  const lista = (nomeDaLista: string, txs: Tx[]): void => {
    if (!txs.length) return;
    titulo(T(nomeDaLista) + ' · ' + txs.length + ' · ' + valor(sum(txs)), 60);
    let antes = '';
    for (const t of txs.slice().sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount)) {
      if (y + 18 > FIM) antes = '';
      linha(t, t.date !== antes);
      antes = t.date;
    }
  };
  if (d.gastos.length || d.entradas.length) { p.novaPagina(); y = 30; }
  lista('Gastos fixos', d.fixos);
  const fixos = new Set(d.fixos.map((t) => t.id));
  lista(d.fixos.length ? 'Outros gastos' : 'Gastos', d.gastos.filter((t) => !fixos.has(t.id)));
  lista('Entradas', d.entradas);

  for (let i = 0; i < p.pagina; i++) p.texto(i + 1 + ' / ' + p.pagina, direita, 812, { tam: 9, cor: SUAVE, direita: true }, i);
  return p.bytes();
}

export const mediasPorCategoria = (doMes: Array<[string, number]>, medias: Mapa<number>, nome: (c: string) => string, cor: (c: string) => string): DadosDoMes['categorias'] =>
  doMes.map(([c, valor]) => ({ nome: nome(c), valor, media: medias[c] || 0, cor: cor(c) }));
