import type {
  Account, AccountKind, Category, Investment, PluggyAccount, PluggyInvestment, PluggyTx, Tx, TxKind
} from './types';

const strip = (s: unknown): string => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const GENERIC = new Set(['pix', 'enviado', 'enviada', 'recebido', 'recebida', 'transferencia', 'transf', 'transferido', 'pagamento', 'pagto', 'pgto', 'pag', 'pago', 'paga', 'compra', 'compras', 'boleto', 'debito', 'deb', 'credito', 'cartao', 'ted', 'doc', 'de', 'da', 'do', 'dos', 'das', 'para', 'por', 'via', 'em', 'com', 'no', 'na', 'saque', 'aut', 'autorizado', 'parc', 'parcela', 'cobranca', 'conta', 'qr', 'code', 'dinamico', 'estatico']);

export function merchantKey(desc: string, id?: string): string {
  const t = strip(desc)
    .replace(/[0-9]+/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !GENERIC.has(w));
  return t.slice(0, 2).join(' ') || 'id:' + (id || strip(desc));
}

const INTERNAL = [
  /pagamento.*fatura|fatura.*(cartao|paga|pgto)|pgto.*fatura|pag.*fatura|pagto.*cartao|pagamento recebido|pagamento efetuado/,
  /cofrinho|aplicacao|resgate|rdb|cdb\b|poupanca|investimento|aplic\./
];

const RULES: Array<[Category, RegExp]> = [
  ['Compras', /mercado ?livre/],
  ['Gatos', /\bpet\b|agropet|petz|cobasi|petlove|racao|areia sanit|veterin|\bvet\b|petshop|pet shop|banho e tosa/],
  ['Assinaturas', /netflix|spotify|disney|hbo|\bmax\b|prime video|amazon prime|youtube|icloud|google one|apple\.com|apple com|deezer|globoplay|canva|chatgpt|openai|anthropic|claude|duolingo|paramount|crunchyroll|notion/],
  ['Contas e planos', /\biptu\b|\bipva\b|\bimpostos?\b|\bclaro\b|\bvivo\b|\btim\b|\boi\b|internet|energia|enel|saneago|\bagua\b(?! de coco)|\bluz\b|condominio|plano de saude|unimed/],
  ['Alimentação', /ifood|\bifd\b|\b(mini)?mercad(os?|inho)\b|supermerc|hipermerc|agua de coco|cacau show|pamonha|pastel|casa de carnes|padaria|restaur|lanchon|lanche|atacad|assai|carrefour|hortifruti|\bacai\b|pizza|burger|mcdonald|rappi|cafe|cafeteria|sorvet|churrasc|bar do|acougue|hamburg|sushi/],
  ['Transporte', /uber|\b99\b|99app|cabify|\b(auto)?posto\b|shell|ipiranga|combust|estaciona|\bmetro\b|onibus|\bbilhete\b|sitpass|sem ?parar|pedagio|gasolina|etanol/],
  ['Lazer', /cinema|ingresso|steam|playstation|\bpsn\b|xbox|nintendo|\bgame|jogos|\bshows?\b|teatro|quadra|society|sympla|eventim|spa\b/],
  ['Faculdade', /\bufg\b|faculdade|universidade|\bcursos?\b|udemy|alura|coursera|xerox|copias|copiadora|kalunga|livraria|papelaria|mensalidade|apostila/],
  ['Saúde', /farmac|drogaria|droga|\braia\b|pacheco|clinica|\bmedic(os?|as?|ina|al)\b|hospital|dentis|laborat|exame|psicolog/],
  ['Compras', /amazon|shopee|magalu|magazine|americanas|shein|aliexpress|kabum|renner|riachuelo|zara|\bc&a\b|netshoes|centauro/]
];

function pluggyCategory(c: unknown): Category | null {
  const s = strip(c);
  if (!s) return null;
  if (/pet/.test(s)) return 'Gatos';
  if (/subscription|assinatura|streaming/.test(s)) return 'Assinaturas';
  if (/grocer|supermarket|restaurant|food|eating|alimenta|mercado|bakery/.test(s)) return 'Alimentação';
  if (/transport|taxi|ride|fuel|gas station|combust|parking|uber/.test(s)) return 'Transporte';
  if (/entertainment|leisure|lazer|game|cinema|event/.test(s)) return 'Lazer';
  if (/educa|school|universit|course/.test(s)) return 'Faculdade';
  if (/health|pharm|saude|farm|dental|medical/.test(s)) return 'Saúde';
  if (/shopping|compras|online|retail|clothing/.test(s)) return 'Compras';
  if (/utilit|telecom|internet|phone|energy|water|conta/.test(s)) return 'Contas e planos';
  return null;
}

