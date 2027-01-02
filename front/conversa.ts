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

const METHODS: Array<[string, RegExp]> = [['Pix', /\b(?:no|via|por|com|de|with|by)?\s*pix\b/], ['Dinheiro', /\b(?:em|no|com|in|with)?\s*(?:dinheiro|especie|cash)\b/], ['Boleto', /\b(?:no|via|por|com|by)?\s*boleto\b/], ['Débito', /\b(?:no|com|pelo|by|on|with)?\s*(?:my\s+)?(?:cartao(?:\s+de)?\s+debito|debito|debit(?:\s+card)?)\b/], ['Cartão', /\b(?:no|com|pelo|by|on|with)?\s*(?:my\s+)?(?:cartao(?:\s+de)?(?:\s+credito)?|credito|credit\s+card|card)\b/]];
const DAYS: Array<[number, RegExp]> = [[2, /\banteontem\b/], [1, /\b(?:ontem|yesterday)\b/], [0, /\b(?:hoje|today)\b/]];
const MESES = ['janeiro|january', 'fevereiro|february', 'marco|march', 'abril|april', 'maio|may', 'junho|june', 'julho|july', 'agosto|august', 'setembro|september', 'outubro|october', 'novembro|november', 'dezembro|december'];
const SEMANA = ['domingo|sunday', 'segunda|monday', 'terca|tuesday', 'quarta|wednesday', 'quinta|thursday', 'sexta|friday', 'sabado|saturday'];
const NA_SEMANA = new RegExp('\\b(?:n[ao]|nest[ae]|ness[ae]|on|last|ultim[ao])\\s+(?:(ultim[ao]|last)\\s+)?(?:' + SEMANA.map((x) => '(' + x + ')').join('|') + ')(?:[\\s-]?feira)?(\\s+passad[ao])?\\b');
const NO_DIA = new RegExp('\\b(?:n?o\\s+)?dia\\s+(\\d{1,2})(?:\\s*/\\s*(\\d{1,2})|\\s+de\\s+(?:' + MESES.map((x) => '(' + x + ')').join('|') + '))?\\b');
const DATA = /\b(?:(?:em|no|on)\s+)?(\d{1,2})\/(\d{1,2})(?:\/(?:20)?\d{2})?\b/;
const hojeIso = (): string => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
/** Quantos dias antes de `hoje` foi a data dita na frase, e o trecho que a diz. Sem ano, vale a última vez que essa data passou. */
function quandoFoi(s: string, hoje: string): { ago: number; at: number; raw: string } | null {
  const ref = Date.parse(hoje + 'T12:00:00Z'), [y, m] = hoje.split('-').map(Number) as [number, number];
  const ate = (dia: number, mes?: number): number | null => {
    for (let k = 0; k < 14; k++) {
      const d = new Date(Date.UTC(y, m - 1 - k, dia, 12));
      if (d.getUTCDate() === dia && d.getTime() <= ref && (!mes || d.getUTCMonth() + 1 === mes)) return Math.round((ref - d.getTime()) / 86400000);
    }
    return null;
  };
  const dia = NO_DIA.exec(s);
  if (dia) { const mes = dia[2] ? Number(dia[2]) : dia.slice(3, 15).findIndex(Boolean) + 1, ago = ate(Number(dia[1]), mes || undefined); if (ago !== null) return { ago, at: dia.index, raw: dia[0] }; }
  const data = DATA.exec(s);
  if (data) { const ago = ate(Number(data[1]), Number(data[2])); if (ago !== null) return { ago, at: data.index, raw: data[0] }; }
  const sem = NA_SEMANA.exec(s);
  if (sem) {
    const w = sem.slice(2, 9).findIndex(Boolean), volta = (new Date(ref).getUTCDay() - w + 7) % 7;
    return { ago: volta || (sem[9] || sem[1] ? 7 : 0), at: sem.index, raw: sem[0] };
  }
  return null;
}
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

