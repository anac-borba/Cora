export interface Kv { url: string; token: string }

export function kv(): Kv | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export async function cmd(c: Kv, args: (string | number)[]): Promise<{ result?: string | number | null | Array<string | number | null> }> {
  const r = await fetch(c.url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(args.map(String)),
    signal: AbortSignal.timeout(5000)
  });
  if (!r.ok) throw new Error('kv_http_' + r.status);
  return await r.json() as { result?: string | number | null | Array<string | number | null> };
}
