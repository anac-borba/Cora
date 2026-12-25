import type { Mapa, Meta } from '../tipos';
import { item } from '../blocos';
import { addM, fv, goalPace, monthsTo, mRate, sum } from '../calc';
import { avgByCat, avgTotal, byCat, catLabel, DATA, expenseIn, fixed, holdings, incomeIn, invCfg, investTotals, plannedMonthly, state, STORE, surplusAvg } from '../estado';
import { locale as LOC } from '../idioma';
import { BRL, CUR, esc, mName, money } from '../util';

export const pct2 = (n: number): string => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
function monthsLabel(n: number | null): string {
  if (n == null) return 'mais de 50 anos';
  if (n === 0) return 'já atingida';
  if (n < 12) return n + (n > 1 ? ' meses' : ' mês');
  const y = Math.floor(n / 12), m = n % 12;
  return y + (y > 1 ? ' anos' : ' ano') + (m ? ' e ' + m + (m > 1 ? ' meses' : ' mês') : '');
}
function lineChart(a: number[], b: number[]): string {
  const W = 560, H = 190, pl = 6, pr = 6, pt = 10, pb = 24, n = a.length;
  const mx = Math.max.apply(null, a.concat(b).concat([1])) * 1.06;
  const x = (i: number): number => pl + ((W - pl - pr) * i) / (n - 1);
  const y = (v: number): number => pt + (H - pt - pb) * (1 - v / mx);
  const pts = (arr: number[]): string => arr.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
  const area = pts(a) + ' ' + x(n - 1).toFixed(1) + ',' + (H - pb) + ' ' + x(0).toFixed(1) + ',' + (H - pb);
  const ticks = [0, 6, 12, 18, 24].filter((i) => i < n).map((i) => '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') + '">' + (i === 0 ? 'hoje' : i + ' m') + '</text>').join('');
  return '<svg class="lc" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc('Projeção do saldo em ' + (n - 1) + ' meses: com aportes chega a ' + BRL(a[n - 1]) + ', só com rendimento a ' + BRL(b[n - 1])) + '">' +
    '<line class="gl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + (H - pb) + '" y2="' + (H - pb) + '"/><polygon class="ar" points="' + area + '"/><polyline class="ln-b" points="' + pts(b) + '"/><polyline class="ln-a" points="' + pts(a) + '"/>' + ticks + '</svg>';
}

