'use strict';
// Exportação em CSV e cópia offline opcional, sem tela: recebem dados e devolvem texto ou gravam
// num armazenamento recebido como argumento. Separados do app.js para serem testados (tests/exportar.test.ts).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CoraExport = api;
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

  // Backup dos dados do usuário (lançamentos, categorias, metas, ajustes) em JSON. Não leva dados do banco.
  const BACKUP_APP = 'cora';
  const BACKUP_ANTIGOS = ['tsumi', 'lumiere']; // nomes anteriores do app: backups já baixados continuam valendo
  function backupFrom(store, now) {
    return JSON.stringify({ app: BACKUP_APP, version: 1, exportedAt: new Date(now == null ? Date.now() : now).toISOString(), store }, null, 2);
  }
  // Lê um backup e devolve o objeto de dados, ou lança um erro com mensagem em português.
  function parseBackup(text) {
    let o;
    try { o = JSON.parse(String(text)); } catch (e) { throw new Error('O arquivo não é um backup válido (JSON ilegível).'); }
    if (!o || (o.app !== BACKUP_APP && !BACKUP_ANTIGOS.includes(o.app))) throw new Error('Este arquivo não é um backup do Cora.');
    if (o.version !== 1) throw new Error('Versão de backup não suportada.');
    if (!o.store || typeof o.store !== 'object' || Array.isArray(o.store)) throw new Error('O backup está sem dados.');
    return o.store;
  }

  return { csvFrom, offline, backupFrom, parseBackup };
});
