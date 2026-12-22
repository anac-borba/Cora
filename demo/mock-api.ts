// Demo pública: responde às chamadas /api/* dentro do próprio navegador, com dados fictícios.
// O site publicado é estático: não existe servidor, senha nem chave do banco atrás dele.
import { demoData } from '../lib/demo';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const realFetch = window.fetch.bind(window);

window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
  switch (url.pathname) {
    case '/api/data': return json(demoData());
    case '/api/store': return json({ mode: 'local' }); // o que a pessoa mexer fica só no navegador dela
    case '/api/logout': return json({ ok: true });
    case '/api/webauthn': return init?.method === 'POST' ? json({ error: 'demo' }, 400) : json({ enabled: false });
    default: return json({ error: 'demo' }, 404);
  }
};
