import type { Guardado } from './tipos';
import { defaultStore, limpar, put, type Resposta } from './armazenamento';

const PENDENTE = 'mg-pendente';
type Obj = Record<string, unknown>;
const ehObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const temIds = (v: unknown): v is Array<Obj & { id: string }> => Array.isArray(v) && v.every((x) => ehObj(x) && x.id != null);
const copia = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (ehObj(a) && ehObj(b)) {
    const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...ks].every((k) => igual(a[k], b[k]));
  }
  return false;
}

/**
 * Junta o que mudou aqui com o que mudou em outro aparelho, a partir da última versão em comum.
 * Se os dois mexeram no mesmo campo, vale o daqui; se um apagou e o outro editou, o item fica.
 */
export function juntar(base: unknown, meu: unknown, deles: unknown): unknown {
  if (igual(meu, base)) return deles;
  if (igual(deles, base)) return meu;
  if (meu === undefined) return deles;
  if (deles === undefined) return meu;
  if (temIds(meu) && temIds(deles)) {
    const b = new Map((temIds(base) ? base : []).map((x) => [x.id, x]));
    const m = new Map(meu.map((x) => [x.id, x])), d = new Map(deles.map((x) => [x.id, x]));
    const mexiNaOrdem = !igual(meu.map((x) => x.id).filter((id) => b.has(id)), [...b.keys()].filter((id) => m.has(id)));
    const ordem = new Set([...(mexiNaOrdem ? m : d).keys(), ...(mexiNaOrdem ? d : m).keys()]);
    return [...ordem].map((id) => juntar(b.get(id), m.get(id), d.get(id))).filter((x) => x !== undefined);
  }
  if (ehObj(meu) && ehObj(deles)) {
    const b = ehObj(base) ? base : {}, out: Obj = {};
    new Set([...Object.keys(deles), ...Object.keys(meu)]).forEach((k) => {
      const v = juntar(b[k], meu[k], deles[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  return meu;
}

interface Pendente { base: Guardado; rev: string | null; store: Guardado }
interface Ligacao {
  buscar: typeof fetch;
  guardar: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  atual: () => Guardado;
  trocar: (s: Guardado) => void;
  falhou: (motivo: 'rede' | 'tamanho') => void;
}

/** Manda as mudanças para a nuvem sem apagar as de outro aparelho e guarda no navegador o que ainda não subiu. */
export class Nuvem {
  private base: Guardado = defaultStore();
  private rev: string | null = null;
  private enviando: Promise<void> | null = null;

  constructor(private l: Ligacao) {}

  /** Começa do que veio do servidor, ou do nada se ele não respondeu, e recoloca o que ficou sem subir. */
  abrir(store: Guardado, rev: string | null): Guardado {
    const p = this.pendente();
    this.base = copia(store);
    this.rev = rev;
    if (!p) return store;
    return limpar(juntar(p.base, p.store, store) as Guardado);
  }

  get versao(): string | null { return this.rev; }

  temPendente(): boolean { return this.pendente() !== null; }

  anotar(): void {
    try { this.l.guardar.setItem(PENDENTE, JSON.stringify({ base: this.base, rev: this.rev, store: this.l.atual() } satisfies Pendente)); } catch { }
  }

  enviar(aoSair = false): Promise<void> {
    if (this.enviando && !aoSair) return this.enviando;
    const p = this.rodada(aoSair).finally(() => { if (this.enviando === p) this.enviando = null; });
    this.enviando = p;
    return p;
  }

  private async rodada(aoSair: boolean): Promise<void> {
    for (let i = 0; i < 8; i++) {
      const indo = copia(this.l.atual());
      let r: Resposta;
      try { r = await put(this.l.buscar, indo, this.rev, aoSair); } catch (e) { this.l.falhou((e as Error).message === 'too_large' ? 'tamanho' : 'rede'); return; }
      if (r.conflito) {
        const deles = limpar(r.store || {});
        const junto = limpar(juntar(this.base, this.l.atual(), deles) as Guardado);
        this.base = copia(deles); this.rev = r.rev;
        this.l.trocar(junto);
        this.anotar();
        continue;
      }
      this.base = indo; this.rev = r.rev;
      if (igual(this.l.atual(), indo)) { this.esquecer(); return; }
      this.anotar();
    }
    this.l.falhou('rede');
  }

  private esquecer(): void { try { this.l.guardar.removeItem(PENDENTE); } catch { } }

  private pendente(): Pendente | null {
    try { const p = JSON.parse(this.l.guardar.getItem(PENDENTE) || 'null'); return p && ehObj(p.store) && ehObj(p.base) ? p : null; } catch { return null; }
  }
}
