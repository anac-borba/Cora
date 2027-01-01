import { demoData } from '../lib/demo';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
(window as unknown as { CORA_LOGOS: string }).CORA_LOGOS = 'https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=128&url=https://';
const realFetch = window.fetch.bind(window);

window.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input), location.href);
  if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
  switch (url.pathname) {
    case '/api/data': return json(demoData());
    case '/api/store': return json({ mode: 'local' });
    case '/api/lancar': return json({ pode: false, ligado: false });
    case '/api/aparelhos': return json({ mode: 'local' });
    case '/api/codigo': return json({ disponivel: false, ligado: false });
    case '/api/avisos': return json({ chave: null });
    case '/api/logout': return json({ ok: true });
    case '/api/webauthn': return init?.method === 'POST' ? json({ error: 'demo' }, 400) : json({ enabled: false });
    default: return json({ error: 'demo' }, 404);
  }
};
