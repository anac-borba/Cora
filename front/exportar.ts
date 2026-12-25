import type { Dados, Guardado, Tx } from './tipos';
import { b64, bytes, deB64, destrancar, sorteio, texto, trancar, type Trancado } from './cofre';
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

const ANTIGA = 'mg-offline', COFRE = 'mg-cofre', SNAP = 'mg-snap';
const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };
interface Cofre { publica: string; privada: Trancado }
interface CopiaTrancada { at: number; chave: string; iv: string; dados: string }
export interface Copia {
  isOn: () => boolean;
  temCopia: () => boolean;
  aberta: () => boolean;
  save: (data: Dados) => Promise<void>;
  load: (senha?: string) => Promise<{ at: number; data: Dados } | null>;
  clear: () => void;
  turnOn: (data: Dados, senha: string) => Promise<void>;
  turnOff: () => void;
  semSenha: () => boolean;
}

/**
 * A cópia é trancada com uma chave pública, então cada atualização é guardada sem pedir a senha.
 * A chave que abre fica trancada com a senha, e sem ela não dá para ler nada.
 */
export function offline(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): Copia {
  const safe = <T>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };
  const ler = <T>(k: string): T | null => safe(() => JSON.parse(storage.getItem(k) || 'null') as T | null, null);
  let privada: CryptoKey | null = null;
  return {
    isOn: () => !!ler<Cofre>(COFRE),
    temCopia: () => !!ler<Cofre>(COFRE) && !!ler<CopiaTrancada>(SNAP),
    aberta: () => privada !== null,
    async save(data) {
      const c = ler<Cofre>(COFRE);
      if (!c) return;
      try {
        const at = Date.now(), aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']), iv = sorteio(12);
        const dados = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bytes(String(at)) }, aes, bytes(JSON.stringify(data)));
        const publica = await crypto.subtle.importKey('spki', deB64(c.publica), RSA, false, ['encrypt']);
        const chave = await crypto.subtle.encrypt(RSA, publica, await crypto.subtle.exportKey('raw', aes));
        if (ler<Cofre>(COFRE)?.publica === c.publica) storage.setItem(SNAP, JSON.stringify({ at, chave: b64(chave), iv: b64(iv), dados: b64(dados) } satisfies CopiaTrancada));
      } catch { return; }
    },
    async load(senha) {
      const c = ler<Cofre>(COFRE), s = ler<CopiaTrancada>(SNAP);
      if (!c || !s) return null;
      if (!privada) {
        if (senha === undefined) return null;
        privada = await crypto.subtle.importKey('pkcs8', await destrancar(c.privada, senha), RSA, false, ['decrypt']);
      }
      const aes = await crypto.subtle.importKey('raw', await crypto.subtle.decrypt(RSA, privada, deB64(s.chave)), 'AES-GCM', false, ['decrypt']);
      const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(s.iv), additionalData: bytes(String(s.at)) }, aes, deB64(s.dados));
      return { at: s.at, data: JSON.parse(texto(claro)) as Dados };
    },
    clear() { safe(() => storage.removeItem(SNAP), undefined); },
    async turnOn(data, senha) {
      const par = await crypto.subtle.generateKey({ ...RSA, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
      const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', par.privateKey));
      const cofre: Cofre = { publica: b64(await crypto.subtle.exportKey('spki', par.publicKey)), privada: await trancar(pkcs8, senha) };
      storage.setItem(COFRE, JSON.stringify(cofre));
      privada = null;
      await this.save(data);
    },
    turnOff() { privada = null; safe(() => { storage.removeItem(COFRE); storage.removeItem(ANTIGA); }, undefined); this.clear(); },
    /** Apaga a cópia sem criptografia deixada por versões antigas e diz se ela existia. */
    semSenha() {
      return safe(() => { if (storage.getItem(ANTIGA) !== '1') return false; storage.removeItem(ANTIGA); if (!this.isOn()) storage.removeItem(SNAP); return true; }, false);
    }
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
