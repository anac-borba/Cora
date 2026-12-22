'use strict';
// Exportação em CSV e cópia offline opcional, sem tela: recebem dados e devolvem texto ou gravam
// num armazenamento recebido como argumento. Separados do app.js para serem testados (tests/exportar.test.ts).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TsumiExport = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';

  // CSV que abre direto no Excel em português: BOM, ponto e vírgula e vírgula decimal.
  function csvFrom(txs, isFixed) {
    const rows = [['Data', 'Descrição', 'Valor', 'Tipo', 'Categoria', 'Forma', 'Parcela', 'Fixo']].concat(
      txs.slice().sort((a, b) => b.date.localeCompare(a.date)).map((t) => [
        t.date, t.desc, (t.dir === 'out' ? -t.amount : t.amount).toFixed(2).replace('.', ','),
        t.kind === 'expense' ? 'Gasto' : t.kind === 'income' ? 'Entrada' : 'Interno',
        t.category || '', t.method || '', t.inst ? t.inst.n + '/' + t.inst.total : '', isFixed(t) ? 'sim' : '']));
    return '\ufeff' + rows.map((r) => r.map(q).join(';')).join('\r\n');
  }

  // Cópia offline opcional: desligada por padrão; só guarda quando a pessoa liga a opção.
  const FLAG = 'mg-offline', SNAP = 'mg-snap';
  function offline(storage) {
    const safe = (f, d) => { try { return f(); } catch (e) { return d; } };
    return {
      isOn: () => safe(() => storage.getItem(FLAG) === '1', false),
      save(data) { safe(() => { if (this.isOn()) storage.setItem(SNAP, JSON.stringify({ at: Date.now(), data })); }); },
      load() { return safe(() => { if (!this.isOn()) return null; const s = JSON.parse(storage.getItem(SNAP) || 'null'); return s && s.data ? s : null; }, null); },
      clear() { safe(() => storage.removeItem(SNAP)); },
      turnOn(data) { safe(() => storage.setItem(FLAG, '1')); this.save(data); },
      turnOff() { safe(() => storage.removeItem(FLAG)); this.clear(); }
    };
  }

  return { csvFrom, offline };
});
