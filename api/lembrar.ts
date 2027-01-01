import crypto from 'crypto';
import { carregar } from '../lib/carregar';
import { cifrado, decifrar } from '../lib/cifra';
import { send } from '../lib/http';
import { apagar, inscritos } from '../lib/inscritos';
import { cmd, kv } from '../lib/kv';
import { lembretes } from '../lib/lembretes';
import { creds } from '../lib/pluggy';
import { enviar } from '../lib/push';
import { configOk } from '../lib/session';
import type { Req, Res } from '../lib/types';

const DIA = 86400, FUSO = 'America/Sao_Paulo';
const igual = (a: string, b: string): boolean => { const h = (s: string) => crypto.createHash('sha256').update(s).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

/** Chamado pela Vercel uma vez por dia. Sem CRON_SECRET, qualquer um pode chamar, mas só a primeira chamada do dia depois das 8h faz algo, e a resposta nunca traz dados. */
export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'GET') return send(res, 405, { error: 'method' });
  const segredo = process.env.CRON_SECRET, c = kv();
  if (segredo && !igual(String(req.headers.authorization || ''), 'Bearer ' + segredo)) return send(res, 401, { error: 'auth' });
  if (!c || process.env.DEMO === '1' || !configOk().ok) return send(res, 200, { ok: true });
  const agora = new Date(Date.now()), hoje = agora.toLocaleDateString('en-CA', { timeZone: FUSO });
  if (!segredo && Number(agora.toLocaleTimeString('en-GB', { timeZone: FUSO, hour: '2-digit', hour12: false }).slice(0, 2)) < 8) return send(res, 200, { ok: true });

  const trava = 'cora:avisos:dia:' + hoje, ch = creds();
  let peguei = false;
  try {
    if (ch.missing.length || (await cmd(c, ['EXISTS', trava])).result) return send(res, 200, { ok: true });
    if ((await cmd(c, ['SET', 'cora:avisos:tentativa', '1', 'NX', 'EX', 300])).result !== 'OK') return send(res, 200, { ok: true });
    const quem = await inscritos(c);
    if (!quem.length) return send(res, 200, { ok: true });
    const salvo = (await cmd(c, ['GET', 'meus-gastos:store:v1'])).result;
    const guardado = salvo ? JSON.parse(cifrado(String(salvo)) ? decifrar(String(salvo), 'store') : String(salvo)) : {};
    const lista = lembretes(await carregar(ch), guardado, hoje);
    peguei = (await cmd(c, ['SET', trava, '1', 'NX', 'EX', 2 * DIA])).result === 'OK';
    if (!peguei) return send(res, 200, { ok: true });
    for (const l of lista) {
      const marca = 'cora:avisos:foi:' + crypto.createHash('sha256').update(l.id).digest('base64url').slice(0, 22);
      if ((await cmd(c, ['SET', marca, '1', 'NX', 'EX', 400 * DIA])).result !== 'OK') continue;
      let chegou = false;
      for (const i of quem) {
        try { if (await enviar(i.sub, { titulo: l.titulo[i.lingua], texto: l.texto[i.lingua], tag: l.id, ir: l.ir })) chegou = true; else await apagar(c, i); } catch (e) { console.error('aviso não enviado', e instanceof Error ? e.message : ''); }
      }
      if (!chegou) await cmd(c, ['DEL', marca]);
    }
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 502, { error: 'lembrar' });
  }
}
