import crypto from 'crypto';

const PREFIXO = 'v1.';
export class ChaveErrada extends Error { constructor() { super('chave'); } }

const segredos = (): string[] => [process.env.SESSION_SECRET, process.env.SESSION_SECRET_ANTERIOR].filter((s): s is string => !!s);
const chave = (segredo: string, uso: string): Buffer => Buffer.from(crypto.hkdfSync('sha256', segredo, 'cora', 'cifra:' + uso, 32));

export const cifrado = (texto: string): boolean => texto.startsWith(PREFIXO);

/** `uso` separa as chaves: o que foi trancado para uma coisa não abre no lugar de outra. */
export function cifrar(texto: string, uso: string): string {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', chave(segredos()[0]!, uso), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return PREFIXO + Buffer.concat([iv, c.getAuthTag(), dados]).toString('base64url');
}

/** Tenta também o segredo anterior, para trocar SESSION_SECRET sem perder os dados. */
export function decifrar(texto: string, uso: string): string {
  const b = Buffer.from(texto.slice(PREFIXO.length), 'base64url');
  if (!cifrado(texto) || b.length < 28) throw new ChaveErrada();
  for (const s of segredos()) {
    try {
      const d = crypto.createDecipheriv('aes-256-gcm', chave(s, uso), b.subarray(0, 12), { authTagLength: 16 });
      d.setAuthTag(b.subarray(12, 28));
      return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
    } catch (e) { continue; }
  }
  throw new ChaveErrada();
}
