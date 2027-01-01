import type { Dados, Guardado, Mensagem } from './tipos';

export interface Instantaneo { data: Dados; store: Guardado; rev: string | null; at: number; chat?: Mensagem[] }
const LOJA = 'abrir', VALE_MS = 30 * 86400_000;

function banco<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, erro) => {
    const a = indexedDB.open('cora', 1);
    a.onupgradeneeded = () => { a.result.createObjectStore(LOJA); };
    a.onerror = () => erro(a.error);
    a.onsuccess = () => {
      const r = f(a.result.transaction(LOJA, modo).objectStore(LOJA));
      r.onsuccess = () => { ok(r.result); a.result.close(); };
      r.onerror = () => { erro(r.error); a.result.close(); };
    };
  });
}

/** Última leitura, trancada com uma chave que o navegador guarda e não deixa copiar para fora dele. */
export async function guardarInstantaneo(i: Instantaneo): Promise<void> {
  if (i.data.meta.demo) return;
  try {
    let chave = await banco<CryptoKey | undefined>('readonly', (s) => s.get('chave'));
    if (!chave) {
      const nova = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      await banco('readwrite', (s) => s.put(nova, 'chave'));
      chave = nova;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const dados = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(i)));
    await banco('readwrite', (s) => s.put({ iv, dados }, 'leitura'));
  } catch { return; }
}
export async function lerInstantaneo(): Promise<Instantaneo | null> {
  try {
    const [chave, l] = await Promise.all([banco<CryptoKey | undefined>('readonly', (s) => s.get('chave')), banco<{ iv: Uint8Array<ArrayBuffer>; dados: ArrayBuffer } | undefined>('readonly', (s) => s.get('leitura'))]);
    if (!chave || !l) return null;
    const i = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: l.iv }, chave, l.dados))) as Instantaneo;
    return Date.now() - i.at < VALE_MS && Array.isArray(i.data?.transactions) ? i : null;
  } catch { return null; }
}
export async function apagarInstantaneo(): Promise<void> {
  try { await banco('readwrite', (s) => s.clear()); } catch { return; }
}
