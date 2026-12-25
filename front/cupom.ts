import type { Cupom } from './tipos';
const strip = (s: unknown): string => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MONEY = /(?:^|[^\d.,])(\d{1,3}(?:[. ]\d{3})+[.,]\d{2}|\d+\s?[.,]\s?\d{2})(?![\d/])/g;
const values = (line: string): number[] => Array.from(line.matchAll(MONEY), (m) => {
  const d = m[1].replace(/\D/g, '');
  return Number(d.slice(0, -2) + '.' + d.slice(-2));
}).filter((v) => v > 0 && v < 1000000);

function amountOf(lines: string[]): number | null {
  const plain = lines.map(strip);
  const near = (i: number): number | null => { const v = values(lines[i]); if (v.length) return v[v.length - 1]; const n = lines[i + 1] ? values(lines[i + 1]) : []; return n.length === 1 ? n[0] : null; };
  const skip = /sub ?total|itens|qtd|qtde|tribut|imposto|desconto|troco|recebido/;
  for (const re of [/(?:valor|total) a pagar/, /valor total|total r\$|\btotal\b/, /valor (?:pago|da transferencia|do pix|cobrado)|\bvalor\b|voce (?:pagou|enviou)/]) {
    for (let i = 0; i < plain.length; i++) {
      if (!re.test(plain[i]) || skip.test(plain[i])) continue;
      const v = near(i);
      if (v) return v;
    }
  }
  const all = lines.filter((_, i) => !skip.test(plain[i])).flatMap(values);
  return all.length ? Math.max.apply(null, all) : null;
}

const NOISE = /cnpj|cpf|cupom|fiscal|danfe|nfc|documento|consumidor|comprovante|recibo|\bpix\b|transfer|\brua\b|\bav\b|avenida|\bdata\b|hora|\bcep\b|bairro|telefone|\bfone\b|insc|extrato|via do|obrigad|https?|www|total|valor|codigo|descricao/;
const tidy = (l: string): string => l.replace(/[^\p{L}\d&'. *-]/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s.*-]+|[\s.*-]+$/g, '');
function merchantOf(lines: string[]): string {
  const plain = lines.map(strip);
  const i = plain.findIndex((l) => /^\W*(?:para|destino|destinatario|recebedor|favorecido|quem recebeu|dados do recebedor)\b/.test(l));
  if (i >= 0) {
    const own = tidy(lines[i].replace(/^\W*(?:para|destino|destinat[aá]rio|recebedor|favorecido|quem recebeu|dados do recebedor)\b\W*/i, ''));
    const next = lines[i + 1] ? tidy(lines[i + 1].replace(/^\W*nome\b\W*/i, '')) : '';
    const pick = own.length > 2 ? own : next;
    if (pick.length > 2) return pick.slice(0, 40);
  }
  for (let k = 0; k < Math.min(8, lines.length); k++) {
    const t = tidy(lines[k]), letters = (t.match(/\p{L}/gu) || []).length;
    if (letters >= 4 && letters / t.length > 0.6 && !NOISE.test(plain[k])) return t.slice(0, 40);
  }
  return '';
}

function dateOf(text: string, today: string): string {
  for (const m of text.matchAll(/\b(\d{2})[/.-](\d{2})[/.-](20\d{2}|\d{2})\b/g)) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3], d = y + '-' + m[2] + '-' + m[1], t = new Date(d + 'T12:00:00Z');
    if (!isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d && d <= today && d >= String(Number(today.slice(0, 4)) - 1) + today.slice(4)) return d;
  }
  return today;
}

export function parse(text: string, today: string): Cupom | null {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean), s = strip(text);
  const amount = amountOf(lines);
  if (!amount) return null;
  const method = /\bpix\b/.test(s) ? 'Pix' : /cartao|credito|debito|\bvisa\b|mastercard|\belo\b/.test(s) ? 'Cartão' : /dinheiro|especie/.test(s) ? 'Dinheiro' : 'Cartão';
  return { amount, desc: merchantOf(lines), date: dateOf(String(text), today), method };
}

interface Leitor { recognize: (imagem: HTMLCanvasElement) => Promise<{ data: { text: string } }> }
interface Tesseract { createWorker: (idioma: string, modo: number, opcoes: object) => Promise<Leitor> }

let engine: Promise<Leitor> | null = null;
const at = (f: string): string => new URL('ocr/' + f, document.baseURI).href;
function load(): Promise<Leitor> {
  if (engine) return engine;
  engine = new Promise<void>((ok, bad) => {
    const s = document.createElement('script');
    s.src = at('tesseract.min.js'); s.onload = () => ok(); s.onerror = () => bad(new Error('ocr'));
    document.head.appendChild(s);
  }).then(() => (window as unknown as { Tesseract: Tesseract }).Tesseract.createWorker('por', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false }));
  engine.catch(() => { engine = null; });
  return engine;
}
async function canvasOf(file: Blob): Promise<HTMLCanvasElement> {
  const img = await createImageBitmap(file);
  const k = Math.min(2, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.filter = 'grayscale(1) contrast(1.25)';
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c;
}
export async function read(file: Blob, today: string): Promise<Cupom | null> {
  const [w, c] = await Promise.all([load(), canvasOf(file)]);
  const r = await w.recognize(c);
  return parse(r.data.text, today);
}
