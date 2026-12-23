'use strict';
// Dados do usuário (metas, regras, lançamentos manuais...): valores padrão, leitura e gravação.
// Sem tela e sem estado global: fetch e armazenamento chegam como argumentos, para poder testar (tests/armazenamento.test.ts).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LumiereStorage = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const KEY = 'mg-store';

  const defaultStore = () => ({ manual: [], rules: {}, goals: [], budget: null, cofrinho: null, fixedHidden: {}, catCount: 2, cats: null, hidden: {}, hideKeys: {}, notes: {}, invest: { rate: 13, monthly: null }, look: { accent: 'blue', face: 'big', body: 'classic' } });

  // Campos que faltam (de versões antigas) ficam com o valor padrão.
  const withDefaults = (o) => Object.assign(defaultStore(), o);

  function readLocal(storage) {
    try { const raw = storage.getItem(KEY); return raw ? withDefaults(JSON.parse(raw)) : null; } catch (e) { return null; }
  }
  const writeLocal = (storage, store) => { try { storage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignorado */ } };

  // Grava na nuvem. Rejeita se o servidor recusar.
  function put(fetchFn, store) {
    return fetchFn('/api/store', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ store }) })
      .then((r) => { if (!r.ok) throw new Error('save_failed'); });
  }

  // Devolve { store, mode, migrate }. mode "server" = guardado na nuvem; "local" = só neste aparelho.
  // migrate = a nuvem estava vazia e o aparelho tinha dados: quem chamou deve enviá-los (só na primeira vez).
  async function load(fetchFn, storage) {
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
    } catch (e) { /* cai para o modo local */ }
    return { store: readLocal(storage) || defaultStore(), mode: 'local', migrate: false };
  }

  return { KEY, defaultStore, withDefaults, readLocal, writeLocal, put, load };
});
