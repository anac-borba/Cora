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

function abrir(texto: string, uso: string, segredo: string): string | null {
  const b = Buffer.from(texto.slice(PREFIXO.length), 'base64url');
  if (!cifrado(texto) || b.length < 28) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', chave(segredo, uso), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch { return null; }
}
/** Diz se o texto só abre com o segredo anterior e, por isso, precisa ser trancado de novo. */
export const chaveAntiga = (texto: string, uso: string): boolean => abrir(texto, uso, segredos()[0]!) === null;

/** Tenta também o segredo anterior, para trocar SESSION_SECRET sem perder os dados. */
export function decifrar(texto: string, uso: string): string {
  for (const s of segredos()) { const t = abrir(texto, uso, s); if (t !== null) return t; }
  throw new ChaveErrada();
}
