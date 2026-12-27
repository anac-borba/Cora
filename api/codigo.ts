import { sessaoAtiva, nomeDe } from '../lib/acesso';
import { avisar } from '../lib/aviso';
import { cifrar, decifrar } from '../lib/cifra';
import { codigoServe, desligar, disponivel, ligar, novoSegredo, segredoLigado } from '../lib/codigo';
import { readJson, sameOrigin, send } from '../lib/http';
import { errou, presoPor, senhaCerta } from '../lib/senha';
import type { Req, Res } from '../lib/types';

const VALE_MS = 15 * 60 * 1000;

export default async function handler(req: Req, res: Res): Promise<void> {
  if (!(await sessaoAtiva(req))) return send(res, 401, { error: 'auth' });
  if (!disponivel()) return send(res, 200, { disponivel: false, ligado: false });
  try {
    const atual = await segredoLigado();
    if (req.method === 'GET') return send(res, 200, { disponivel: true, ligado: !!atual });
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!sameOrigin(req)) return send(res, 403, { error: 'origin' });
    let body;
    try { body = await readJson(req, 2048); } catch (e) { return send(res, 413, { error: 'too_large' }); }
    const espera = await presoPor(req);
    if (espera > 0) return send(res, 429, { error: 'locked', retryInSec: espera });
    const acao = body && body.acao, codigo = String((body && body.codigo) || '');

    if (acao === 'novo' && !atual) {
      if (!senhaCerta(body.senha)) { await errou(req); return send(res, 403, { error: 'senha' }); }
      const segredo = novoSegredo();
      return send(res, 200, { segredo, token: cifrar(JSON.stringify({ segredo, exp: Date.now() + VALE_MS }), 'codigo-novo') });
    }
    if (acao === 'ligar' && !atual) {
      let novo: { segredo: string; exp: number };
      try { novo = JSON.parse(decifrar(String(body.token), 'codigo-novo')); } catch (e) { return send(res, 400, { error: 'token' }); }
      if (!(novo.exp > Date.now())) return send(res, 400, { error: 'token' });
      if (!(await codigoServe(novo.segredo, codigo))) { await errou(req); return send(res, 403, { error: 'codigo' }); }
      if (!(await ligar(novo.segredo))) return send(res, 409, { error: 'ligado' });
      await avisar('Código de 6 dígitos ligado (' + nomeDe(req) + ')');
      return send(res, 200, { ok: true });
    }
    if (acao === 'desligar' && atual) {
      if (!senhaCerta(body.senha) || !(await codigoServe(atual, codigo))) { await errou(req); return send(res, 403, { error: 'invalido' }); }
      await desligar();
      await avisar('Código de 6 dígitos desligado (' + nomeDe(req) + ')');
      return send(res, 200, { ok: true });
    }
    return send(res, 400, { error: 'bad_request' });
  } catch (e) {
    return send(res, 503, { error: 'indisponivel' });
  }
}