export function viewInvest(): string {
  const c = invCfg();
  const B0 = holdings();
  const P = plannedMonthly();
  const rate = c.rate;
  const at = (n: number) => ({ n, com: fv(B0, P.v, rate, n), sem: fv(B0, 0, rate, n) });
  const hz = [6, 12, 24, 36].map(at);
  const yieldM = B0 * mRate(rate);
  const N = 24, sa: number[] = [], sb: number[] = [];
  for (let k = 0; k <= N; k++) { sa.push(fv(B0, P.v, rate, k)); sb.push(fv(B0, 0, rate, k)); }
  const h12 = hz[1];

  const inv = (DATA.investments || []).slice().sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const invRows = inv.length
    ? inv.map((i) => item(i.name, esc(i.subtype || i.type || 'Investimento') + (i.rate ? ' · ' + i.rate + '%' : ''), BRL(i.balance != null ? i.balance : i.amount))).join('')
    : '<p class="muted">O banco não enviou investimentos.</p>';
  const totals = investTotals();
  const manualNote = totals.cofrinho == null
    ? '<p class="note hr">O Itaú pode não enviar o Cofrinho. ' + ((STORE.cofrinho || 0) > 0 ? 'Saldo informado por você: <b style="color:var(--text)">' + BRL(STORE.cofrinho) + '</b>. ' : 'Se ele não aparece, informe o saldo à mão. ') + '<button type="button" class="linkbtn" data-act="cofrinho">' + ((STORE.cofrinho || 0) > 0 ? 'Atualizar saldo' : 'Informar saldo do Cofrinho') + '</button></p>'
    : '';

  const hero =
    '<section class="card hero"><div class="split"><div><h2 class="eyebrow">Guardado hoje</h2><div class="big" style="margin-top:6px">' + money(B0) + '</div>' +
    '<p class="small muted" style="margin-top:8px">' + (B0 > 0 ? 'Rende cerca de <b style="color:var(--text)">' + BRL(yieldM) + '</b> por mês, a ' + pct2(rate) + ' ao ano (estimativa)' : 'Informe o saldo do seu Cofrinho para ver as previsões') + '</p></div>' +
    '<div class="params"><button type="button" class="param" data-act="rate"><span class="k">Rendimento estimado</span><span class="v">' + pct2(rate) + ' a.a.</span></button>' +
    '<button type="button" class="param" data-act="aporte"><span class="k">Aporte mensal' + (P.auto ? ' (automático)' : '') + '</span><span class="v">' + BRL(P.v) + '</span></button></div></div></section>';

  const sens = (d: number): number => fv(B0, P.v, Math.max(0.1, rate + d), 12);
  const proj =
    '<section class="card"><div><h2>Previsão do seu saldo</h2><p class="sub">' + (P.v > 0 ? 'Guardando ' + BRL(P.v) + ' por mês' : 'Sem novos aportes, só rendimento') + ' · rendimento bruto de ' + pct2(rate) + ' ao ano</p></div>' +
    '<div class="stats">' + hz.map((h) => '<div><div class="k">Em ' + h.n + ' meses</div><div class="v">' + BRL(h.com) + '</div>' + (P.v > 0 ? '<div class="note">só rendimento: ' + BRL(h.sem) + '</div>' : '') + '</div>').join('') + '</div>' +
    lineChart(sa, sb) +
    '<div class="keys"><span><i style="background:var(--accent)"></i>' + (P.v > 0 ? 'Com aportes de ' + BRL(P.v) + '/mês' : 'Saldo previsto') + '</span>' + (P.v > 0 ? '<span><i style="background:var(--muted)"></i>Só com rendimento</span>' : '') + '</div>' +
    (B0 > 0 || P.v > 0
      ? '<div class="callout">Em 12 meses você teria cerca de <b>' + BRL(h12.com) + '</b>, sendo ' + BRL(P.v * 12) + ' guardados por você e ' + BRL(Math.max(0, h12.com - B0 - P.v * 12)) + ' de rendimento. Se a taxa for 2 pontos menor (' + pct2(Math.max(0.1, rate - 2)) + '), seriam ' + BRL(sens(-2)) + '; com 2 pontos a mais (' + pct2(rate + 2) + '), ' + BRL(sens(2)) + '.</div>'
      : '<div class="callout">Defina um aporte mensal ou informe o saldo do Cofrinho para ver a previsão.</div>') +
    '</section>';

  const base = avgTotal() || sum(expenseIn(CUR));
  const target = base * 6;
  const cover = base > 0 ? B0 / base : null;
  const rp = target > 0 ? Math.min(100, (B0 / target) * 100) : 0;
  const toGo = monthsTo(target, B0, P.v, rate);
  const reserve =
    '<section class="card"><div><h2>Reserva de emergência</h2><p class="sub">Meta comum: 6 meses do seu gasto médio</p></div>' +
    (base > 0
      ? '<div><div class="between"><span style="font-size:14px;font-weight:600">' + BRL(B0) + ' de ' + BRL(target) + '</span><b class="num">' + Math.round(rp) + '%</b></div><div class="bar lg" style="margin-top:8px"><i style="width:' + rp + '%;background:' + (rp >= 100 ? 'var(--good)' : 'var(--accent)') + '"></i></div>' +
        '<p class="note" style="margin-top:8px">Hoje cobre ' + (cover! >= 10 ? Math.round(cover!) : cover!.toFixed(1).replace('.', ',')) + ' meses de gastos (média de ' + BRL(base) + '/mês). ' + (rp >= 100 ? 'Meta atingida.' : 'Com o aporte e o rendimento atuais, você chega lá em ' + monthsLabel(toGo) + '.') + '</p></div>'
      : '<p class="muted">Preciso de alguns meses de gastos para calcular.</p>') + '</section>';

  const tips: string[] = [];
  const tip = (tone: 'warn' | 'ok' | 'good' | 'info', title: string, text: string): void => void tips.push('<div class="tip ' + tone + '"><div class="tip-t">' + esc(title) + '</div><div class="tip-x">' + esc(text) + '</div></div>');
  if (cover != null) {
    if (cover < 3) tip('warn', 'Reserva ainda curta', 'Seu saldo cobre ' + cover.toFixed(1).replace('.', ',') + ' meses de gastos. Antes de pensar em investimentos de maior risco, vale chegar a pelo menos 3 meses (' + BRL(base * 3) + ') e depois a 6.');
    else if (cover < 6) tip('ok', 'Reserva a caminho', 'Você já cobre ' + cover.toFixed(1).replace('.', ',') + ' meses. Faltam ' + BRL(Math.max(0, target - B0)) + ' para a meta de 6 meses.');
    else tip('good', 'Reserva completa', 'Seu saldo cobre ' + Math.floor(cover) + ' meses de gastos. O que passar disso pode ir para objetivos de prazo mais longo; compare opções como CDB, Tesouro Selic e LCI/LCA, olhando liquidez e imposto.');
  }
  const sMonth = sum(incomeIn(CUR)) - sum(expenseIn(CUR));
  const sAvg = surplusAvg();
  if (sAvg != null && sAvg > 0) {
    tip('ok', 'Sobra média de ' + BRL(sAvg) + ' por mês', 'É a média de entradas menos gastos nos últimos 3 meses. Guardando tudo isso por 12 meses, com o rendimento estimado, seriam cerca de ' + BRL(fv(0, sAvg, rate, 12)) + '.');
  } else if (sAvg != null) {
    tip('warn', 'Os gastos vêm passando as entradas', 'Nos últimos 3 meses saiu em média ' + BRL(-sAvg) + ' a mais do que entrou. Se houver Pix que não é seu (como de clientes da sua mãe), remova em Gastos → Entradas ou Saídas para a conta ficar certa.');
  }
  if (state.month === CUR && sum(incomeIn(CUR)) > 0 && sMonth < 0) tip('warn', 'Este mês está no vermelho', 'Até agora saiu ' + BRL(-sMonth) + ' a mais do que entrou em ' + mName(CUR) + '.');
  const avg = avgByCat();
  const curBy: Mapa<number> = {};
  byCat(expenseIn(CUR)).forEach(([cc, v]) => { curBy[cc] = v; });
  let worst: { c: string; d: number } | null = null;
  for (const cc of Object.keys(curBy)) { const d = curBy[cc]! - (avg[cc] || 0); if ((avg[cc] || 0) > 0 && d > 100 && curBy[cc] > avg[cc] * 1.2 && (!worst || d > worst.d)) worst = { c: cc, d }; }
  if (worst) tip('warn', catLabel(worst.c) + ' acima da sua média', 'Neste mês você já gastou ' + BRL(worst.d) + ' a mais que o normal. Voltar à média liberaria esse valor para guardar: em 12 meses, repetindo isso, seriam cerca de ' + BRL(fv(0, worst.d, rate, 12)) + '.');
  const fx = fixed();
  let drop: number | null = null;
  for (let i = 1; i <= 12; i++) { if (fx.at(i) < fx.at(i - 1) - 0.005) { drop = i; break; } }
  if (drop) { const freed = fx.at(drop - 1) - fx.at(drop); tip('ok', 'Parcelas terminando em ' + mName(addM(CUR, drop)), 'Seus gastos fixos caem ' + BRL(freed) + ' por mês. Se esse valor virar aporte, em 12 meses somariam cerca de ' + BRL(fv(0, freed, rate, 12)) + '.'); }
  tip('info', 'Compare o rendimento', 'O Cofrinho costuma render perto de 100% do CDI. Vale comparar com CDB de liquidez diária e Tesouro Selic para o dinheiro da reserva, conferindo a taxa e o imposto antes.');
  const advice =
    '<section class="card"><div><h2>Indicações</h2><p class="sub">Calculadas com os seus números</p></div><div class="tips">' + tips.join('') + '</div>' +
    '<p class="note">Estimativas simples, com o rendimento que você definiu. O rendimento real varia, e há imposto de renda sobre investimentos. Isto não é recomendação de investimento.</p></section>';

  const goals = STORE.goals || [];
  const goalRows = goals.length
    ? goals.map((g) => {
        const p = g.target > 0 ? (g.saved / g.target) * 100 : 0;
        const missing = Math.max(0, g.target - g.saved);
        const months = g.monthly > 0 ? monthsTo(g.target, g.saved, g.monthly, rate) : null;
        return '<div><div class="between"><span style="font-size:14px;font-weight:600">' + esc(g.name) + '</span><span class="num" style="font-size:14px">' + BRL(g.saved) + ' de ' + BRL(g.target) + '</span></div>' +
          '<div class="bar lg" style="margin-top:6px"><i style="width:' + Math.min(100, p) + '%;background:#0D9488"></i></div>' +
          '<div class="between" style="margin-top:4px;align-items:center"><span class="note">' + Math.round(p) + '% · ' + (missing > 0 ? 'faltam ' + BRL(missing) + (g.monthly > 0 ? ', cerca de ' + monthsLabel(months) + ' guardando ' + BRL(g.monthly) + ' (com rendimento)' : '') : 'meta atingida') + '</span>' +
          '<button type="button" class="btn small" data-act="goal" data-id="' + esc(g.id) + '">Editar</button></div>' + paceNote(g) + '</div>';
      }).join('')
    : '<p class="muted">Você ainda não criou metas.</p>';
  const goalCard =
    '<section class="card"><div><h2>Minhas metas</h2><p class="sub">Quanto falta para cada uma</p></div><div class="list" style="gap:18px">' + goalRows + '</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" class="btn soft" data-act="goal">+ Nova meta</button><button type="button" class="btn soft" data-act="goto-sim">Simular uma compra</button></div></section>';

  const holdCard = '<section class="card" style="gap:4px"><div><h2>O que você tem investido</h2><p class="sub">Saldo que o Itaú compartilha</p></div><div style="margin-top:8px">' + invRows + '</div>' + manualNote + '</section>';

  return '<div class="page-h"><h2>Investimentos</h2><p>Previsões, estimativas e indicações com base nos seus números</p></div>' + hero +
    '<div class="row-wrap top"><div class="stack" style="flex:1.4 1 420px">' + proj + reserve + '</div><div class="stack" style="flex:1 1 320px">' + advice + goalCard + holdCard + '</div></div>';
}
function paceNote(g: Meta): string {
  const p = goalPace(g, CUR);
  if (!p || p.done) return '';
  const until = new Date((g.until || '') + '-01T12:00:00').toLocaleDateString(LOC(), { month: 'long', year: 'numeric' });
  if (p.late) return '<p class="note" style="margin-top:4px;color:var(--amber)">O prazo (' + esc(until) + ') já passou e ainda faltam ' + BRL(p.missing) + '.</p>';
  return '<p class="note" style="margin-top:4px;color:' + (p.onTrack ? 'var(--good)' : 'var(--amber)') + '">Para ' + esc(until) + ' (' + p.months + (p.months > 1 ? ' meses' : ' mês') + '), guarde ' + BRL(p.needed) + ' por mês, sem contar rendimento. ' + (p.onTrack ? 'Você está no ritmo.' : 'Hoje você guarda ' + BRL(g.monthly || 0) + ', abaixo do necessário.') + '</p>';
}
