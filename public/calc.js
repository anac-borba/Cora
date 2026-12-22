'use strict';
// Contas do app, sem tela e sem estado: recebem dados e devolvem números.
// Ficam separadas para poderem ser testadas (tests/calc.test.ts).
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OpusCalc = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const pad = (n) => String(n).padStart(2, '0');
  const sum = (a) => a.reduce((s, t) => s + t.amount, 0);

  // Meses no formato "AAAA-MM".
  const addM = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const diffM = (a, b) => { const [ya, ma] = a.split('-').map(Number); const [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + (mb - ma); };

  // Lê valores digitados: "R$ 1.234,56", "1234,56", "12.50".
  function parseNum(s) {
    s = String(s == null ? '' : s).trim().replace(/[R$\s]/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    const v = parseFloat(s);
    return isFinite(v) && v >= 0 ? v : 0;
  }

  // Orçamento: o definido por ela ou a média recente + 10%, arredondada para cima em R$ 100.
  function budgetValue(manual, avg) {
    if (manual > 0) return manual;
    return avg > 0 ? Math.max(500, Math.ceil((avg * 1.1) / 100) * 100) : 3000;
  }

  // Parcela pela tabela Price (juros ao mês, em fração). Sem juros, divide igual.
  const installment = (P, rate, n) => (rate > 0 ? (P * rate) / (1 - Math.pow(1 + rate, -n)) : P / n);

  // Gastos fixos: parcelas em andamento + o que se repete todo mês com valor parecido.
  function detectFixed(txs, cur, opts) {
    const hidden = (opts && opts.hidden) || {};
    const marked = (opts && opts.marked) || {};
    const items = [];
    const ym = (t) => t.date.slice(0, 7);
    const newest = (a, b) => b.date.localeCompare(a.date);
    const typeOf = (cat) => (cat === 'Assinaturas' ? 'sub' : cat === 'Contas e planos' ? 'bill' : 'other');
    const isInst = (t) => !!(t.inst && t.inst.total > 1);

    const ig = {};
    txs.filter((t) => t.kind === 'expense' && isInst(t)).forEach((t) => {
      const k = t.key + '#' + t.inst.total;
      (ig[k] = ig[k] || []).push(t);
    });
    Object.keys(ig).forEach((k) => {
      if (hidden[k]) return;
      const last = ig[k].filter((t) => ym(t) <= cur).sort(newest)[0];
      if (!last || diffM(ym(last), cur) > 1) return;
      const remaining = Math.max(0, last.inst.total - last.inst.n);
      const endOffset = ym(last) === cur ? remaining : remaining - 1;
      if (endOffset < 0) return;
      items.push({ type: 'inst', key: k, desc: last.desc, amount: last.amount, n: last.inst.n, total: last.inst.total, endOffset, day: Number(last.date.slice(8, 10)) });
    });

    const from = addM(cur, -5);
    const groups = {};
    txs.filter((t) => t.kind === 'expense' && !t.manual && !isInst(t) && ym(t) >= from && ym(t) <= cur)
      .forEach((t) => { (groups[t.key] = groups[t.key] || []).push(t); });
    Object.keys(groups).forEach((k) => {
      if (hidden[k]) return;
      const arr = groups[k];
      const months = Array.from(new Set(arr.map(ym))).sort();
      if (months.length < 3) return;
      if (diffM(months[months.length - 1], cur) > 1) return;
      if (arr.length > months.length * 1.3) return;
      const amts = arr.map((t) => t.amount).sort((a, b) => a - b);
      const med = amts[Math.floor(amts.length / 2)];
      const type = typeOf(arr[0].category);
      if (!(med > 0) || (amts[amts.length - 1] - amts[0]) / med > (type === 'other' ? 0.15 : 0.35)) return;
      const latest = arr.slice().sort(newest)[0];
      items.push({ type, key: k, desc: latest.desc, amount: latest.amount, day: Number(latest.date.slice(8, 10)), method: latest.method });
    });

    Object.keys(marked).forEach((k) => {
      if (!marked[k]) return;
      const ex = items.find((x) => x.key === k);
      if (ex) { ex.marked = true; return; }
      const latest = txs.filter((t) => t.kind === 'expense' && t.key === k).sort(newest)[0];
      if (!latest) return;
      items.push({ type: typeOf(latest.category), key: k, desc: latest.desc, amount: latest.amount, day: Number(latest.date.slice(8, 10)), method: latest.method, marked: true });
    });
    // at(i): total de gastos fixos daqui a i meses (parcelas saem quando acabam).
    return { items, at: (i) => items.reduce((s, x) => (x.type === 'inst' && i > x.endOffset ? s : s + x.amount), 0) };
  }

  // Encaixa uma compra nos próximos 13 meses e acha o mês mais apertado.
  function projectPurchase(sc, variable, fixed, budget) {
    const totals = Array.from({ length: 13 }, (_, i) => variable + fixed.at(i) + (i >= sc.start && i < sc.start + sc.n ? sc.parcela : 0));
    let worst = 0;
    totals.forEach((v, i) => { if (v > totals[worst]) worst = i; });
    return { totals, worst, gap: budget - totals[worst] };
  }

  // Juros compostos: taxa anual (%) para mensal, saldo futuro e meses até a meta.
  const mRate = (aa) => Math.pow(1 + aa / 100, 1 / 12) - 1;
  function fv(b, p, aa, n) {
    const i = mRate(aa);
    if (!(i > 0)) return b + p * n;
    const g = Math.pow(1 + i, n);
    return b * g + p * ((g - 1) / i);
  }
  function monthsTo(target, b, p, aa) {
    if (b >= target) return 0;
    for (let n = 1; n <= 600; n++) if (fv(b, p, aa, n) >= target) return n;
    return null;
  }

  return { sum, addM, diffM, parseNum, budgetValue, installment, detectFixed, projectPurchase, mRate, fv, monthsTo };
});
