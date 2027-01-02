import type { Divida, Pedido, Resposta, Tx } from '../tipos';
import * as conversa from '../conversa';
import * as servicos from '../servicos';
import { goalPace, sum } from '../calc';
import { addExpense, idDoLancamento, novoId, saveStore, voltar } from '../dados';
import { catsList, fixed, guessCat, STORE, TX } from '../estado';
import { t as T } from '../idioma';
import { BRL, CUR, TODAY, ymdOf } from '../util';
import { abertas } from './analise';

const noDia = (ago: number): string => { const [y, m, d] = TODAY.split('-').map(Number); return ymdOf(new Date(y, m - 1, d - ago)); };
export const centavos = (n: number): number => Math.round(n * 100) / 100;
const devendo = (d: Omit<Divida, 'id'>): void => { STORE.owed = [...(STORE.owed || []), { id: novoId(), ...d }]; };
export const quemDeve = (nomes: string[], v: number): string => (nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] + ' te devem ' + BRL(v) + ' cada.' : nomes[0] + ' te deve ' + BRL(v) + '.');
/** Desconta um pagamento das dívidas: primeiro a de valor igual, depois as mais antigas. */
function abater(l: Divida[], valor: number): void {
  const exata = l.find((d) => Math.abs(d.amount - valor) < 0.01), fila = exata ? [exata] : l, resto = new Map<string, number>();
  let v = valor;
  fila.forEach((d) => { const usa = Math.min(v, d.amount); v = centavos(v - usa); resto.set(d.id, centavos(d.amount - usa)); });
  STORE.owed = (STORE.owed || []).map((d) => { const r = resto.get(d.id); return r == null || r === d.amount ? d : r > 0.004 ? { ...d, amount: r } : { ...d, paid: true }; });
}
const recebiSem = (id: string): void => { STORE.owed = (STORE.owed || []).map((d) => (d.id === id ? { ...d, paid: true } : d)); };
export function recebi(id: string): void { recebiSem(id); saveStore(); }
export function anotar(r: Extract<Pedido, { type: 'add' }>): string {
  const parte = r.split && r.split > 1 ? centavos(r.amount / r.split) : 0;
  const id = addExpense({ date: noDia(r.ago), desc: r.desc, amount: parte || r.amount, method: r.method || 'Cartão', category: guessCat(r.desc), ...(parte && { total: r.amount }) }).id;
  if (parte) (r.com || []).forEach((who) => devendo({ who, amount: parte, desc: r.desc, date: noDia(r.ago), tx: id }));
  const minha = abertas().find((d) => d.eu && !d.paid && conversa.citado(d.who, r.desc) && Math.abs(d.amount - r.amount) < 0.01);
  if (minha) recebiSem(minha.id);
  return id;
}
const achar = (termo: string, so?: (t: Tx) => boolean): Tx | undefined => {
  const q = conversa.strip(termo);
  const l = TX.filter((t) => t.kind !== 'internal' && t.date <= TODAY && (!so || so(t)) && conversa.strip([t.desc, t.orig, servicos.nameFor(t.desc), t.note].join(' ')).includes(q));
  return l.filter((t) => t.manual && t.date === l[0]!.date).pop() || l[0];
};
const ultimo = (termo: string): boolean => !termo || /^(?:(?:o|a|the)\s+)?(?:ultim[oa]|last|isso|isto|este|esse|esta|essa|it|that|this)$/.test(conversa.strip(termo));
const ultimoLancado = (): Tx | undefined => { const m = (STORE.manual || []).slice(-1)[0]; return m && TX.find((t) => t.id === m.id); };
/** Um gasto de todo mês contado pela pessoa. Ele entra nos fixos já, e passa a seguir a cobrança do banco quando ela aparecer. */
function mensal(desc: string, amount: number, dia: number): Resposta {
  STORE.monthly = [...(STORE.monthly || []).filter((m) => conversa.strip(m.desc) !== conversa.strip(desc)), { id: novoId(), desc, amount, day: dia }]; saveStore();
  return { type: 'feito', say: 'Anotei: ' + desc + ', ' + BRL(amount) + ' todo dia ' + dia + '.', ver: 'fixos' };
}
export function fazer(r: Exclude<Pedido, { type: 'sum' | 'sim' | 'fit' | 'add' | 'teto' | 'conta' | 'compara' }>): Resposta {
  const nada = (termo: string): Resposta => ({ type: 'feito', say: 'Não achei “' + termo + '” nos seus gastos.' });
  if (r.type === 'income') return { type: 'add', id: (() => { const e = addExpense({ kind: 'income', date: noDia(r.ago), desc: r.desc, amount: r.amount, method: r.method || 'Pix' }); saveStore(); return e.id; })() };
  if (r.type === 'parc') { const e = addExpense({ date: noDia(r.ago), desc: r.desc, amount: r.amount, method: 'Cartão', category: guessCat(r.desc), parc: r.n }); saveStore(); return { type: 'add', id: e.id }; }
  if (r.type === 'save') {
    const metas = STORE.goals || [], g = r.term ? metas.find((x) => conversa.citado(r.term, x.name) || conversa.citado(x.name, r.term)) : metas.length === 1 ? metas[0] : undefined;
    if (!g) return { type: 'feito', say: metas.length ? 'Para qual meta? Você tem: ' + metas.map((x) => x.name).join(', ') + '.' : 'Você ainda não criou metas.' };
    g.saved = centavos((g.saved || 0) + r.amount); saveStore();
    return { type: 'feito', say: g.saved >= g.target ? 'Meta ' + g.name + ' atingida: ' + BRL(g.saved) + '.' : 'Somei em ' + g.name + ': agora são ' + BRL(g.saved) + ' de ' + BRL(g.target) + '.' };
  }
  if (r.type === 'limit') {
    const c = catsList().find((x) => conversa.mesmoAssunto(r.term, x.name) || conversa.mesmoAssunto(r.term, T(x.name)));
    if (!r.amount) {
      if (!c && r.term) return { type: 'feito', say: 'Não conheço a categoria “' + r.term + '”. Você pode criá-la em Minhas categorias.' };
      if (c) { const l = { ...STORE.limits }; delete l[c.id]; STORE.limits = l; } else STORE.budget = null;
      saveStore();
      return { type: 'feito', say: c ? T(c.name) + ' ficou sem limite.' : 'O combinado do mês voltou a ser calculado sozinho.' };
    }
    if (c) STORE.limits = { ...STORE.limits, [c.id]: r.amount }; else if (!r.term) STORE.budget = r.amount; else return { type: 'feito', say: 'Não conheço a categoria “' + r.term + '”. Você pode criá-la em Minhas categorias.' };
    saveStore();
    return { type: 'feito', say: c ? 'O limite de ' + T(c.name) + ' agora é ' + BRL(r.amount) + ' por mês. Aviso quando chegar perto.' : 'O combinado do mês agora é ' + BRL(r.amount) + '.' };
  }
  if (r.type === 'desfaz') return { type: 'feito', say: voltar() ? 'Pronto, voltei a última mudança.' : 'Não há nada recente para desfazer.' };
  if (r.type === 'meta') {
    const ano = Number(CUR.slice(0, 4)), ate = r.ate ? (r.ate > Number(CUR.slice(5)) ? ano : ano + 1) + '-' + String(r.ate).padStart(2, '0') : '', g = { id: 'g' + novoId(), name: r.name.slice(0, 40), target: r.amount, saved: 0, monthly: 0, until: ate }, p = goalPace(g, CUR);
    STORE.goals = [...(STORE.goals || []), g]; saveStore();
    return { type: 'feito', say: 'Criei a meta ' + g.name + ', de ' + BRL(r.amount) + '.' + (p && !p.done && !p.late ? ' Para dar tempo, guarde ' + BRL(p.needed) + ' por mês.' : ''), ver: 'invest' };
  }
  if (r.type === 'mensal') return mensal(r.desc, r.amount, r.dia);
  if (r.type === 'vence') {
    const x = fixed().items.find((i) => i.type !== 'inst' && (conversa.citado(r.term, servicos.nameFor(i.desc)) || conversa.citado(r.term, i.desc)));
    if (!x) return { type: 'feito', say: 'Não achei “' + r.term + '” nas contas fixas.', ver: 'fixos' };
    STORE.dueDays = { ...STORE.dueDays, [x.key]: r.dia }; saveStore();
    return { type: 'feito', say: 'Anotei: ' + servicos.nameFor(x.desc) + ' vence todo dia ' + r.dia + '.', ver: 'fixos' };
  }
  if (r.type === 'fixar') {
    const t = achar(r.term, (x) => x.kind === 'expense');
    if (!t) return { type: 'feito', say: 'Não achei “' + r.term + '”. Diga quanto custa, como em “todo mês pago 90 de academia”.' };
    if (t.manual) return mensal(t.desc, t.amount, Number(t.date.slice(8)));
    STORE.fixedMarked = { ...STORE.fixedMarked, [t.key]: true };
    const fora = { ...STORE.fixedHidden }; delete fora[t.key]; STORE.fixedHidden = fora; saveStore();
    return { type: 'feito', say: servicos.nameFor(t.desc) + ' agora conta como gasto fixo.', ver: 'fixos' };
  }
  if (r.type === 'owe') {
    r.who.forEach((who) => devendo({ who, amount: r.amount, desc: r.desc, date: TODAY, ...(r.eu && { eu: true }) })); saveStore();
    return { type: 'feito', say: r.eu ? 'Anotei: você deve ' + BRL(r.amount) + ' para ' + r.who[0] + '.' : 'Anotei: ' + quemDeve(r.who, r.amount) };
  }
  if (r.type === 'valor') {
    const t = ultimo(r.term) ? ultimoLancado() : achar(r.term, (x) => !!x.manual) || achar(r.term);
    if (!t) return r.term ? nada(r.term) : { type: 'feito', say: 'Você ainda não lançou nada.' };
    if (!t.manual) return { type: 'feito', say: servicos.nameFor(t.desc) + ' veio do banco, e o valor de lá não muda. Para contar só uma parte, abra a compra e toque em Editar.', tx: t.id };
    const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id))!, antes = m.total || m.amount, parte = m.total ? m.amount / m.total : 1;
    STORE.manual = STORE.manual.map((x) => (x.id !== m.id ? x : { ...x, amount: centavos(r.amount * parte), ...(x.total && { total: r.amount }) }));
    if (m.total && STORE.owed) { const l = STORE.owed.filter((d) => d.tx === m.id && !d.paid); STORE.owed = STORE.owed.map((d) => (l.includes(d) ? { ...d, amount: centavos(d.amount * (r.amount / antes)) } : d)); }
    saveStore();
    return { type: 'feito', say: servicos.nameFor(t.desc) + ' agora é ' + BRL(r.amount) + ', e não ' + BRL(antes) + '.', tx: t.id };
  }
  if (r.type === 'paid') {
    const l = abertas().filter((d) => !d.paid && !d.eu && conversa.citado(r.who, d.who)), total = centavos(sum(l));
    if (!l.length) return { type: 'feito', say: 'Não achei dívida de ' + r.who + '.' };
    const pago = Math.min(total, r.metade ? centavos(total / 2) : r.amount || total);
    abater(l, pago); saveStore();
    return { type: 'feito', say: l[0]!.who + ' pagou ' + BRL(pago) + '. ' + (total - pago > 0.004 ? 'Ainda faltam ' + BRL(centavos(total - pago)) + '.' : 'Marquei aqui.') };
  }
  const t = ultimo(r.term) ? (r.type === 'del' ? ultimoLancado() : ultimoLancado() || TX.find((x) => x.kind === 'expense')) : achar(r.term, (x) => (r.type === 'del' ? !!x.manual : x.kind === 'expense'));
  if (r.type === 'del') {
    if (!t) { const b = ultimo(r.term) ? undefined : achar(r.term); return b ? { type: 'feito', say: servicos.nameFor(b.desc) + ' veio do banco. Abra para remover das contas.', tx: b.id } : ultimo(r.term) ? { type: 'feito', say: 'Você ainda não lançou nada.' } : nada(r.term); }
    const nome = t.desc, v = BRL(t.amount);
    removeLancado(t);
    return { type: 'feito', say: 'Apaguei ' + nome + ', de ' + v + '.' };
  }
  if (!t) return nada(r.term);
  if (r.type === 'split') {
    const inteiro = t.total || t.amount, parte = centavos(inteiro / r.n);
    if (t.manual) { const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id))!; m.total = inteiro; m.amount = parte; } else STORE.shares = { ...STORE.shares, [t.id]: parte };
    (r.com || []).forEach((who) => devendo({ who, amount: parte, desc: servicos.nameFor(t.desc), date: t.date, tx: t.id }));
    saveStore();
    return { type: 'feito', say: servicos.nameFor(t.desc) + ' ficou em ' + BRL(parte) + ', a sua parte de ' + BRL(inteiro) + '.' + (r.com ? ' ' + quemDeve(r.com, parte) : ''), tx: t.id };
  }
  const c = catsList().find((x) => conversa.mesmoAssunto(r.cat, x.name) || conversa.mesmoAssunto(r.cat, T(x.name)));
  if (!c) return { type: 'feito', say: 'Não conheço a categoria “' + r.cat + '”. Você pode criá-la em Minhas categorias.' };
  mudarCategoria(t, c.id, true); saveStore();
  return { type: 'feito', say: servicos.nameFor(t.desc) + ' agora é ' + T(c.name) + (t.manual ? '.' : ', e as compras parecidas também.'), tx: t.id };
}
function removeLancado(t: Tx): void { const id = idDoLancamento(t.id); if (STORE.owed) STORE.owed = STORE.owed.filter((d) => d.tx !== id); STORE.manual = STORE.manual.filter((x) => x.id !== idDoLancamento(t.id)); saveStore(); }
export function mudarCategoria(t: Tx, cat: string, parecidas: boolean): void {
  if (t.manual) { const m = STORE.manual.find((x) => x.id === idDoLancamento(t.id)); if (m) m.category = cat; return; }
  const soEsta = { ...STORE.onlyCat };
  if (parecidas) { delete soEsta[t.id]; STORE.rules = { ...STORE.rules, [t.key]: cat }; } else soEsta[t.id] = cat;
  STORE.onlyCat = soEsta;
}