export function categorize(desc: string, pluggyCat?: string | null): Category | null {
  const s = strip(desc);
  for (const [cat, re] of RULES) if (re.test(s)) return cat;
  return pluggyCategory(pluggyCat);
}

export function isInternal(desc: string): boolean {
  const s = strip(desc);
  return INTERNAL.some((re) => re.test(s));
}

function methodOf(tx: PluggyTx, isCard: boolean): string {
  if (isCard) return 'Cartão';
  const pm = strip(tx.paymentData && tx.paymentData.paymentMethod);
  const d = strip(tx.description || tx.descriptionRaw);
  if (pm === 'pix' || /\bpix\b/.test(d)) return 'Pix';
  if (pm === 'boleto' || /boleto/.test(d)) return 'Boleto';
  if (pm === 'ted' || pm === 'doc' || /\bted\b|\bdoc\b|transfer/.test(d)) return 'Transferência';
  return 'Débito';
}

function accountKind(a: PluggyAccount): AccountKind {
  if (a.type === 'CREDIT' || a.subtype === 'CREDIT_CARD') return 'card';
  if (a.subtype === 'SAVINGS_ACCOUNT') return 'savings';
  if (a.subtype === 'CHECKING_ACCOUNT') return 'checking';
  return 'other';
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const BANK_CODES: Record<string, string> = {
  '001': 'Banco do Brasil', '033': 'Santander', '077': 'Inter', '104': 'Caixa', '237': 'Bradesco', '260': 'Nubank', '290': 'PagBank', '323': 'Mercado Pago', '336': 'C6 Bank', '341': 'Itaú', '380': 'PicPay', '748': 'Sicredi', '756': 'Sicoob'
};
const BANK_NAMES: Array<[string, RegExp]> = [
  ['Itaú', /\bitau\b/], ['Nubank', /nubank|\bnu\b/], ['Inter', /\binter\b/], ['C6 Bank', /\bc6\b/], ['Santander', /santander/], ['Bradesco', /bradesco/], ['Banco do Brasil', /banco do brasil|ourocard/],
  ['Caixa', /\bcaixa\b/], ['Mercado Pago', /mercado ?pago/], ['PicPay', /picpay/], ['PagBank', /pagbank|pagseguro/], ['Sicredi', /sicredi/], ['Sicoob', /sicoob/]
];

export function bankOf(connector: string | null | undefined, accounts: PluggyAccount[]): string | null {
  const find = (s: unknown) => { const t = strip(s), hit = BANK_NAMES.find(([, re]) => re.test(t)); return hit ? hit[0] : null; };
  const named = find(connector);
  if (named) return named;
  for (const a of accounts) {
    const m = /^(\d{3})\//.exec(String((a.bankData && a.bankData.transferNumber) || ''));
    if (m && BANK_CODES[m[1]!]) return BANK_CODES[m[1]!]!;
  }
  for (const a of accounts) { const n = find(a.marketingName) || find(a.name); if (n) return n; }
  const c = String(connector || '').trim();
  return c && !/pluggy/i.test(c) ? c.slice(0, 30) : null;
}

export function normalizeAccount(a: PluggyAccount, bank: string | null = null): Account {
  const cd = a.creditData || {};
  return {
    id: a.id,
    kind: accountKind(a),
    name: a.marketingName || a.name || 'Conta',
    balance: num(a.balance),
    bank,
    credit: accountKind(a) === 'card'
      ? {
          limit: num(cd.creditLimit),
          available: num(cd.availableCreditLimit),
          dueDate: cd.balanceDueDate ? String(cd.balanceDueDate).slice(0, 10) : null,
          closeDate: cd.balanceCloseDate ? String(cd.balanceCloseDate).slice(0, 10) : null
        }
      : null
  };
}

/** A Pluggy manda a data em UTC: uma compra das 22h em Brasília chega com o dia seguinte. Meia-noite exata é só o dia, sem hora. */
export function diaNoBrasil(data: unknown): string {
  const s = String(data || '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) || /T00:00(:00(\.0+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(s)) return s.slice(0, 10);
  const t = Date.parse(s);
  return Number.isNaN(t) ? s.slice(0, 10) : new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

const ESTORNO = /\b(?:estorno|estornad[oa]|devoluc(?:ao|oes)|devolvid[oa]|cancelament[o]|cancelad[oa]|reversao|refund)\b/;

/** O código do boleto traz o vencimento em 4 dígitos, contados em dias. A contagem recomeçou em 22/02/2025, então vale a data mais perto do pagamento. Contas de consumo não trazem esse número. */
export function vencimentoDoBoleto(codigo: unknown, pago: string): string | null {
  const c = String(codigo || '').replace(/\D/g, ''), f = Number(c.length === 47 ? c.slice(33, 37) : c.length === 44 && c[0] !== '8' ? c.slice(5, 9) : 0);
  if (f < 1000) return null;
  const perto = [Date.UTC(1997, 9, 7) + f * 864e5, Date.UTC(2025, 1, 22) + (f - 1000) * 864e5].map((t) => ({ t, d: Math.abs(t - Date.parse(pago)) })).sort((a, b) => a.d - b.d)[0]!;
  return perto.d <= 120 * 864e5 ? new Date(perto.t).toISOString().slice(0, 10) : null;
}

export function normalizeTx(t: PluggyTx, acc: Pick<Account, 'kind'> & { id?: string }): Tx {
  const isCard = acc.kind === 'card';
  const desc = String(t.description || t.descriptionRaw || 'Sem descrição').trim();
  const amt = Number(t.amount) || 0;
  let dir: 'in' | 'out';
  if (t.type === 'DEBIT') dir = 'out';
  else if (t.type === 'CREDIT') dir = 'in';
  else dir = isCard ? (amt >= 0 ? 'out' : 'in') : (amt < 0 ? 'out' : 'in');

  let kind: TxKind = dir === 'out' ? 'expense' : 'income';
  if (isInternal(desc)) kind = 'internal';
  const refund = kind === 'income' && (ESTORNO.test(strip(desc)) || (isCard && !/cashback|bonus|desconto/.test(strip(desc))));

  const meta = t.creditCardMetadata || {};
  let inst = Number(meta.totalInstallments) > 1
    ? { n: Number(meta.installmentNumber) || 1, total: Number(meta.totalInstallments) }
    : null;
  if (!inst && isCard) {
    const m = desc.match(/(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);
    if (m && Number(m[2]) >= 2 && Number(m[2]) <= 48 && Number(m[1]) >= 1 && Number(m[1]) <= Number(m[2])) {
      inst = { n: Number(m[1]), total: Number(m[2]) };
    }
  }

  const bol = t.paymentData?.boletoMetadata, due = bol ? vencimentoDoBoleto(bol.digitableLine || bol.barcode, diaNoBrasil(t.date)) : null;
  return {
    id: t.id,
    account: isCard ? 'card' : 'bank',
    date: diaNoBrasil(t.date),
    desc,
    amount: Math.abs(amt),
    dir,
    method: methodOf(t, isCard),
    category: kind === 'internal' ? null : categorize(desc, t.category),
    kind,
    key: merchantKey(refund ? strip(desc).replace(ESTORNO, ' ') : desc, t.id),
    status: t.status || 'POSTED',
    inst,
    purchaseDate: meta.purchaseDate ? diaNoBrasil(meta.purchaseDate) : null,
    ...(refund && { refund }),
    ...(isCard && acc.id && { card: acc.id }),
    ...(due && { due })
  };
}

export function normalizeInvestment(i: PluggyInvestment): Investment {
  return {
    id: i.id,
    name: i.name || 'Investimento',
    type: i.type || null,
    subtype: i.subtype || null,
    balance: num(i.balance),
    amount: num(i.amount),
    rate: num(i.rate),
    date: i.date ? String(i.date).slice(0, 10) : null
  };
}

/** A Pluggy pode repetir a mesma linha em duas páginas, e a mesma conta pode vir de duas conexões. Compras iguais têm ids diferentes e continuam separadas. */
export function semRepetir<T extends { id: string }>(linhas: Array<T | null | undefined> | null | undefined, vistos = new Set<string>()): T[] {
  return (Array.isArray(linhas) ? linhas : []).filter((x): x is T => {
    if (!x || typeof x !== 'object') return false;
    if (!x.id) return true;
    if (vistos.has(x.id)) return false;
    vistos.add(x.id);
    return true;
  });
}
