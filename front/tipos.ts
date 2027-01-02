import type { AppData, Installment } from '../lib/types';

export type { Account, Installment, Investment } from '../lib/types';
export type Mapa<T> = Record<string, T>;
export type Dados = Omit<AppData, 'transactions'> & { transactions: Tx[] };

export interface Tx {
  id: string;
  account?: string;
  date: string;
  desc: string;
  amount: number;
  dir: 'in' | 'out';
  method: string;
  category: string | null;
  kind: 'expense' | 'income' | 'internal';
  key: string;
  status?: string;
  inst: Installment | null;
  due?: string;
  purchaseDate?: string | null;
  manual?: boolean;
  note?: string;
  /** Crédito que devolve uma compra. */
  refund?: boolean;
  /** Quanto desta compra já voltou por estorno. */
  back?: number;
  /** Valor inteiro, quando `amount` é só a parte da pessoa. */
  total?: number;
  /** O cartão da compra, para quem tem mais de um. */
  card?: string;
  /** O nome que veio do banco, quando a pessoa deu outro. */
  orig?: string;
}

export interface Lancamento {
  id: string;
  date: string;
  desc: string;
  amount: number;
  method: string;
  kind: 'expense' | 'income';
  category?: string | null;
  note?: string;
  wait?: boolean;
  seen?: string[];
  /** Valor inteiro de uma compra dividida; `amount` é a parte da pessoa. */
  total?: number;
  /** Número de parcelas; `amount` é o valor de cada uma. */
  parc?: number;
}

export interface Divida { id: string; who: string; amount: number; desc: string; date: string; paid?: boolean; tx?: string; eu?: boolean }
export interface Mensal { id: string; desc: string; amount: number; day: number }
export interface Categoria { id: string; name: string; color: string }
export interface Meta { id: string; name: string; target: number; saved: number; monthly: number; until?: string }
export type Destaque = 'blue' | 'green' | 'violet';
export interface Visual { accent: Destaque; face: string; body: string }

export interface Guardado {
  manual: Lancamento[];
  rules: Mapa<string>;
  goals: Meta[];
  budget: number | null;
  cofrinho: number | null;
  fixedHidden: Mapa<boolean>;
  fixedMarked?: Mapa<boolean>;
  catCount: number;
  cats: Categoria[] | null;
  hidden: Mapa<{ d: string; a: number; dt: string; dir: string }>;
  hideKeys: Mapa<{ n: string }>;
  notes: Mapa<string>;
  names?: Mapa<string>;
  shares?: Mapa<number>;
  onlyCat?: Mapa<string>;
  limits?: Mapa<number>;
  yearly?: Mapa<boolean>;
  bills?: Mapa<boolean>;
  /** O que outras pessoas devem ou, com `eu`, o que a pessoa deve; `tx` é o lançamento que deu origem. */
  owed?: Divida[];
  /** Gastos de todo mês que a pessoa contou e que ainda não chegaram do banco. */
  monthly?: Mensal[];
  /** O dia de vencimento que a pessoa informou, por conta fixa. */
  dueDays?: Mapa<number>;
  invest: { rate: number; monthly: number | null; mine?: boolean };
  look: Visual;
}

export type TipoFixo = 'inst' | 'sub' | 'bill' | 'other';
export interface Fixo {
  type: TipoFixo;
  key: string;
  desc: string;
  amount: number;
  day: number;
  method?: string;
  marked?: boolean;
  n?: number;
  total?: number;
  endOffset?: number;
  /** O dia é certo: veio do cartão, do boleto ou da pessoa. Sem isso, é só o dia em que ela costuma pagar. */
  certo?: boolean;
  /** Veio de "todo mês pago", e não do banco. */
  mensal?: string;
}
export interface Fixos { items: Fixo[]; at: (mes: number) => number }

export interface Cupom { amount: number; desc: string; date: string; method: string; category?: string }
export interface Recibo { type: 'receipt'; key: string; stage: 'reading' | 'ask' | 'fail' | 'edit' | 'no'; data?: Cupom | null }
export interface Periodo { atras?: number; meses?: number; mes?: number; tudo?: boolean; ano?: boolean; anoPassado?: boolean; /** Do dia tal ao dia tal do mês. */ dias?: [number, number]; /** Dias desta semana, com segunda valendo 0. */ naSemana?: [number, number]; dia?: number; semana?: 0 | 1 }
export type Pedido =
  | { type: 'parc'; amount: number; n: number; desc: string; ago: number }
  | { type: 'income'; amount: number; desc: string; method: string | null; ago: number }
  | { type: 'save'; amount: number; term: string }
  | { type: 'limit'; amount: number; term: string }
  | { type: 'split'; term: string; n: number; com?: string[] }
  | { type: 'owe'; who: string[]; amount: number; desc: string; eu?: boolean }
  | { type: 'paid'; who: string; amount?: number; metade?: boolean; eu?: boolean }
  | { type: 'valor'; term: string; amount: number }
  | { type: 'desfaz' }
  | { type: 'teto'; term: string }
  | { type: 'conta'; term: string; foco: 'vence' | 'acaba' | 'cancela' }
  | { type: 'compara'; a: number; b: number | null }
  | { type: 'meta'; name: string; amount: number; ate?: number }
  | { type: 'fixar'; term: string }
  | { type: 'vence'; term: string; dia: number }
  | { type: 'mensal'; amount: number; desc: string; dia: number }
  | { type: 'del'; term: string }
  | { type: 'recat'; term: string; cat: string }
  | { type: 'sum'; term: string; per?: Periodo; tipo?: 'entrou' | 'sobrou' | 'media'; acima?: number; abaixo?: number }
  | { type: 'sim'; amount: number | null; n?: number }
  | { type: 'fit'; amount: number; desc: string }
  | { type: 'add'; amount: number; desc: string; method: string | null; ago: number; split?: number; com?: string[] };
export type Resposta = Recibo | { type: 'add'; id: string; guess?: boolean } | { type: 'adds'; ids: string[]; guess?: boolean } | { type: 'feito'; say: string; tx?: string; ver?: Aba } | Extract<Pedido, { type: 'sum' | 'sim' | 'fit' | 'teto' | 'conta' | 'compara' }>;
export interface Mensagem { w: 'u' | 'p'; t?: string; id?: string | null; r?: Resposta }

export type Aba = 'inicio' | 'gastos' | 'simular' | 'penny' | 'fixos' | 'calendario' | 'invest' | 'config';
export type Grupo = 'methods' | 'cats' | 'days';
export type Filtros = Record<Grupo, string[]>;
export interface Simulacao { n: string; valor: string; juros: string; desc: string; pay: string }
export interface Estado {
  chat: Mensagem[];
  tab: Aba;
  month: string;
  dir: 'in' | 'out';
  filter: string;
  fl: Filtros;
  q: string;
  showAll: boolean;
  cal: { off: number; sort: 'date' | 'amount' };
  sim: Simulacao;
  /** De onde a pessoa veio, para o botão de voltar. */
  volta: Aba;
}

export type Tom = 'default' | 'success' | 'error' | 'danger';
export interface Aviso { title: string; message?: string; tone?: Tom; duration?: number; action?: { label: string; fn: () => void } }
export type Botao = Omit<HTMLButtonElement, 'dataset'> & { dataset: Record<string, string> };
export interface Falha { error?: string; status?: number; step?: string; missing?: string[] }
