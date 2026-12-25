import type { Guardado } from './tipos';
export const KEY = 'mg-store';

type Leitura = Pick<Storage, 'getItem'>;
type Escrita = Pick<Storage, 'setItem'>;

export const defaultStore = (): Guardado => ({ manual: [], rules: {}, goals: [], budget: null, cofrinho: null, fixedHidden: {}, catCount: 2, cats: null, hidden: {}, hideKeys: {}, notes: {}, invest: { rate: 13, monthly: null }, look: { accent: 'blue', face: 'big', body: 'classic' } });

export const withDefaults = (o: Partial<Guardado>): Guardado => Object.assign(defaultStore(), o);

export function readLocal(storage: Leitura): Guardado | null {
  try { const raw = storage.getItem(KEY); return raw ? withDefaults(JSON.parse(raw)) : null; } catch { return null; }
}
export const writeLocal = (storage: Escrita, store: Guardado): void => { try { storage.setItem(KEY, JSON.stringify(store)); } catch { } };

export function put(fetchFn: typeof fetch, store: Guardado): Promise<void> {
  return fetchFn('/api/store', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store }) })
    .then((r) => { if (!r.ok) throw new Error('save_failed'); });
}

export async function load(fetchFn: typeof fetch, storage: Leitura): Promise<{ store: Guardado; mode: 'server' | 'local'; migrate: boolean }> {
  try {
    const r = await fetchFn('/api/store', { credentials: 'same-origin' });
    if (r.ok) {
      const j = await r.json();
      if (j.mode !== 'local') {
        if (j.store) return { store: withDefaults(j.store), mode: 'server', migrate: false };
        const local = readLocal(storage);
        return { store: local || defaultStore(), mode: 'server', migrate: !!local };
      }
    }
  } catch { }
  return { store: readLocal(storage) || defaultStore(), mode: 'local', migrate: false };
}
