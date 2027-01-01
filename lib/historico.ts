import { chaveAntiga, cifrar, decifrar } from './cifra';
import { cmd, type Kv } from './kv';
import type { AppData, Tx } from './types';

const CHAVE = 'cora:historico:v1', USO = 'historico';
type Meses = Record<string, Tx[]>;

const porMes = (txs: Tx[]): Meses => { const m: Meses = {}; txs.forEach((t) => { (m[t.date.slice(0, 7)] ||= []).push(t); }); return m; };

/** O banco vale para os meses que ele ainda manda. O guardado entra nos mais antigos e no mês que voltou com menos da metade, sinal de leitura pela metade. */
export function completar(banco: Tx[], guardado: Meses, atual: string): { transacoes: Tx[]; gravar: Meses } {
  const novo = porMes(banco), gravar: Meses = {}, out: Tx[] = [];
  new Set([...Object.keys(novo), ...Object.keys(guardado)]).forEach((m) => {
    const b = novo[m] || [], g = guardado[m] || [];
    if (m >= atual) { out.push(...b); return; }
    const usarGuardado = g.length > 0 && b.length * 2 < g.length;
    out.push(...(usarGuardado ? g : b));
    if (!usarGuardado && b.length && JSON.stringify(b) !== JSON.stringify(g)) gravar[m] = b;
  });
  return { transacoes: out, gravar };
}

export interface Historico { meses: Meses; trancarDeNovo: string[] }

export async function ler(c: Kv): Promise<Historico> {
  const r = (await cmd(c, ['HGETALL', CHAVE])).result, l = (Array.isArray(r) ? r : []) as string[], meses: Meses = {}, trancarDeNovo: string[] = [];
  for (let i = 0; i + 1 < l.length; i += 2) {
    try { meses[l[i]!] = JSON.parse(decifrar(l[i + 1]!, USO)); if (chaveAntiga(l[i + 1]!, USO)) trancarDeNovo.push(l[i]!); } catch { continue; }
  }
  return { meses, trancarDeNovo };
}

/** Soma o histórico ao que veio do banco e guarda os meses fechados. Se o Redis falhar, os dados do banco seguem sozinhos. */
export async function comHistorico(c: Kv | null, d: AppData, h: Historico | null, atual: string): Promise<AppData> {
  if (!c || !h) return d;
  const { transacoes, gravar } = completar(d.transactions, h.meses, atual);
  h.trancarDeNovo.forEach((m) => { gravar[m] ||= h.meses[m]!; });
  const campos = Object.entries(gravar).flatMap(([m, t]) => [m, cifrar(JSON.stringify(t), USO)]);
  if (campos.length) try { await cmd(c, ['HSET', CHAVE, ...campos]); } catch { console.error('histórico não gravado'); }
  return { ...d, transactions: transacoes };
}
