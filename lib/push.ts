import crypto from 'crypto';

export interface Inscricao { endpoint: string; keys: { p256dh: string; auth: string } }

const b64 = (s: string): Buffer => Buffer.from(s, 'base64url');
const hkdf = (ikm: Buffer | string, sal: Buffer | string, info: Buffer | string, n: number): Buffer => Buffer.from(crypto.hkdfSync('sha256', ikm, sal, info, n));
const SERVICOS = /^(?:[\w-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

/** Só aceita os serviços de push dos navegadores, para o servidor não ser usado para chamar outros endereços. */
export function inscricaoOk(s: unknown): s is Inscricao {
  const i = s as Inscricao | null;
  if (!i || typeof i.endpoint !== 'string' || i.endpoint.length > 1024 || typeof i.keys?.p256dh !== 'string' || typeof i.keys?.auth !== 'string') return false;
  try {
    const u = new URL(i.endpoint), p = b64(i.keys.p256dh);
    return u.protocol === 'https:' && !u.port && SERVICOS.test(u.hostname) && p.length === 65 && p[0] === 4 && b64(i.keys.auth).length === 16;
  } catch (e) { return false; }
}

/** O par de chaves sai do SESSION_SECRET, então não há mais uma variável para cadastrar. */
function vapid(): { publica: string; jwk: crypto.JsonWebKey } {
  const d = hkdf(process.env.SESSION_SECRET!, 'cora', 'vapid', 32), e = crypto.createECDH('prime256v1');
  e.setPrivateKey(d);
  const p = e.getPublicKey();
  return { publica: p.toString('base64url'), jwk: { kty: 'EC', crv: 'P-256', d: d.toString('base64url'), x: p.subarray(1, 33).toString('base64url'), y: p.subarray(33).toString('base64url') } };
}
export const chavePublica = (): string => vapid().publica;

/** RFC 8291: só o aparelho inscrito consegue abrir o conteúdo, nem a Apple lê. */
export function trancar(texto: string, keys: Inscricao['keys'], par?: { privada: Buffer; sal: Buffer }): Buffer {
  const e = crypto.createECDH('prime256v1'), aparelho = b64(keys.p256dh), sal = par ? par.sal : crypto.randomBytes(16);
  if (par) e.setPrivateKey(par.privada); else e.generateKeys();
  const minha = e.getPublicKey();
  const ikm = hkdf(e.computeSecret(aparelho), b64(keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), aparelho, minha]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(ikm, sal, 'Content-Encoding: aes128gcm\0', 16), hkdf(ikm, sal, 'Content-Encoding: nonce\0', 12));
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
  const topo = Buffer.alloc(5);
  topo.writeUInt32BE(4096); topo[4] = minha.length;
  return Buffer.concat([sal, topo, minha, dados]);
}

/** Devolve false quando o aparelho cancelou a inscrição e ela pode ser apagada. */
export async function enviar(i: Inscricao, aviso: { titulo: string; texto: string; tag: string; ir?: string }): Promise<boolean> {
  const v = vapid(), parte = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo = parte({ typ: 'JWT', alg: 'ES256' }) + '.' + parte({ aud: new URL(i.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://github.com/anac-borba/Cora' });
  const assinatura = crypto.sign('sha256', Buffer.from(corpo), { key: crypto.createPrivateKey({ key: v.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const r = await fetch(i.endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'vapid t=' + corpo + '.' + assinatura + ', k=' + v.publica, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal' },
    body: new Uint8Array(trancar(JSON.stringify(aviso), i.keys))
  });
  if (r.status === 404 || r.status === 410) return false;
  if (!r.ok) throw new Error('push_http_' + r.status);
  return true;
}
