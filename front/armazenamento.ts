import type { Guardado } from './tipos';
export const KEY = 'mg-store';

type Leitura = Pick<Storage, 'getItem'>;
type Escrita = Pick<Storage, 'setItem'>;

export const defaultStore = (): Guardado => ({ manual: [], rules: {}, goals: [], budget: null, cofrinho: null, fixedHidden: {}, catCount: 2, cats: null, hidden: {}, hideKeys: {}, notes: {}, invest: { rate: 13, monthly: null }, look: { accent: 'blue', face: 'big', body: 'classic' } });

type Obj = Record<string, unknown>;
const ehObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const mapa = (v: unknown, ok: (x: unknown) => boolean): Obj => (ehObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => ok(x))) : {});
const numero = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const lista = (v: unknown, ok: (x: Obj) => boolean): Obj[] => {
  const vistos = new Map<unknown, string>();
  return (Array.isArray(v) ? v : []).filter((x) => ehObj(x) && x.id != null && ok(x)).flatMap((x: Obj) => {
    const igual = JSON.stringify(x);
    let id = x.id;
    for (let n = 2; vistos.has(id); n++) {
      if (vistos.get(id) === igual) return [];
      id = `${x.id}-${n}`;
    }
    vistos.set(id, igual);
    return [id === x.id ? x : { ...x, id }];
  });
};
const texto = (v: unknown): boolean => typeof v === 'string';
const sim = (v: unknown): boolean => typeof v === 'boolean';

/** Descarta o que veio com formato errado de um backup ou da nuvem, para um campo ruim não impedir o app de abrir. */
export function limpar(o: Partial<Guardado>): Guardado {
  const p = defaultStore(), s: Obj = { ...p, ...(ehObj(o) ? o : {}) };
  s.manual = lista(s.manual, (m) => typeof m.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && texto(m.desc) && numero(m.amount) !== null);
  s.goals = lista(s.goals, (g) => ['target', 'saved', 'monthly'].every((k) => g[k] === undefined || numero(g[k]) !== null));
  s.rules = mapa(s.rules, texto); s.notes = mapa(s.notes, texto); s.fixedHidden = mapa(s.fixedHidden, sim);
  if (s.fixedMarked !== undefined) s.fixedMarked = mapa(s.fixedMarked, sim);
  (['names', 'onlyCat'] as const).forEach((k) => { if (s[k] !== undefined) s[k] = mapa(s[k], texto); });
  (['shares', 'limits'] as const).forEach((k) => { if (s[k] !== undefined) s[k] = mapa(s[k], (v) => (numero(v) ?? 0) > 0); });
  if (s.dueDays !== undefined) s.dueDays = mapa(s.dueDays, (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 31);
  (['yearly', 'bills'] as const).forEach((k) => { if (s[k] !== undefined) s[k] = mapa(s[k], sim); });
  if (s.owed !== undefined) s.owed = lista(s.owed, (d) => texto(d.who) && texto(d.desc) && texto(d.date) && (numero(d.amount) ?? 0) > 0);
  if (s.monthly !== undefined) s.monthly = lista(s.monthly, (d) => texto(d.desc) && (numero(d.amount) ?? 0) > 0 && (numero(d.day) ?? 0) >= 1);
  s.hidden = mapa(s.hidden, ehObj); s.hideKeys = mapa(s.hideKeys, ehObj);
  s.budget = numero(s.budget); s.cofrinho = numero(s.cofrinho); s.catCount = numero(s.catCount) ?? p.catCount;
  if (!Array.isArray(s.cats)) s.cats = null;
  s.invest = ehObj(s.invest) ? { rate: numero(s.invest.rate) ?? p.invest.rate, monthly: numero(s.invest.monthly), ...(s.invest.mine === true && { mine: true }) } : p.invest;
  s.look = Object.assign({}, p.look, mapa(s.look, texto));
  return s as unknown as Guardado;
}

export const withDefaults = limpar;

const MODO = 'mg-modo';
const lerModo = (storage: Leitura): string | null => { try { return storage.getItem(MODO); } catch { return null; } };
/** Lembra se este app usa a nuvem, para uma falha de leitura não ser confundida com o modo sem nuvem. */
export const gravarModo = (storage: Escrita, modo: string): void => { try { storage.setItem(MODO, modo); } catch { } };

export function readLocal(storage: Leitura): Guardado | null {
  try { const raw = storage.getItem(KEY); return raw ? withDefaults(JSON.parse(raw)) : null; } catch { return null; }
}
export const writeLocal = (storage: Escrita, store: Guardado): void => { try { storage.setItem(KEY, JSON.stringify(store)); } catch { } };

export type Resposta = { conflito?: false; rev: string | null } | { conflito: true; rev: string | null; store: Partial<Guardado> | null };

export async function put(fetchFn: typeof fetch, store: Guardado, rev?: string | null, aoSair = false): Promise<Resposta> {
  const body = JSON.stringify(rev === undefined ? { store } : { store, rev });
  const r = await fetchFn('/api/store', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body, keepalive: aoSair && body.length < 60000 });
  if (r.status === 409) { const j = await r.json(); return { conflito: true, rev: j.rev, store: j.store }; }
  if (!r.ok) throw new Error(r.status === 413 ? 'too_large' : 'save_failed');
  const j = await r.json().catch(() => null);
  return { rev: j && j.rev != null ? String(j.rev) : null };
}

export interface Carga { store: Guardado; mode: 'server' | 'local'; migrate: boolean; rev: string | null; falhou: boolean }

export async function load(fetchFn: typeof fetch, storage: Leitura): Promise<Carga> {
  try {
    const r = await fetchFn('/api/store', { credentials: 'same-origin' });
    if (r.ok) {
      const j = await r.json();
      if (j.mode !== 'local') {
        const rev = j.rev == null ? null : String(j.rev);
        if (j.store) return { store: withDefaults(j.store), mode: 'server', migrate: false, rev, falhou: false };
        const local = readLocal(storage);
        return { store: local || defaultStore(), mode: 'server', migrate: !!local, rev, falhou: false };
      }
      return { store: readLocal(storage) || defaultStore(), mode: 'local', migrate: false, rev: null, falhou: false };
    }
  } catch { }
  const nuvem = lerModo(storage) === 'server';
  return { store: (!nuvem && readLocal(storage)) || defaultStore(), mode: nuvem ? 'server' : 'local', migrate: false, rev: null, falhou: true };
}
