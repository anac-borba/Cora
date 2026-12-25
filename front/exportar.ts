import type { Dados, Guardado, Tx } from './tipos';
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

const FLAG = 'mg-offline', SNAP = 'mg-snap';
export interface Copia {
  isOn: () => boolean;
  save: (data: Dados) => void;
  load: () => { at: number; data: Dados } | null;
  clear: () => void;
  turnOn: (data: Dados) => void;
  turnOff: () => void;
}

export function offline(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Copia {
  const safe = <T>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };
  return {
    isOn: () => safe(() => storage.getItem(FLAG) === '1', false),
    save(data) { safe(() => { if (this.isOn()) storage.setItem(SNAP, JSON.stringify({ at: Date.now(), data })); }, undefined); },
    load() { return safe(() => { if (!this.isOn()) return null; const s = JSON.parse(storage.getItem(SNAP) || 'null'); return s && s.data ? s : null; }, null); },
    clear() { safe(() => storage.removeItem(SNAP), undefined); },
    turnOn(data) { safe(() => storage.setItem(FLAG, '1'), undefined); this.save(data); },
    turnOff() { safe(() => storage.removeItem(FLAG), undefined); this.clear(); }
  };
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
  if (o.version !== 1) throw new Error('Versão de backup não suportada.');
  if (!o.store || typeof o.store !== 'object' || Array.isArray(o.store)) throw new Error('O backup está sem dados.');
  return o.store;
}
