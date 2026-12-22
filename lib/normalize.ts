// Converte os dados da Pluggy para o formato simples usado pelo app.
import type {
  Account, AccountKind, Category, Investment, PluggyAccount, PluggyInvestment, PluggyTx, Tx, TxKind
} from './types';

const strip = (s: unknown): string => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Palavras que não identificam o estabelecimento.
const GENERIC = new Set(['pix', 'enviado', 'enviada', 'recebido', 'recebida', 'transferencia', 'transf', 'transferido', 'pagamento', 'pagto', 'pgto', 'pag', 'pago', 'paga', 'compra', 'compras', 'boleto', 'debito', 'deb', 'credito', 'cartao', 'ted', 'doc', 'de', 'da', 'do', 'dos', 'das', 'para', 'por', 'via', 'em', 'com', 'no', 'na', 'saque', 'aut', 'autorizado', 'parc', 'parcela', 'cobranca', 'conta', 'qr', 'code', 'dinamico', 'estatico']);

// Chave do estabelecimento: usada para lembrar categorias e detectar gastos fixos.
// Ignora palavras genéricas ("Pix enviado", "Boleto"), para que um Pix para o Uber
// não seja confundido com outro Pix qualquer. Sem nome útil => chave única da transação.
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

// A ordem importa: a primeira regra que casar vence. Palavras curtas usam \b para não
// casar no meio de outras ("posto" em "imposto", "raia" em "praia", "show" em "showroom").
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

export function normalizeAccount(a: PluggyAccount): Account {
  const cd = a.creditData || {};
  return {
    id: a.id,
    kind: accountKind(a),
    name: a.marketingName || a.name || 'Conta',
    balance: num(a.balance),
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

export function normalizeTx(t: PluggyTx, acc: Pick<Account, 'kind'>): Tx {
  const isCard = acc.kind === 'card';
  const desc = String(t.description || t.descriptionRaw || 'Sem descrição').trim();
  const amt = Number(t.amount) || 0;
  let dir: 'in' | 'out';
  if (t.type === 'DEBIT') dir = 'out';
  else if (t.type === 'CREDIT') dir = 'in';
  else dir = isCard ? (amt >= 0 ? 'out' : 'in') : (amt < 0 ? 'out' : 'in');

  let kind: TxKind = dir === 'out' ? 'expense' : 'income';
  if (isInternal(desc)) kind = 'internal';

  const meta = t.creditCardMetadata || {};
  let inst = Number(meta.totalInstallments) > 1
    ? { n: Number(meta.installmentNumber) || 1, total: Number(meta.totalInstallments) }
    : null;
  // Se o banco não mandar os dados de parcela, tenta ler "03/12" no fim da descrição (só cartão).
  if (!inst && isCard) {
    const m = desc.match(/(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})\s*$/);
    if (m && Number(m[2]) >= 2 && Number(m[2]) <= 48 && Number(m[1]) >= 1 && Number(m[1]) <= Number(m[2])) {
      inst = { n: Number(m[1]), total: Number(m[2]) };
    }
  }

  return {
    id: t.id,
    account: isCard ? 'card' : 'bank',
    date: String(t.date || '').slice(0, 10),
    desc,
    amount: Math.abs(amt),
    dir,
    method: methodOf(t, isCard),
    category: kind === 'internal' ? null : categorize(desc, t.category),
    kind,
    key: merchantKey(desc, t.id),
    status: t.status || 'POSTED',
    inst,
    purchaseDate: meta.purchaseDate ? String(meta.purchaseDate).slice(0, 10) : null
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
