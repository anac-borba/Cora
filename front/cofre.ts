const ITER = 600_000;
type Bytes = Uint8Array<ArrayBuffer>;
export interface Trancado { kdf: 'PBKDF2-SHA256'; iter: number; salt: string; iv: string; dados: string }
export class SenhaErrada extends Error { constructor() { super('Senha incorreta.'); } }

const utf8 = (s: string): Bytes => new TextEncoder().encode(s) as Bytes;
export const b64 = (b: ArrayBuffer | Bytes): string => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
export const deB64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const sorteio = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

async function chaveDa(senha: string, salt: Bytes, iter: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', utf8(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function trancar(dados: Bytes, senha: string): Promise<Trancado> {
  const salt = sorteio(16), iv = sorteio(12);
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveDa(senha, salt, ITER), dados);
  return { kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), dados: b64(c) };
}

export async function destrancar(t: Trancado, senha: string): Promise<Bytes> {
  if (!t || t.kdf !== 'PBKDF2-SHA256' || !(t.iter >= 100_000 && t.iter <= 5_000_000)) throw new Error('Formato de criptografia não suportado.');
  const chave = await chaveDa(senha, deB64(t.salt), t.iter);
  try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(t.iv) }, chave, deB64(t.dados))); } catch { throw new SenhaErrada(); }
}

export const texto = (b: ArrayBuffer | Bytes): string => new TextDecoder().decode(b);
export const bytes = utf8;