const NUMEROS: Record<string, number> = { dois: 2, two: 2, tres: 3, three: 3, quatro: 4, four: 4, cinco: 5, five: 5, seis: 6, six: 6 };
const mesDe = (m: RegExpExecArray, de: number): number => m.slice(de, de + 12).findIndex(Boolean) + 1;
const OS_MESES = MESES.map((x) => '(' + x + ')').join('|');
const OS_DIAS = SEMANA.map((x) => '(' + x + ')(?:[\\s-]?feira)?').join('|');
const PERIODOS: Array<[RegExp, (m: RegExpExecArray) => Periodo | undefined]> = [
  [new RegExp('\\b(?:entre|do|de|from|between)\\s+(?:os?\\s+)?(?:dias?\\s+)?(\\d{1,2})\\s+(?:e|a|ao|ate(?:\\s+o)?|to|and)\\s+(?:o\\s+)?(?:dia\\s+)?(\\d{1,2})\\b(?!\\s*(?:reais|real|x\\b|vezes))(?:\\s+(?:de|of)\\s+(?:' + OS_MESES + '))?'), (m) => { const a = Number(m[1]), b = Number(m[2]), mes = mesDe(m, 3); return a >= 1 && b <= 31 && a <= b ? { dias: [a, b], ...(mes && { mes }) } : undefined; }],
  [new RegExp('\\b(?:entre|de|from|between)\\s+(?:' + OS_DIAS + ')\\s+(?:e|a|ate|to|and)\\s+(?:' + OS_DIAS + ')'), (m) => { const d = (i: number): number => (m.slice(i, i + 7).findIndex(Boolean) + 6) % 7, a = d(1), b = d(8); return a <= b ? { naSemana: [a, b] } : undefined; }],
  [/\b(?:(?:n?os|dos)\s+)?ultimos\s+(?:(\d{1,2}|dois|tres|quatro|cinco|seis)\s+)?meses\b|\b(?:in\s+)?(?:the\s+)?(?:last|past)\s+(?:(\d{1,2}|two|three|four|five|six)\s+)?months\b/, (m) => { const x = m[1] || m[2] || '3'; return { meses: Math.min(12, Math.max(1, NUMEROS[x] || Number(x))) }; }],
  [/\b(?:(?:no|do|em)\s+)?(?:mes\s+passado|ultimo\s+mes)\b|\blast\s+month\b/, () => ({ atras: 1 })],
  [/\b(?:no\s+total|ao\s+todo|em\s+tudo|ate\s+hoje|desde\s+sempre|in\s+total|overall|all\s+time)\b/, () => ({ tudo: true })],
  [/\b(?:n?o\s+|em\s+)?ano\s+passado\b|\b(?:in\s+)?last\s+year\b/, () => ({ anoPassado: true })],
  [/\b(?:n?est[ea]|esse|nesse)\s+ano|\bno\s+ano\b(?!\s+passado)|\b(?:so\s+far\s+)?this\s+year\b/, () => ({ ano: true })],
  [/\b(?:n?a\s+)?(?:semana\s+passada|ultima\s+semana)\b|\blast\s+week\b/, () => ({ semana: 1 })],
  [/\b(?:n?est[ea]|essa|nessa)\s+semana\b|\bthis\s+week\b/, () => ({ semana: 0 })],
  [/\banteontem\b/, () => ({ dia: 2 })], [/\bontem\b|\byesterday\b/, () => ({ dia: 1 })], [/\bhoje\b|\btoday\b/, () => ({ dia: 0 })],
  ...MESES.map((n, i): [RegExp, () => Periodo] => [new RegExp('\\b(?:em|de|no mes de|in|during)\\s+(?:' + n + ')\\b'), () => ({ mes: i + 1 })]),
  [/\b(?:n?est[ea]|esse|nesse|no)\s+mes\b|\bthis\s+month\b/, () => undefined]
];
export function periodo(s: string): { per?: Periodo; resto: string } {
  const TOTAL = /\b(?:no\s+total|ao\s+todo|em\s+tudo|in\s+total|overall)\b/, semTotal = TOTAL.test(s) ? s.replace(TOTAL, ' ') : s;
  for (const t of semTotal === s ? [s] : [semTotal, s]) for (const [re, f] of PERIODOS) { const m = re.exec(t); if (m) return { per: f(m), resto: t.replace(re, ' ').replace(/\s+/g, ' ') }; }
  return { resto: s };
}

const RECEBI = /\b(?:recebi|ganhei|entrou|caiu|received|got|earned)\b/, DIVIDI = /\b(?:dividi(?:mos|do|da)?|rachei|rachamos|split)\b/;
const PESSOAS = /\b(?:por|em|entre|by|between|in)\s+(\d|dois|duas|tres|quatro|cinco|seis|two|three|four|five|six)\b(?:\s+(?:pessoas|partes|amig[oa]s|people|ways))?/;
/** Os nomes de quem dividiu a conta, na frase original. "com amigos" ou "com 3 pessoas" não é um nome. */
const PARCEIROS = /\s(?:com|with)\s+((?:(?:o|a|meu|minha|my)\s+)?[a-z]{2,20}(?:(?:\s*,\s*|\s+(?:e|and)\s+)(?:(?:o|a|meu|minha|my)\s+)?[a-z]{2,20})*)\s*[.!]*\s*$/;
const GRUPO = /^(?:amig[oa]s|gente|pessoas|todos|todas|pessoal|galera|familia|ela|ele|eles|elas|friends|people|everyone|him|her|them|pix|dinheiro|cartao|cash|card)$/;
const nomeBonito = (v: string): string => (v ? v.charAt(0).toUpperCase() + v.slice(1) : '');
const VEZES = /\b(?:em\s+|in\s+)?(\d{1,2})\s*(?:x|vezes|parcelas|installments?)\b(\s*de\b|\s*of\b)?/;
const MAX_PARCELAS = 48;

