/** Um PDF simples escrito à mão: textos em Helvetica, retângulos e linhas, sem biblioteca. As medidas são em pontos, com o zero no alto da página. */
const LARGURA = 595.28, ALTURA = 841.89;

const NORMAL = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const NEGRITO = '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'.split(' ').map(Number);
const FORA_DO_LATIN1: Record<string, [number, number]> = { '–': [0x96, 556], '−': [0x96, 556], '—': [0x97, 1000], '…': [0x85, 1000], '•': [0x95, 350], '€': [0x80, 556], '‘': [0x91, 222], '’': [0x92, 222], '“': [0x93, 333], '”': [0x94, 333] };

/** Só o que a fonte do PDF sabe escrever: espaço especial vira espaço, e o que não existe nela (um emoji, por exemplo) sai. */
const limpar = (s: string): string => Array.from(s.normalize('NFC').replace(/[\u00a0\u2009\u202f]/g, ' ')).filter((c) => c in FORA_DO_LATIN1 || (c >= ' ' && c <= '~') || (c >= '¡' && c <= 'ÿ')).join('');

function larguraDe(c: string, negrito: boolean): number {
  const fora = FORA_DO_LATIN1[c];
  if (fora) return fora[1];
  if (c === '·') return 278;
  const base = c.normalize('NFD').charCodeAt(0);
  return (negrito ? NEGRITO : NORMAL)[base - 32] ?? 556;
}

export interface Escrita { tam?: number; negrito?: boolean; cor?: string; direita?: boolean; max?: number }

const cor = (hex: string): string => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
const n = (v: number): string => String(Math.round(v * 100) / 100);

export class Pdf {
  readonly largura = LARGURA;
  readonly altura = ALTURA;
  private paginas: string[][] = [];

  constructor(private titulo: string, private idioma: string) { this.novaPagina(); }

  get pagina(): number { return this.paginas.length; }
  novaPagina(): void { this.paginas.push([]); }
  private por(s: string, pagina = this.paginas.length - 1): void { this.paginas[pagina]!.push(s); }

  medir(texto: string, tam: number, negrito = false): number {
    return Array.from(limpar(texto)).reduce((s, c) => s + larguraDe(c, negrito), 0) * tam / 1000;
  }

  /** `y` é a linha de base. Com `max`, o que não cabe termina em reticências. */
  texto(t: string, x: number, y: number, { tam = 10, negrito = false, cor: c = '#1D1D20', direita = false, max }: Escrita = {}, pagina?: number): void {
    let s = limpar(t);
    if (max !== undefined && this.medir(s, tam, negrito) > max) {
      while (s && this.medir(s + '…', tam, negrito) > max) s = s.slice(0, -1);
      s = s.trimEnd() + '…';
    }
    const hexa = Array.from(s, (l) => (FORA_DO_LATIN1[l]?.[0] ?? l.charCodeAt(0)).toString(16).padStart(2, '0')).join('');
    this.por(`BT /${negrito ? 'B' : 'N'} ${n(tam)} Tf ${cor(c)} rg ${n(direita ? x - this.medir(s, tam, negrito) : x)} ${n(ALTURA - y)} Td <${hexa}> Tj ET`, pagina);
  }

  retangulo(x: number, y: number, l: number, a: number, c: string): void {
    if (l > 0) this.por(`${cor(c)} rg ${n(x)} ${n(ALTURA - y - a)} ${n(l)} ${n(a)} re f`);
  }

  bytes(): Uint8Array {
    const objetos: string[] = [], novo = (s: string): number => objetos.push(s);
    const utf16 = 'FEFF' + Array.from({ length: this.titulo.length }, (_, i) => this.titulo.charCodeAt(i).toString(16).padStart(4, '0')).join('');
    const total = this.paginas.length, ids = this.paginas.map((_, i) => 6 + i * 2);
    novo(`<< /Type /Catalog /Pages 2 0 R /Lang (${this.idioma}) /ViewerPreferences << /DisplayDocTitle true >> >>`);
    novo(`<< /Type /Pages /Count ${total} /Kids [${ids.map((i) => `${i} 0 R`).join(' ')}] >>`);
    for (const f of ['Helvetica', 'Helvetica-Bold']) novo(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`);
    novo(`<< /Title <${utf16}> /Creator (Cora) >>`);
    for (const p of this.paginas) {
      novo(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(LARGURA)} ${n(ALTURA)}] /Resources << /Font << /N 3 0 R /B 4 0 R >> >> /Contents ${objetos.length + 2} 0 R >>`);
      const fluxo = p.join('\n');
      novo(`<< /Length ${fluxo.length} >>\nstream\n${fluxo}\nendstream`);
    }
    let s = '%PDF-1.4\n';
    const onde = objetos.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
    const inicio = s.length;
    s += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${onde.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${inicio}\n%%EOF\n`;
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  }
}
