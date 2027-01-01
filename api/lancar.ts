import crypto from 'crypto';
import { parseMessage, parseVarios, suggestCategory } from '../front/conversa';
import type { Lancamento, Pedido } from '../front/tipos';
import { parseNum } from '../front/calc';
import { sessaoAtiva } from '../lib/acesso';
import { apagar, cabe, criar, errou, existe, lancar, preso, vale } from '../lib/atalho';
import { clientIp, readJson, sameOrigin, send } from '../lib/http';
import { kv } from '../lib/kv';
import { configOk } from '../lib/session';
import type { Req, Res } from '../lib/types';

type Anotavel = Extract<Pedido, { type: 'add' | 'income' | 'parc' }>;
const centavos = (n: number): number => Math.round(n * 100) / 100;
const reais = (n: number): string => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function ler(body: { texto?: unknown; valor?: unknown; loja?: unknown }, hoje: string): Anotavel[] {
  if (body.valor !== undefined) {
    const amount = centavos(parseNum(String(body.valor).replace(/[^\d.,]/g, ''))), desc = String(body.loja || '').trim().slice(0, 60) || 'Compra';
    return amount > 0 ? [{ type: 'add', amount, desc, method: 'Cartão', ago: 0 }] : [];
  }
  const t = String(body.texto || '').slice(0, 200), varios = parseVarios(t, hoje);
  if (varios) return varios;
  const r = parseMessage(t, hoje) || parseMessage('gastei ' + t, hoje);
  return r && (r.type === 'add' || r.type === 'income' || r.type === 'parc') ? [r] : [];
}

/** Com sessão, liga e desliga o atalho do iPhone. Com a chave do atalho, só acrescenta lançamentos: a resposta repete o que foi dito e nunca traz dados do app. */
export default async function handler(req: Req, res: Res): Promise<void> {
  if (!configOk().ok) return send(res, 500, { error: 'config' });
  const c = kv();
  try {
    if (req.method === 'GET') return (await sessaoAtiva(req)) ? send(res, 200, { pode: !!c, ligado: c ? await existe(c) : false }) : send(res, 401, { error: 'auth' });
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!c) return send(res, 409, { error: 'sem_redis' });
    let body;
    try { body = await readJson(req, 2048); } catch { return send(res, 413, { error: 'too_large' }); }
    if (!body || typeof body !== 'object') return send(res, 400, { error: 'bad_request' });
    if (body.acao) {
      if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });
      if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
      if (body.acao === 'ligar') return send(res, 200, { chave: await criar(c) });
      if (body.acao === 'desligar') { await apagar(c); return send(res, 200, { ok: true }); }
      return send(res, 400, { error: 'bad_request' });
    }
    const ip = clientIp(req);
    if (await preso(c, ip)) return send(res, 429, { resposta: 'Muitas tentativas. Tente mais tarde.' });
    if (typeof body.chave !== 'string' || !(await vale(c, body.chave))) { await errou(c, ip); return send(res, 401, { resposta: 'A chave deste atalho não vale mais. Crie outra no Cora.' }); }
    if (!(await cabe(c))) return send(res, 429, { resposta: 'Muitos lançamentos nesta hora.' });
    const agora = new Date(Date.now() - 3 * 3600_000), dia = (ago: number): string => new Date(agora.getTime() - ago * 86400_000).toISOString().slice(0, 10);
    const pedidos = ler(body, dia(0));
    if (!pedidos.length) return send(res, 422, { resposta: 'Não entendi. Diga, por exemplo: 30 na padaria.' });
    const novos = pedidos.map((r): Lancamento => {
      const inc = r.type === 'income', parte = r.type === 'add' && r.split && r.split > 1 ? centavos(r.amount / r.split) : 0, method = r.type === 'parc' ? 'Cartão' : r.method || (inc ? 'Pix' : 'Cartão');
      return {
        id: 'm' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), kind: inc ? 'income' : 'expense', date: dia(r.ago), desc: r.desc, amount: parte || r.amount, method,
        ...(inc ? {} : { category: suggestCategory(r.desc, []) }), ...(parte && { total: r.amount }), ...(r.type === 'parc' && { parc: r.n }), ...(method !== 'Dinheiro' && { wait: true, seen: [] })
      };
    });
    if (!(await lancar(c, novos))) return send(res, 503, { resposta: 'Não consegui salvar agora. Tente de novo.' });
    return send(res, 200, { resposta: 'Anotado: ' + novos.map((n) => n.desc + ', ' + reais(n.amount)).join('; ') + '.' });
  } catch (e) {
    return send(res, 502, { resposta: 'Não consegui salvar agora. Tente de novo.' });
  }
}
