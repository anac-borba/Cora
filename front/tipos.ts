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
  purchaseDate?: string | null;
  manual?: boolean;
  note?: string;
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
}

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
  invest: { rate: number; monthly: number | null };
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
}
export interface Fixos { items: Fixo[]; at: (mes: number) => number }

export interface Cupom { amount: number; desc: string; date: string; method: string; category?: string }
export interface Recibo { type: 'receipt'; key: string; stage: 'reading' | 'ask' | 'fail' | 'edit' | 'no'; data?: Cupom | null }
export interface Periodo { atras?: number; meses?: number; mes?: number; tudo?: boolean }
export type Pedido =
  | { type: 'installments'; amount: number }
  | { type: 'sum'; term: string; per?: Periodo }
  | { type: 'sim'; amount: number | null }
  | { type: 'fit'; amount: number; desc: string }
  | { type: 'add'; amount: number; desc: string; method: string | null; ago: number };
export type Resposta = Recibo | { type: 'add'; id: string; guess?: boolean } | Exclude<Pedido, { type: 'add' }>;
export interface Mensagem { w: 'u' | 'p'; t?: string; id?: string | null; r?: Resposta }

export type Aba = 'inicio' | 'gastos' | 'simular' | 'penny' | 'fixos' | 'calendario' | 'invest' | 'config';
export type Grupo = 'methods' | 'cats' | 'days';
export type Filtros = Record<Grupo, string[]>;
export interface Simulacao { valor: string; juros: string; desc: string; pay: string }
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
}

export type Tom = 'default' | 'success' | 'error' | 'danger';
export interface Aviso { title: string; message?: string; tone?: Tom; duration?: number; action?: { label: string; fn: () => void } }
export type Botao = Omit<HTMLButtonElement, 'dataset'> & { dataset: Record<string, string> };
export interface Falha { error?: string; status?: number; step?: string; missing?: string[] }