export function parseMessage(text: string, hoje = hojeIso()): Pedido | null {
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

  const daOriginal = (m: RegExpExecArray, g: number): string => { const at = m.index + m[0].indexOf(m[g]!, 0); return nomeBonito(src.slice(at, at + m[g]!.length).join('').trim()); };
  const nomes = (texto: string): string[] => texto.split(/\s*,\s*|\s+(?:e|and)\s+/i).map((x) => nomeBonito(x.trim().replace(/^(?:o|a|os|as|meu|minha|my)\s+/i, ''))).filter(Boolean);
  const parceiros = (): string[] | undefined => { const m = PARCEIROS.exec(mask.join('').trimEnd()); if (!m) return undefined; const at = m.index + m[0].indexOf(m[1]!), l = nomes(src.slice(at, at + m[1]!.length).join('')); return l.some((x) => GRUPO.test(strip(x))) ? undefined : l; };
  const deve = /^(?:(?:o|a|meu|minha|my)\s+)?([a-z][a-z ]{0,30}?)\s+(?:me\s+deve[m]?|(?:es)?ta[o]?\s+me\s+devendo|owes?\s+me)\s+(.+)$/.exec(s), dei = /\b(?:emprestei|lent|i\s+lent)\b.*?\b(?:para|pra|pro|ao?|to)\s+(?:(?:o|a|meu|minha|my)\s+)?([a-z]{2,20})\b/.exec(s), emprestimo = deve || dei;
  if (emprestimo && !/^(?:quem|quanto|who|quantos)\b/.test(emprestimo[1]!) && !/\?/.test(s)) {
    const v = findAmount(deve ? deve[2]! : s);
    if (v) { const who = nomes(daOriginal(emprestimo, 1)), cada = /\b(?:cada|each)\b/.test(s); return { type: 'owe', who, amount: cada ? v.v : Math.round((v.v / who.length) * 100) / 100, desc: nomeBonito(deve ? clean(deve[2]!.replace(v.raw, ' ').replace(/\b(?:cada|each)\b/, ' ')) : 'empréstimo') }; }
  }
  const euDevo = /^(?:eu\s+|i\s+)?(?:devo|estou\s+devendo|to\s+devendo|owe)\s+(.+)$/.exec(s), valorDevo = euDevo && !/\?/.test(s) ? findAmount(euDevo[1]!) : null;
  if (valorDevo) {
    const q = /\b(?:para|pra|pro|ao?|to)\s+(?:(?:o|a|meu|minha|my)\s+)?([a-z]{2,20})\b/.exec(s) || /\bowe\s+([a-z]{2,20})\b/.exec(s);
    if (q) return { type: 'owe', who: [daOriginal(q, 1)], amount: valorDevo.v, desc: nomeBonito(clean(s.slice(q.index + q[0].length).replace(valorDevo.raw, ' '))), eu: true };
  }
  const corrige = /^(?:(?:por favor|pode|please)\s+)?(?:muda|mude|corrige|corrija|corrigir|altera|altere|troca|troque|conserta|change|fix)\s+(?:o\s+valor\s+)?(?:(?:de|do|da|d[oa]s|of|the|[oa]s?)\s+)?(.*?)\s*\b(?:para|pra|por|to)\s+(?:r\$\s*)?([\d.,]+)\s*(?:reais|real)?\s*[.!]*$/.exec(s) || /^()nao\s+(?:foi|foram|era|eram|sao)\b.*?\b(?:foi|foram|era|eram|sao|mas|e)\s+(?:r\$\s*)?([\d.,]+)\s*(?:reais|real)?\s*[.!]*$/.exec(s);
  const novoValor = corrige ? findAmount(corrige[2]!) : null;
  if (novoValor) return { type: 'valor', term: clean(corrige![1]!), amount: novoValor.v };
  const pagou = /^(?:(?:o|a|meu|minha|my)\s+)?([a-z][a-z ]{0,30}?)\s+(?:ja\s+)?(?:me\s+)?(?:pagou|paid\s+me|devolveu)\b(.*)$/.exec(s);
  if (pagou && !/^(?:quem|quanto|who|nao|eu|ela|ele)\b/.test(pagou[1]!) && !/\?|\bnao\b/.test(s)) { const v = findAmount(pagou[2]!); return { type: 'paid', who: daOriginal(pagou, 1), ...(v && { amount: v.v }), ...(/\b(?:metade|half)\b/.test(pagou[2]!) && { metade: true }) }; }

  /** O trecho limpo de volta com os acentos e as maiúsculas de quem escreveu. */
  const daFrase = (limpo: string): string => { if (!limpo) return ''; const m = new RegExp('\\b' + limpo.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\b.*?\\b') + '\\b').exec(s), at = m ? m.index : -1; return nomeBonito(at >= 0 && m![0].length === limpo.length ? src.slice(at, at + limpo.length).join('') : limpo); };
  const sim = /\bsimul/.test(s) ? VEZES.exec(s) : null;
  if (/\bsimul/.test(s)) { const n = sim ? Number(sim[1]) : 0, v = findAmount(sim ? s.replace(sim[0], ' ') : s)?.v ?? null; return { type: 'sim', amount: v && sim?.[2] ? v * n : v, ...(n > 1 && n <= MAX_PARCELAS && { n }) }; }
  if (/^(?:pode\s+)?(?:desfaz|desfaca|desfazer|desfaze|cancela|cancelar|undo|cancel)(?:\s+(?:isso|isto|tudo isso|a ultima(?:\s+(?:coisa|mudanca))?|o que (?:fez|voce fez)|that|this|it))?\s*[.!]*$/.test(s.trim())) return { type: 'desfaz' };
  const LIMITE = /\b(?:limite|limit)\b/.test(s) && !/\bcart(?:ao|oes)\b|\bcard\b/.test(s);
  if (LIMITE && /^(?:tira|tirar|tire|remove|remova|apaga|apague|sem|delete)\b/.test(s.trim())) return { type: 'limit', amount: 0, term: clean(s.replace(/\b(?:tira|tirar|tire|remove|remova|apaga|apague|sem|delete|limite|limit|meu|the|o)\b/g, ' ')) };
  if (LIMITE && !/\d/.test(s)) { const t = clean(s.replace(/\b(?:qual|quanto|quais|e|eh|tenho|resta|sobra|meus?|limites?|limit|what|is|my|the|o|por mes)\b/g, ' ')); return { type: 'teto', term: t }; }
  const ainda = /\b(?:quanto|how much)\b.*\b(?:posso|can i|ainda posso|da para|da pra)\b.*\b(?:gastar|spend)\b\s+(?:com|em|no|na|nos|nas|de|on|at|with)\s+(.+)$/.exec(s);
  if (ainda && !/\d/.test(s) && !/^(?:mes|dia|total|media)\b/.test(clean(ainda[1]!))) return { type: 'teto', term: clean(ainda[1]!.replace(/\b(?:est[ea]|esse|nesse|this)\s+(?:mes|month)\b|\bpor mes\b|\bainda\b/g, ' ')) };
  const conta = /\b(?:quando|when)\b.*?\b(vence|cai|acaba|termina|vou terminar de pagar|acabo de pagar|end|ends|due|finish)\b\s*(.*)$/.exec(s) || /\bquant[oa]s?\b.*?\b(falta[m]?|parcelas)\b\s+(?:parcelas?\s+)?(?:para (?:acabar|terminar|quitar)\s+|faltam?\s+)?d[oae]\s+(.+)$/.exec(s) || /^()(?:cancela|cancelar|cancele|cancel)\s+(.+)$/.exec(s.trim());
  if (conta && !/\b(?:salario|salary|ultimo|ultima|payday|lancamento)\b/.test(s)) {
    const term = clean(conta[2]!.replace(/\b(?:de pagar|o|a|as|os|minha|meu|parcelas? d[oae]|assinatura d[oae]|conta de|my|the)\b/g, ' '));
    if (term && !/^(?:mes|ano|semana|conta[s]?|month|dinheiro|fatura|esta semana|essa semana)\b/.test(term)) return { type: 'conta', term, foco: !conta[1] ? 'cancela' : /vence|cai|due/.test(conta[1]) ? 'vence' : 'acaba' };
  }
  const citados = [...s.matchAll(new RegExp('\\b(?:' + OS_MESES + ')\\b', 'g'))].map((m) => mesDe(m as RegExpExecArray, 1)), quer = /\bcompar\w*|\b(?:pior|melhor|diferenca|versus|vs|worse|better|difference)\b|\bmais\b.*\bque\b|\bmenos\b.*\bque\b/.test(s);
  if (quer && citados.length && !/\d/.test(s)) return { type: 'compara', a: citados[0]!, b: citados[1] ?? null };
  const objetivo = /^(?:(?:quero|cria|criar|crie|nova|novo|faz|i want to|create|new|add)\s+(?:uma\s+|a\s+)?(?:nova\s+|new\s+)?(?:meta|goal|juntar|guardar|save)|juntar)\b/.test(s.trim()) && !/por mes|todo mes|a month|per month/.test(s) ? findAmount(s) : null;
  if (objetivo) {
    const ate = new RegExp('\\b(?:ate|by|until)\\s+(?:o mes de\\s+)?(?:' + OS_MESES + ')\\b').exec(s), nome = clean((ate ? s.replace(ate[0], ' ') : s).replace(objetivo.raw, ' ').replace(/\b(?:quero|cria|criar|crie|nova|novo|faz|i want to|create|new|add|meta|goal|juntar|guardar|save|reais|para|pra|pro|uma?|de|do|da|for|a|o)\b/g, ' '));
    return { type: 'meta', name: daFrase(nome) || 'Meta', amount: objetivo.v, ...(ate && { ate: mesDe(ate, 1) }) };
  }
  const todoMes = /\b(?:todo (?:santo )?mes|todos os meses|mensalmente|por mes|every month|monthly)\b/.exec(s), valorMensal = todoMes && /\b(?:pago|paga|gasto|sai|custa|pay|costs?)\b/.test(s) && !/\?|\bquanto\b|how much/.test(s) ? findAmount(s.replace(NO_DIA, ' ')) : null;
  if (valorMensal) {
    const d = NO_DIA.exec(s), nome = clean(s.replace(todoMes![0], ' ').replace(valorMensal.raw, ' ').replace(NO_DIA, ' ').replace(/\b(?:eu|pago|paga|gasto|sai|custa|i|pay|costs?|minha|meu|my)\b/g, ' '));
    if (nome) return { type: 'mensal', amount: valorMensal.v, desc: daFrase(nome), dia: d ? Math.min(31, Math.max(1, Number(d[1]))) : Number(hoje.slice(8)) };
  }
  const fixar = /^(?:marca|marcar|marque|coloca|poe|mark|set)\s+(.+?)\s+(?:como|as)\s+(?:gasto\s+|conta\s+)?(?:fix[oa]|recorrente|recurring|fixed)\b/.exec(s.trim());
  if (fixar) return { type: 'fixar', term: clean(fixar[1]!) };
  const vence = !/\?/.test(s) && (/^(?:(?:a|o|as|os|minha|meu|my|the)\s+)*(?:conta d[aeo]\s+|vencimento d[aeo]\s+)?(.+?)\s+(?:vence|e|cai|is due|due)\s+(?:sempre\s+)?(?:(?:todo|no|on|on the|every|em)\s+)?(?:dia|day)\s+(\d{1,2})\s*[.!]*$/.exec(s.trim()) || /^(?:muda|mude|troca|coloca|poe|change|set)\s+(?:o\s+|the\s+)?(?:vencimento|due date)\s+(?:d[aeo]|of)\s+(.+?)\s+(?:para|pra|pro|to)\s+(?:o\s+)?(?:dia|day)?\s*(\d{1,2})\s*[.!]*$/.exec(s.trim()));
  if (vence && Number(vence[2]) >= 1 && Number(vence[2]) <= 31 && !/\d/.test(vence[1]!)) return { type: 'vence', term: clean(vence[1]!), dia: Number(vence[2]) };
  const teto = /\blimite\b|\blimit\b/.test(s) && !/\?|cart/.test(s) ? findAmount(s) : null;
  if (teto) return { type: 'limit', amount: teto.v, term: clean(s.replace(teto.raw, ' ').replace(/\b(?:limite|limit|quero|coloca|poe|define|set|por mes|a month|mensal)\b/g, ' ')) };
  const apaga = /^(?:(?:por favor|pode|please)\s+)?(?:(?:apag|delet|desfaz|desfa[zc]|remov|exclu|undo)\w*|cancel\w*(?=\s+(?:o |a )?(?:ultim|lancamento|gasto|last)))\s*(.*)$/.exec(s);
  if (apaga) return { type: 'del', term: clean(apaga[1]!.replace(/\b(?:gasto|lancamento|compra|entrada|expense|entry|purchase)\b/g, ' ')) };
  const muda = /^(?:(?:por favor|pode|please)\s+)?(?:muda|mude|mudar|troca|troque|trocar|coloca|coloque|colocar|poe|passa|passe|change|move|put)\s+(.+?)\s+(?:para|pra|pro|em|to|as|in)\s+(?:a\s+categoria\s+)?(.+)$/.exec(s);
  if (muda && !/\d/.test(muda[2]!)) return { type: 'recat', term: clean(muda[1]!.replace(/\b(?:a\s+)?categoria\s+(?:de|do|da)\b/, ' ')), cat: clean(muda[2]!) };
  const { per, resto } = periodo(s);
  const pergunta = /\b(?:quanto|quantos|qual|how much|what)\b/.test(s) || /\?/.test(s);
  const media = /\bmedia\b|\bem\s+media\b|\baverage\b/.test(s);
  if (pergunta && !/\d/.test(resto) || media) {
    const assunto = /\b(?:com|em|no|na|nos|nas|de|do|da|on|at|from)\s+(?!media|mes|average)([a-z][a-z ]*?)(?:\s+(?:em media|por mes|on average|a month|per month))*\s*[?!.]*$/.exec(resto.replace(/\b(?:por mes|em media|on average|per month|a month)\b/g, ' ').trim());
    if (media) return { type: 'sum', term: assunto ? clean(assunto[1]!.replace(/^gast\w*\s+(?:com|em|no|na|de)\s+/, '')) : '', tipo: 'media' };
    if (/\b(?:recebi|entrou|ganhei|receive|received|earn|earned|make|came in)\b/.test(s)) return { type: 'sum', term: '', tipo: 'entrou', ...(per && { per }) };
    if (/\b(?:sobrou|sobraram|faltou)\b|\bwas left\b/.test(s)) return { type: 'sum', term: '', tipo: 'sobrou', ...(per && { per }) };
  }
  const limiar = /\b(?:acima|mais|maior(?:es)?|above|over|more)\s+(?:de|do que|que|than)?\s*(?=r?\$?\s*\d)|\b(abaixo|menos|menor(?:es)?|below|under|less)\s+(?:de|do que|que|than)?\s*(?=r?\$?\s*\d)/.exec(s);
  if (limiar && /\b(?:gastos|compras|quais|o que|purchases|expenses|what|which)\b/.test(s)) {
    const v = findAmount(s.slice(limiar.index + limiar[0].length));
    if (v) return { type: 'sum', term: '', ...(per && { per }), ...(limiar[1] ? { abaixo: v.v } : { acima: v.v }) };
  }
  if (per && (/\b(?:o que|oq|what)\b.*\b(?:comprei|gastei|paguei|buy|bought|spend)\b/.test(s) || /^(?:as\s+|os\s+|minhas\s+|meus\s+|my\s+)?(?:compras|gastos|purchases|expenses)\s*(?:de|do|da|em|no|na|from|in)?\s*[?.!]*$/.test(resto.trim()))) return { type: 'sum', term: '', per };
  const aoContrario = /\b(?:gastei|paguei|gasto)\s+quanto\b(?:\s+(?:com|em|no|na|nos|nas|de|do|da)\s+(.+))?/.exec(resto);
  if (aoContrario && (aoContrario[1] || per)) return { type: 'sum', term: clean(aoContrario[1] || ''), ...(per && { per }) };
  const ask = /\bquanto\b.*\b(?:gastei|gasto|foi|paguei|saiu|deu)\b\s*(?:(?:com|em|no|na|nos|nas|de|do|da|pro|pra|por)\s+)(.+)$/.exec(resto) || /\bhow much\b.*\b(?:spend|spent|paid|pay|go|went)\b\s*(?:(?:on|at|in|for|to|with)\s+)(.+)$/.exec(resto);
  if (ask) {
    const term = clean(ask[1]!.replace(/\b(?:ate agora|hoje|por dia|so far|today|per day)\b/g, ' '));
    return term && !/^(?:mes|dia|total|tudo|media|month|day|all|average|\d+$)\b/.test(term) ? { type: 'sum', term, ...(per && { per }) } : null;
  }
  if (per && /\bquanto\b.*\b(?:gast|saiu)|\bhow much\b.*\bspen/.test(resto)) return { type: 'sum', term: '', per };

  const data = FIT.test(s) ? null : quandoFoi(s, hoje), semData = data ? s.slice(0, data.at) + ' '.repeat(data.raw.length) + s.slice(data.at + data.raw.length) : s;
  if (data) for (let i = data.at; i < data.at + data.raw.length; i++) mask[i] = ' ';
  const x = VEZES.exec(semData), n = x ? Number(x[1]) : 0, parcelado = n > 1 && n <= MAX_PARCELAS;
  const gente = DIVIDI.test(semData) ? PESSOAS.exec(semData) : null, semGente = gente ? semData.slice(0, gente.index) + ' '.repeat(gente[0].length) + semData.slice(gente.index + gente[0].length) : semData;
  const amt = findAmount(parcelado ? semData.slice(0, x!.index) + ' '.repeat(x![0].length) + semData.slice(x!.index + x![0].length) : semGente);
  if (!amt) {
    if (!DIVIDI.test(s) || /\?|\bnao\b/.test(s)) return null;
    const com = parceiros(), n = gente ? NUMEROS[gente[1]!] || Number(gente[1]) : com ? com.length + 1 : 2;
    cut(DIVIDI); if (gente) cut(PESSOAS); cut(/\s(?:com|with)\s.*$/);
    return { type: 'split', term: rest(), n, ...(com && { com }) };
  }
  if (parcelado && FIT.test(s)) return { type: 'sim', amount: x![2] ? Math.round(amt.v * n * 100) / 100 : amt.v, n };
  for (let i = amt.at; i < amt.at + amt.raw.length; i++) mask[i] = ' ';

  if (FIT.test(s)) {
    cut(FIT); cut(/\b(?:gastar|comprar|pagar|buy|spend)\b/);
    return { type: 'fit', amount: amt.v, desc: rest() };
  }
  if (/\?/.test(s) || /\bnao\b|\bnunca\b|\bquanto\b|\bdidn.?t\b|\bnot\b|\bnever\b|\bhow much\b/.test(s)) return null;
  const pos = (v: string): string => (v ? v.charAt(0).toUpperCase() + v.slice(1) : '');
  if (/\bguardei\b|\bsaved\b/.test(s)) { cut(/\bguardei\b|\bi\s+saved\b|\bsaved\b/); return { type: 'save', amount: amt.v, term: rest() }; }
  const FOI = /\b(?:foi|foram|custou|custaram|was|were|cost)\b(?=\s+(?:r\$\s*)?\d)/, custou = FOI.test(s), dito = /r\$|\b(?:reais|real|contos?|pila|bucks)\b/.test(amt.raw) && s.trim().split(/\s+/).length <= 6;
  const veio = RECEBI.test(s);
  const known = HINTS.some(([, re]) => re.test(s)) || METHODS.some(([, re]) => re.test(s));
  const certo = ADD.test(s) || veio || parcelado || DIVIDI.test(s) || custou || dito;
  if (!certo && !(known && s.split(/\s+/).length <= 5)) return null;

  let method: string | null = null, ago = data ? data.ago : 0;
  for (const [name, re] of METHODS) if (cut(re)) { method = name; break; }
  for (const [n, re] of DAYS) if (cut(re)) { ago = n; break; }
  if (veio) {
    cut(RECEBI);
    return { type: 'income', amount: amt.v, desc: pos(rest().slice(0, 60)) || 'Entrada', method, ago };
  }
  if (parcelado) { cut(VEZES); cut(/\bparcel(?:ad[oa]|ei)\b/); }
  const racha = DIVIDI.test(s), por = racha ? PESSOAS.exec(s) : null, com = racha ? parceiros() : undefined;
  if (racha) { cut(new RegExp('(?:\\be\\s+)?' + DIVIDI.source)); if (por) cut(PESSOAS); if (!com || !cut(PARCEIROS)) cut(/\s(?:com|with)\s+(?:(?:o|a|os|as|meu|minha|my)\s+)?[^\s]+\s*$/); }
  while (cut(ADD));
  if (custou) cut(/\b(?:foi|foram|custou|custaram|was|were|cost)\b/);
  cut(/\b(?:mais de|menos de|cerca de|quase|por volta de|about|over)\b/);
  const junto = racha ? null : PARCEIROS.exec(mask.join('').trimEnd());
  if (junto && /^\s*(?:com|with)\s+(?:(?:o|a|meu|minha|my)\s+)?\p{Lu}/iu.test(src.slice(junto.index).join('')) && /\s(?:com|with)\s+(?:(?:o|a|meu|minha|my)\s+)?\p{Lu}/u.test(src.slice(junto.index).join(''))) cut(PARCEIROS);
  const desc = rest().slice(0, 60).replace(/\s+(?:e|de|do|da)$/, '');
  if (!ADD.test(s) && !desc) return null;
  if (parcelado) return { type: 'parc', amount: x![2] ? amt.v : Math.round((amt.v / n) * 100) / 100, n, desc: pos(desc) || 'Compra', ago };
  return { type: 'add', amount: amt.v, desc: desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : 'Gasto', method, ago, ...(racha && { split: por ? NUMEROS[por[1]!] || Number(por[1]) : com ? com.length + 1 : 2 }), ...(com && { com }) };
}

/** Separa "30 na padaria e 20 no uber". Devolve null quando a frase fala de um gasto só. */
export function parseVarios(text: string, hoje = hojeIso()): Array<Extract<Pedido, { type: 'add' }>> | null {
  const t = spoken(text);
  if (/\?/.test(t) || DIVIDI.test(strip(t)) || VEZES.test(strip(t))) return null;
  const partes: string[] = [];
  const PRE = '(?:r\\$\\s*)?\\d[\\d.,]*(?:\\s*reais)?\\s+(?:n[oa]s?|de|em|com|at|on|for)\\s', grudado = new RegExp('(?<=\\b' + PRE + '[^;,]{2,40}?[\\p{L}])(?<!\\b(?:dia|em|por|x|de|e|and))\\s+(?=' + PRE + ')', 'giu');
  t.replace(grudado, '; ').split(/\s*[;\n]\s*|,\s+|\s+(?:e|and|mais)\s+/i).filter(Boolean).forEach((p) => { if (partes.length && !findAmount(strip(p))) partes[partes.length - 1] += ', ' + p; else partes.push(p); });
  if (partes.length < 2) return null;
  const lidas = partes.map((p) => parseMessage(ADD.test(strip(p)) ? p : 'gastei ' + p, hoje));
  const comData = partes.map((p) => DAYS.some(([, re]) => re.test(strip(p))) || !!quandoFoi(strip(p), hoje));
  if (!lidas.every((r, i): r is Extract<Pedido, { type: 'add' }> => r?.type === 'add' && (r.desc !== 'Gasto' || comData[i]!))) return null;
  const so = comData.filter(Boolean).length === 1 ? lidas[comData.indexOf(true)]!.ago : null;
  return lidas.map((r) => ({ ...r, ago: so ?? r.ago }));
}

type Conta = Extract<Pedido, { type: 'sum' | 'sim' | 'fit' }>;
/** Entende a continuação da última pergunta: "e em novembro?", "e com o uber?", "e em 3x?". */
export function continuar(text: string, antes: Conta | null | undefined): Conta | null {
  if (!antes) return null;
  const s = tidy(strip(spoken(text))), m = /^(?:e|and|mas|but)\s+(.+)$/.exec(s), corpo = m ? m[1]! : s;
  if (ADD.test(s) || RECEBI.test(s)) return null;
  if (antes.type !== 'sum') {
    const x = VEZES.exec(corpo), n = x ? Number(x[1]) : 0;
    if (n > 1 && n <= MAX_PARCELAS && antes.amount && tidy(corpo.replace(x![0], '')) === '') return { type: 'sim', amount: antes.amount, n };
    const v = m && !x ? findAmount(corpo) : null;
    return v && antes.type === 'fit' ? { ...antes, amount: v.v } : null;
  }
  const { per, resto } = periodo(corpo), mudou = resto.trim() !== corpo.trim(), termo = clean(resto);
  if (mudou && !termo) { const { per: _, ...base } = antes; return { ...base, ...(per && { per }) }; }
  if (!m || !termo || /\d/.test(termo) || termo.split(' ').length > 3 || matchQuestion(corpo) !== 'help') return null;
  const fica = mudou ? per : antes.per;
  return { type: 'sum', term: termo, ...(fica && { per: fica }) };
}
/** "uber mês passado" também é uma pergunta: devolve o assunto e o período quando a frase é só isso. */
export function assuntoSolto(text: string): Extract<Pedido, { type: 'sum' }> | null {
  const { per, resto } = periodo(strip(text)), term = clean(resto.replace(/^(?:gastos?|compras?|spending)\b/, ' '));
  return term && !/\d/.test(term) && term.split(' ').length <= 3 ? { type: 'sum', term, ...(per && { per }) } : null;
}

export function matchQuestion(text: string): string {
  const t = strip(text).trim();
  if (/^(?:oi+|ola|opa|e ai|bom dia|boa (?:tarde|noite)|hey|hi|hello)\b.{0,12}$/.test(t)) return 'oi';
  if (/^(?:muito )?(?:obrigad|brigad|valeu|thanks|thank you|perfeito|beleza|otimo|legal|ok\b).{0,16}$/.test(t)) return 'valeu';
  if (/o que (?:voce|vc|tu) (?:sabe|faz|pode|consegue)|^(?:ajuda|help|menu)\b|what can you/.test(t)) return 'menu';
  if (/me lembr|remind me/.test(t)) return 'lembra';
  if (/salari|payday|quando (?:eu )?recebo|when do i get paid/.test(t)) return 'salary';
  if (/me dev(?:e|em|endo)|owes? me|\b(?:eu )?devo\b|do i owe/.test(t)) return 'owe';
  if (/conseguir pagar|vermelho|vai dar para pagar|in the red/.test(t)) return 'balance';
  if (/gastando (?:muito|demais)|spending too much/.test(t)) return 'why';
  if (/ja paguei/.test(t)) return 'fixed';
  if (/falta\w* (?:pro|pra|para) (?:o |a )?(?!o mes|acabar)|(?:close|far) to my goal/.test(t)) return 'saved';
  if (/dia (?:da|de) semana|que dia.*gast|qual dia|day of the week|which day/.test(t)) return 'wday';
  if (/econom|gastar menos|cortar|reduzir|onde.*(?:poup|diminu)|cut back|spend less|save money/.test(t)) return 'economy';
  if (/^(?:por ?que|pq|why)\b|por ?que.*(?:gast|mais|alto|caro)|\bwhy\b/.test(t)) return 'why';
  if (/(?:minha|resumo d[ae]|como foi a) semana|my week|semana passada/.test(t)) return 'semana';
  if (/\bsaldo\b|tenho n[ao] (?:minha )?(?:conta|banco)|\bbalance\b|in my account/.test(t)) return 'balance';
  if (/sem categoria|arruma|uncategor/.test(t)) return 'uncat';
  if (/fatura|limite|\bstatement\b|credit card/.test(t)) return 'bill';
  if (/parcel|installment/.test(t)) return 'inst';
  if (/retrospectiva|resumo d[oe] (?:ano|20)|como foi (?:o ano|20\d\d|o meu ano|meu ano)|\bmeu 20\d\d|year in review/.test(t)) return 'year';
  if (/anua(?:l|is)|por ano\b|yearly|annual/.test(t)) return 'annual';
  if (/como foi|fechou|fechamento|how was/.test(t)) return 'close';
  if (/comprometid|mes que vem|proxim\w+ mes|next month|already committed/.test(t)) return 'next';
  if (/\bfix[oa]s?\b|recorren|\brecurring\b|\bfixed\b/.test(t)) return 'fixed';
  if (/guardad|guardei|\bmetas?\b|cofrinho|\bsaved\b|\bgoals?\b/.test(t)) return 'saved';
  if (/categori|categor(?:y|ies)/.test(t)) return 'cats';
  if (/maior|mais car[oa]|biggest|largest|most expensive/.test(t)) return 'top';
  if (/venc|esta semana|essa semana|\bcontas\b|a pagar|\bdue\b|week|\bbills?\b/.test(t)) return 'week';
  if (/passad|compar|antes|last month/.test(t)) return 'month';
  if (/assin|netflix|stream|subscri/.test(t)) return 'subs';
  if (/guard|poup|invest|cofre|\bsav(?:e|ing)/.test(t)) return 'save';
  if (/\bdia\b|diari|sobr|posso|per day|a day|\bleft\b|can i/.test(t)) return 'day';
  if (/onde|\bgast(?!ei\s+(?:com|n[oa]|em|de)\b)|\bvai\b|where|\bspend|\bgo\b/.test(t)) return 'spend';
  if (/^(?:eu )?(?:gastei|paguei|comprei|spent|paid|bought)\b/.test(t) && !/\?/.test(t)) return 'valor';
  return 'help';
}

const dayDiff = (a: string, b: string): number => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
type Valor = Pick<Lancamento, 'amount' | 'total' | 'parc'> & { kind?: Lancamento['kind'] };
const same = (t: Tx, m: Valor): boolean => t.kind === (m.kind || 'expense') && !t.manual && Math.abs(t.amount - (m.total || m.amount)) < (m.parc ? 0.06 : 0.005) && (!m.parc || t.inst?.total === m.parc);
export const seenFor = (m: Valor, txs: Tx[]): string[] => txs.filter((t) => same(t, m)).map((t) => t.id);
export function reconcile(manual: Lancamento[], txs: Tx[]): Mapa<string> {
  const used = new Set<string>(), out: Mapa<string> = {};
  manual.filter((m) => m.wait).forEach((m) => {
    const seen = m.seen || [];
    const near = (t: Tx): boolean => { const d = dayDiff(m.date, t.purchaseDate || t.date); return d >= -1 && d <= (m.parc ? 40 : 5); };
    const hit = txs.filter((t) => same(t, m) && !used.has(t.id) && !seen.includes(t.id) && near(t)).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (hit) { used.add(hit.id); out[m.id] = hit.id; }
  });
  return out;
}
