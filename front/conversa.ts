import type { Lancamento, Mapa, Pedido, Tx, Periodo } from './tipos';
export const strip = (s: unknown): string => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (s: unknown): string[] => strip(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2);

const HINTS: Array<[string, RegExp]> = [
  ['Compras', /mercado ?livre/],
  ['Gatos', /\bpet\b|agropet|petz|cobasi|petlove|racao|\bareia\b|veterin|\bvet\b|petshop|banho e tosa|\bgat[oa]s?\b|\bcats?\b/],
  ['Assinaturas', /netflix|spotify|disney|hbo|\bmax\b|prime video|amazon prime|youtube|icloud|google one|deezer|globoplay|canva|chatgpt|claude|duolingo|crunchyroll|notion|assinatura|subscription/],
  ['Contas e planos', /\biptu\b|\bipva\b|\bimpostos?\b|\bclaro\b|\bvivo\b|\btim\b|\boi\b|internet|energia|enel|saneago|\bagua\b(?! de coco)|\bluz\b|condominio|plano de saude|unimed|electricity|water bill/],
  ['Alimentação', /ifood|\b(mini)?mercad(os?|inho)\b|supermerc|hipermerc|agua de coco|cacau show|pamonha|pastel|padaria|\bpao\b|restaur|lanchon|lanche|almoco|jantar|atacad|assai|carrefour|hortifruti|\bacai\b|pizza|burger|mcdonald|rappi|cafe|sorvet|churrasc|\bbar\b|acougue|hamburg|sushi|delivery|bretas|pao de acucar|bakery|grocer|supermarket|lunch|dinner|coffee|\bfood\b/],
  ['Transporte', /uber|\b99\b|99app|cabify|\b(auto)?posto\b|combust|estaciona|\bmetro\b|onibus|sitpass|sem ?parar|pedagio|gasolina|etanol|\bgas\b|\bbus\b|parking|\btaxi\b/],
  ['Lazer', /cinema|ingresso|steam|playstation|\bpsn\b|xbox|nintendo|\bgame|jogos?\b|\bshows?\b|teatro|sympla|eventim|movies?\b|concert/],
  ['Faculdade', /\bufg\b|faculdade|universidade|\bcursos?\b|udemy|alura|xerox|copiadora|kalunga|livraria|papelaria|mensalidade|apostila|college|tuition/],
  ['Saúde', /farmac|drogaria|droga|\braia\b|remedio|clinica|\bmedic(os?|as?|ina|al)\b|hospital|dentis|laborat|exame|psicolog|pharmacy|doctor/],
  ['Compras', /amazon|shopee|magalu|magazine|americanas|shein|aliexpress|kabum|renner|riachuelo|zara|\bc&a\b|netshoes|centauro|\broupas?\b|\btenis\b|clothes|shoes/]
];

export function suggestCategory(desc: string, txs: Tx[], valid?: (id: string) => boolean): string | null {
  const w = words(desc);
  if (w.length) {
    let best: Tx | undefined;
    for (const t of txs || []) {
      if (t.kind !== 'expense' || !t.category || (valid && !valid(t.category))) continue;
      const have = words(t.desc);
      if (w.every((x) => have.includes(x)) && (!best || t.date > best.date)) best = t;
    }
    if (best) return best.category;
  }
  const s = strip(desc), hit = HINTS.find(([, re]) => re.test(s));
  return hit && (!valid || valid(hit[0])) ? hit[0] : null;
}

const NUM = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(\\s*(?:mil|thousand|k)\\b)?';
function findAmount(s: string): { v: number; raw: string; at: number } | null {
  const tries = [new RegExp('r?\\$\\s*' + NUM), new RegExp(NUM + '\\s*(?:reais|real|contos?|pila|bucks)\\b'), new RegExp('\\b(?:por|for)\\s+' + NUM), new RegExp('(?:^|\\s)' + NUM + '(?=[\\s?!.,]|$)')];
  for (const re of tries) {
    const m = re.exec(s);
    if (!m) continue;
    let n = m[1];
    if (/^\d{1,3}(\.\d{3})+/.test(n!)) n = n!.replace(/\./g, '');
    else if (/^\d{1,3}(,\d{3})+/.test(n!)) n = n!.replace(/,/g, '');
    const v = parseFloat(n!.replace(',', '.')) * (m[2] ? 1000 : 1);
    if (v > 0) return { v: Math.round(v * 100) / 100, raw: m[0], at: m.index };
  }
  return null;
}

