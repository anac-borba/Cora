import type { Guardado, Tx } from './tipos';
import { bytes, destrancar, texto, trancar } from './cofre';
/** Um texto que começa com = + - @ viraria fórmula no Excel; o apóstrofo faz valer como texto. */
const textoSeguro = (v: string): string => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);
const q = (v: unknown): string => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';

export function csvFrom(txs: Tx[], isFixed: (t: Tx) => boolean): string {
  const rows = [['Data', 'Descrição', 'Valor', 'Tipo', 'Categoria', 'Forma', 'Parcela', 'Fixo']].concat(
    txs.slice().sort((a, b) => b.date.localeCompare(a.date)).map((t) => [
      t.date, textoSeguro(t.desc), (t.dir === 'out' ? -t.amount : t.amount).toFixed(2).replace('.', ','),
      t.kind === 'expense' ? 'Gasto' : t.kind === 'income' ? 'Entrada' : 'Interno',
      textoSeguro(t.category || ''), t.method || '', t.inst ? t.inst.n + '/' + t.inst.total : '', isFixed(t) ? 'sim' : '']));
  return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}

const BACKUP_APP = 'cora';
const BACKUP_ANTIGOS = ['tsumi', 'lumiere'];
export function backupFrom(store: Guardado, now?: number): string {
  return JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: new Date(now == null ? Date.now() : now).toISOString(), store }, null, 2);
}
export function parseBackup(text: string): Partial<Guardado> {
  let o;
  try { o = JSON.parse(String(text)); } catch { throw new Error('O arquivo não é um backup válido (JSON ilegível).'); }
  if (!o || (o.app !== BACKUP_APP && !BACKUP_ANTIGOS.includes(o.app))) throw new Error('Este arquivo não é um backup do Cora.');
  if (o.version === 2 && o.trancado) throw new Error('Este backup tem senha.');
  if (o.version !== 1) throw new Error('Versão de backup não suportada.');
  if (!o.store || typeof o.store !== 'object' || Array.isArray(o.store)) throw new Error('O backup está sem dados.');
  return o.store;
}

export async function backupComSenha(store: Guardado, senha: string, now?: number): Promise<string> {
  const claro = backupFrom(store, now);
  return JSON.stringify({ app: BACKUP_APP, version: 2, exportedAt: JSON.parse(claro).exportedAt, trancado: await trancar(bytes(claro), senha) }, null, 2);
}
export function backupTemSenha(text: string): boolean {
  try { const o = JSON.parse(text); return !!o && o.app === BACKUP_APP && o.version === 2 && !!o.trancado; } catch { return false; }
}
export async function abrirBackup(text: string, senha: string): Promise<Partial<Guardado>> {
  return parseBackup(texto(await destrancar(JSON.parse(text).trancado, senha)));
}
