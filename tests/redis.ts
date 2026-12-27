import { execFileSync, spawn, type ChildProcess } from 'child_process';
import net from 'net';

export const temRedis = (() => { try { execFileSync('redis-server', ['--version']); return true; } catch { return false; } })();

type Resp = string | number | null | Resp[];
function ler(b: Buffer, i = 0): [Resp, number] | null {
  const f = b.indexOf('\r\n', i);
  if (f < 0) return null;
  const linha = b.toString('utf8', i + 1, f), n = Number(linha);
  switch (String.fromCharCode(b[i]!)) {
    case '+': return [linha, f + 2];
    case '-': throw new Error(linha);
    case ':': return [n, f + 2];
    case '$': return n < 0 ? [null, f + 2] : b.length < f + 4 + n ? null : [b.toString('utf8', f + 2, f + 2 + n), f + 4 + n];
    default: {
      const itens: Resp[] = [];
      let p = f + 2;
      for (let k = 0; k < n; k++) { const r = ler(b, p); if (!r) return null; itens.push(r[0]); p = r[1]; }
      return [itens, p];
    }
  }
}
function comando(porta: number, args: string[]): Promise<Resp> {
  return new Promise((ok, erro) => {
    const s = net.connect(porta, '127.0.0.1');
    let b = Buffer.alloc(0);
    s.on('error', erro).on('data', (d) => { b = Buffer.concat([b, d]); try { const r = ler(b); if (r) { s.destroy(); ok(r[0]); } } catch (e) { s.destroy(); erro(e); } });
    s.write('*' + args.length + '\r\n' + args.map((a) => '$' + Buffer.byteLength(a) + '\r\n' + a + '\r\n').join(''));
  });
}

const portaLivre = (): Promise<number> => new Promise((ok, erro) => {
  const s = net.createServer().on('error', erro).listen(0, '127.0.0.1', () => { const { port } = s.address() as net.AddressInfo; s.close(() => ok(port)); });
});

/** Um Redis de verdade atrás da mesma interface HTTP do Upstash. */
export async function ligarRedis(): Promise<{ desligar: () => void; mandar: (...a: string[]) => Promise<Resp> }> {
  const porta = await portaLivre();
  const p: ChildProcess = spawn('redis-server', ['--port', String(porta), '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) { try { await comando(porta, ['PING']); break; } catch { await new Promise((r) => setTimeout(r, 50)); } }
  const url = 'http://upstash.teste', original = globalThis.fetch;
  process.env.KV_REST_API_URL = url;
  process.env.KV_REST_API_TOKEN = 't';
  globalThis.fetch = (async (u: string, init: { body: string }) => {
    if (u !== url) return original(u, init);
    return new Response(JSON.stringify({ result: await comando(porta, JSON.parse(init.body)) }));
  }) as typeof fetch;
  return {
    mandar: (...a) => comando(porta, a),
    desligar: () => { p.kill(); globalThis.fetch = original; delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; }
  };
}
