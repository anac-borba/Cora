import crypto from 'crypto';
import { nomeDe } from './acesso';
import { avisar } from './aviso';
import { clientIp } from './http';
import { geralPreso, lockedFor, registerFail, registrarGeral } from './ratelimit';
import type { Req } from './types';

export function senhaCerta(senha: unknown): boolean {
  const h = (s: string) => crypto.createHash('sha256').update(s).digest();
  return crypto.timingSafeEqual(h(typeof senha === 'string' ? senha : ''), h(process.env.APP_PASSWORD!));
}
export const presoPor = async (req: Req): Promise<number> => Math.max(await lockedFor(clientIp(req)), await geralPreso());

export async function errou(req: Req): Promise<void> {
  if (await registerFail(clientIp(req))) await avisar('Bloqueei um acesso depois de 5 tentativas erradas (' + nomeDe(req) + ')');
  if (await registrarGeral()) await avisar('Muitas tentativas de endereços diferentes. A entrada com senha ficou bloqueada por até 1 hora; o Face ID continua funcionando');
  await new Promise((r) => setTimeout(r, 600));
}