const N1: Mapa<number> = { zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const SPOKEN = new RegExp('(?<![\\p{L}\\d])(?:' + Object.keys(N1).join('|').replace('tres', 'tr[eê]s') + '|mil)(?:(?:\\s+(?:e|and)\\s+|[\\s-]+)(?:' + Object.keys(N1).join('|').replace('tres', 'tr[eê]s') + '|mil))*(?![\\p{L}\\d])', 'giu');
export function spoken(text: string): string {
  return String(text).replace(SPOKEN, (seq, at, all) => {
    const w = strip(seq).split(/[\s-]+/).filter((x) => x !== 'e' && x !== 'and');
    if (w.every((x) => N1[x] === 1) || (w[0] === 'mil' && /\d\s*$/.test(all.slice(0, at)))) return seq;
    const parts: number[] = [];
    let total = 0, cur = 0, room = Infinity;
    w.forEach((x) => {
      if (x === 'mil') { total += (cur || 1) * 1000; cur = 0; room = 1000; return; }
      const v = N1[x];
      if (v! >= room) { parts.push(total + cur); total = 0; cur = 0; }
      cur += v!;
      room = v! >= 100 ? 100 : v! >= 20 ? 10 : 0;
    });
    parts.push(total + cur);
    return parts.length === 2 && parts[1]! < 100 ? parts[0] + ',' + String(parts[1]).padStart(2, '0') : parts.join(' ');
  }).replace(/(\d+)\s+reais\s+e\s+(\d{1,2})(?:\s+centavos)?(?!\d)/gi, (_, a, b) => a + ',' + b.padStart(2, '0') + ' reais');
}

const METHODS: Array<[string, RegExp]> = [['Pix', /\b(?:no|via|por|com|de|with|by)?\s*pix\b/], ['Dinheiro', /\b(?:em|no|com|in|with)?\s*(?:dinheiro|especie|cash)\b/], ['Boleto', /\b(?:no|via|por|com|by)?\s*boleto\b/], ['Cartão', /\b(?:no|com|pelo|by|on|with)?\s*(?:my\s+)?(?:cartao(?:\s+de)?(?:\s+(?:credito|debito))?|credito|debito|(?:credit|debit)\s+card|card)\b/]];
const DAYS: Array<[number, RegExp]> = [[2, /\banteontem\b/], [1, /\b(?:ontem|yesterday)\b/], [0, /\b(?:hoje|today)\b/]];
const FILLER = /^(?:(?:reais|real|contos?|pila|bucks|com|em|de|do|da|dos|das|no|na|nos|nas|num|numa|um|uma|uns|umas|o|a|os|as|por|pra|para|pro|la|e|que|custa|custando|agora|eu|hoje|i|on|at|in|for|the|an|my|some|to|of|it|this|today)\b[\s,.]*)+/;
const tidy = (s: string): string => s.replace(/[?!]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '');
function clean(texto: string): string {
  const s = tidy(tidy(texto).replace(FILLER, ''));
  return tidy(s.replace(/\s(?:reais|por|de|em|no|na|com|e|que|custa|for|on|at|in|of)$/, ''));
}

const FIT = /\bcabe\b|\bposso\b|\bda (?:pra|para)\b|\bconsigo\b|\bvou (?:gastar|comprar|pagar)\b|\bquero (?:gastar|comprar)\b|\bvale\b|\be se eu\b|\bcan i\b(?:\s+(?:afford|buy|spend|get))?|\bcould i\b(?:\s+(?:afford|buy|spend))?|\bshould i (?:buy|spend|get)\b|\bafford\b|\bi want to (?:buy|spend)\b/;
const ADD = /\b(?:gastei|paguei|comprei|torrei|saiu|deu|anota|anote|registra|registre|lanca|lance|spent|paid|bought|log|add)\b/;

const radical = (s: string): string => strip(s).split(/[^a-z0-9]+/).filter((w) => w && !/^(?:os|as|o|a|e|de|do|da|dos|das|meus?|minhas?|the|my|and)$/.test(w)).map((w) => (w.length > 3 ? w.replace(/(?:inh[oa])?s?$/, '').replace(/[oa]$/, '') : w)).join(' ');
const APELIDOS: Record<string, string> = { comida: 'alimentacao', refeicao: 'alimentacao', refeicoes: 'alimentacao', pet: 'gatos', pets: 'gatos', bichos: 'gatos', streaming: 'assinaturas' };
export function mesmoAssunto(termo: string, nome: string): boolean {
  const t = strip(termo).trim();
  return radical(APELIDOS[t] || t) === radical(nome);
}
export const citado = (termo: string, texto: string): boolean => { const r = radical(termo); return !!r && (' ' + radical(texto) + ' ').includes(' ' + r + ' '); };

const MESES = ['janeiro|january', 'fevereiro|february', 'marco|march', 'abril|april', 'maio|may', 'junho|june', 'julho|july', 'agosto|august', 'setembro|september', 'outubro|october', 'novembro|november', 'dezembro|december'];
const NUMEROS: Record<string, number> = { dois: 2, two: 2, tres: 3, three: 3, quatro: 4, four: 4, cinco: 5, five: 5, seis: 6, six: 6 };
const PERIODOS: Array<[RegExp, (m: RegExpExecArray) => Periodo | undefined]> = [
  [/\b(?:(?:n?os|dos)\s+)?ultimos\s+(?:(\d{1,2}|dois|tres|quatro|cinco|seis)\s+)?meses\b|\b(?:in\s+)?(?:the\s+)?(?:last|past)\s+(?:(\d{1,2}|two|three|four|five|six)\s+)?months\b/, (m) => { const x = m[1] || m[2] || '3'; return { meses: Math.min(12, Math.max(1, NUMEROS[x] || Number(x))) }; }],
  [/\b(?:(?:no|do|em)\s+)?(?:mes\s+passado|ultimo\s+mes)\b|\blast\s+month\b/, () => ({ atras: 1 })],
  [/\b(?:no\s+total|ao\s+todo|em\s+tudo|ate\s+hoje|desde\s+sempre|(?:n?est[ea]|esse|nesse)\s+ano|in\s+total|overall|all\s+time|so\s+far\s+this\s+year|this\s+year)\b/, () => ({ tudo: true })],
  ...MESES.map((n, i): [RegExp, () => Periodo] => [new RegExp('\\b(?:em|de|no mes de|in|during)\\s+(?:' + n + ')\\b'), () => ({ mes: i + 1 })]),
  [/\b(?:n?est[ea]|esse|nesse|no)\s+mes\b|\bthis\s+month\b/, () => undefined]
];
function periodo(s: string): { per?: Periodo; resto: string } {
  for (const [re, f] of PERIODOS) { const m = re.exec(s); if (m) return { per: f(m), resto: s.replace(re, ' ').replace(/\s+/g, ' ') }; }
  return { resto: s };
}

export function parseMessage(text: string): Pedido | null {
  const src = Array.from(spoken(text || '').normalize('NFC').trim().slice(0, 200));
  const chars = src.map((c) => { const p = strip(c); return p.length === 1 ? p : ' '; });
  const s = chars.join(''), mask = chars.slice();
  const cut = (re: RegExp): boolean => { const m = re.exec(mask.join('')); if (m) for (let i = m.index; i < m.index + m[0].length; i++) mask[i] = ' '; return !!m; };
  const rest = () => {
    const c = clean(mask.join('')), from = src.map((x, i) => (mask[i] === ' ' ? ' ' : x)).join('');
    if (!c) return '';
    const re = new RegExp(c.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s?!]+'));
    const m = re.exec(mask.join(''));
    return m ? tidy(Array.from(from).slice(m.index, m.index + m[0].length).join('')) : c;
  };

  if (/\bsimul/.test(s)) return { type: 'sim', amount: findAmount(s)?.v ?? null };
  const { per, resto } = periodo(s);
  const ask = /\bquanto\b.*\b(?:gastei|gasto|foi|paguei|saiu|deu)\b\s*(?:(?:com|em|no|na|nos|nas|de|do|da|pro|pra)\s+)(.+)$/.exec(resto) || /\bhow much\b.*\b(?:spend|spent|paid|pay|go|went)\b\s*(?:(?:on|at|in|for|to|with)\s+)(.+)$/.exec(resto);
  if (ask) {
    const term = clean(ask[1]!.replace(/\b(?:ate agora|hoje|por dia|so far|today|per day)\b/g, ' '));
    return term && !/^(?:mes|dia|total|tudo|media|month|day|all|average|\d+$)\b/.test(term) ? { type: 'sum', term, ...(per && { per }) } : null;
  }
  if (per && /\bquanto\b.*\bgast|\bhow much\b.*\bspen/.test(resto)) return null;

  const amt = findAmount(s);
  if (!amt) return null;
  if (/\b\d+\s*x\b|\bparcel|\bvezes\b|\binstallments?\b/.test(s) && (FIT.test(s) || ADD.test(s))) return { type: 'installments', amount: amt.v };
  for (let i = amt.at; i < amt.at + amt.raw.length; i++) mask[i] = ' ';

  if (FIT.test(s)) {
    cut(FIT); cut(/\b(?:gastar|comprar|pagar|buy|spend)\b/);
    return { type: 'fit', amount: amt.v, desc: rest() };
  }
  if (/\?/.test(s) || /\bnao\b|\bnunca\b|\bquanto\b|\brecebi\b|\bganhei\b|\bdidn.?t\b|\bnot\b|\bnever\b|\bhow much\b|\breceived\b|\bearned\b/.test(s)) return null;
  const known = HINTS.some(([, re]) => re.test(s)) || METHODS.some(([, re]) => re.test(s));
  if (!ADD.test(s) && !(known && s.split(/\s+/).length <= 5)) return null;

  let method: string | null = null, ago = 0;
  for (const [name, re] of METHODS) if (cut(re)) { method = name; break; }
  for (const [n, re] of DAYS) if (cut(re)) { ago = n; break; }
  cut(ADD);
  const desc = rest().slice(0, 60);
  if (!ADD.test(s) && !desc) return null;
  return { type: 'add', amount: amt.v, desc: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : 'Gasto', method, ago };
}

export function matchQuestion(text: string): string {
  const t = strip(text);
  if (/\bfix[oa]s?\b|recorren|\brecurring\b|\bfixed\b/.test(t)) return 'fixed';
  if (/guardad|guardei|\bmetas?\b|cofrinho|\bsaved\b|\bgoals?\b/.test(t)) return 'saved';
  if (/categori|categor(?:y|ies)/.test(t)) return 'cats';
  if (/maior|mais caro|biggest|largest/.test(t)) return 'top';
  if (/vence|semana|conta|\bdue\b|week|\bbills?\b/.test(t)) return 'week';
  if (/passad|compar|antes|last month/.test(t)) return 'month';
  if (/assin|netflix|stream|subscri/.test(t)) return 'subs';
  if (/guard|poup|invest|cofre|\bsav(?:e|ing)/.test(t)) return 'save';
  if (/dia|sobr|posso|per day|a day|\bleft\b|can i/.test(t)) return 'day';
  if (/onde|gast|categor|vai|where|spen|\bgo\b/.test(t)) return 'spend';
  return 'help';
}

const dayDiff = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const same = (t: Tx, m: Pick<Lancamento, 'amount'>): boolean => t.kind === 'expense' && !t.manual && Math.abs(t.amount - m.amount) < 0.005;
export const seenFor = (m: Pick<Lancamento, 'amount'>, txs: Tx[]): string[] => txs.filter((t) => same(t, m)).map((t) => t.id);
export function reconcile(manual: Lancamento[], txs: Tx[]): Mapa<string> {
  const used = new Set<string>(), out: Mapa<string> = {};
  manual.filter((m) => m.wait && m.kind !== 'income').forEach((m) => {
    const seen = m.seen || [];
    const near = (t: Tx): boolean => { const d = dayDiff(m.date, t.purchaseDate || t.date); return d >= -1 && d <= 5; };
    const hit = txs.filter((t) => same(t, m) && !used.has(t.id) && !seen.includes(t.id) && near(t)).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (hit) { used.add(hit.id); out[m.id] = hit.id; }
  });
  return out;
}
