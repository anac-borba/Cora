import type { Mapa, Tx } from './tipos';
import { addM } from './calc';

export interface Previsao { valor: number; erro: number; meses: number }

const mediana = (a: number[]): number => { const o = a.slice().sort((x, y) => x - y), n = o.length; return n ? (o[(n - 1) >> 1]! + o[n >> 1]!) / 2 : 0; };
const sinal = (t: Tx): number => (t.dir === 'in' ? t.amount : -t.amount);
const dia = (t: Tx): number => Number(t.date.slice(8, 10));

/** O que entrou e saiu da conta em um mês. Compra no cartão não conta: ela só mexe no saldo quando a fatura é paga. */
const daConta = (txs: Tx[], ym: string): Tx[] => txs.filter((t) => t.account === 'bank' && t.date.slice(0, 7) === ym);

/**
 * Quanto o saldo ainda deve mudar do dia `hoje` até o fim de `ym`, pelos meses anteriores.
 * O que se repete todo mês e ainda não apareceu entra pelo valor de costume. O resto entra pela mediana do que sobrou de cada mês depois deste dia.
 */
export function mudancaAteOFim(txs: Tx[], ym: string, hoje: number): { valor: number; meses: number } | null {
  const passados = [1, 2, 3, 4, 5, 6].map((i) => daConta(txs, addM(ym, -i))).filter((m) => m.length);
  if (passados.length < 3) return null;
  const chaves: Mapa<{ vezes: number[]; valores: number[] }> = {};
  passados.forEach((mes, i) => mes.forEach((t) => {
    const c = (chaves[t.key] = chaves[t.key] || { vezes: passados.map(() => 0), valores: [] });
    c.vezes[i]!++;
    c.valores.push(sinal(t));
  }));
  const deCostume = (k: string): number => (chaves[k] ? Math.round(mediana(chaves[k]!.vezes)) : 0);
  const feitos: Mapa<number> = {};
  daConta(txs, ym).filter((t) => dia(t) <= hoje).forEach((t) => { feitos[t.key] = (feitos[t.key] || 0) + 1; });

  let valor = 0;
  Object.keys(chaves).forEach((k) => { valor += Math.max(0, deCostume(k) - (feitos[k] || 0)) * mediana(chaves[k]!.valores); });
  valor += mediana(passados.map((mes) => mes.filter((t) => dia(t) > hoje && !deCostume(t.key)).reduce((s, t) => s + sinal(t), 0)));
  return { valor, meses: passados.length };
}

/** O erro sai de refazer a mesma conta, no mesmo dia, nos três últimos meses, em que já se sabe como terminou. */
export function preverFimDoMes(saldo: number | null, txs: Tx[], hojeIso: string): Previsao | null {
  const ym = hojeIso.slice(0, 7), hoje = Number(hojeIso.slice(8, 10));
  if (saldo == null || hoje >= new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate()) return null;
  const daqui = mudancaAteOFim(txs, ym, hoje);
  if (!daqui) return null;
  const erros = [1, 2, 3].flatMap((i) => {
    const mes = addM(ym, -i), previsto = mudancaAteOFim(txs, mes, hoje);
    return previsto ? [Math.abs(previsto.valor - daConta(txs, mes).filter((t) => dia(t) > hoje).reduce((s, t) => s + sinal(t), 0))] : [];
  });
  if (!erros.length) return null;
  return { valor: saldo + daqui.valor, erro: Math.max(...erros), meses: daqui.meses };
}
