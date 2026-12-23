import type { IncomingMessage, ServerResponse } from 'http';

// A Vercel pode entregar o corpo já lido em req.body.
export type Req = IncomingMessage & { body?: unknown };
export type Res = ServerResponse;

export type AccountKind = 'card' | 'savings' | 'checking' | 'other';
export type TxKind = 'expense' | 'income' | 'internal';
export type Category =
  | 'Gatos' | 'Assinaturas' | 'Contas e planos' | 'Alimentação' | 'Transporte'
  | 'Lazer' | 'Faculdade' | 'Saúde' | 'Compras';

export interface Account {
  id: string;
  kind: AccountKind;
  name: string;
  balance: number | null;
  credit: { limit: number | null; available: number | null; dueDate: string | null; closeDate: string | null } | null;
}

export interface Installment { n: number; total: number }

export interface Tx {
  id: string;
  account: 'card' | 'bank';
  date: string; // AAAA-MM-DD
  desc: string;
  amount: number; // sempre positivo; o sentido está em dir
  dir: 'in' | 'out';
  method: string;
  category: Category | null;
  kind: TxKind;
  key: string;
  status: string;
  inst: Installment | null;
  purchaseDate: string | null;
}

export interface Investment {
  id: string;
  name: string;
  type: string | null;
  subtype: string | null;
  balance: number | null;
  amount: number | null;
  rate: number | null;
  date: string | null;
}

export interface AppData {
  meta: { demo: boolean; generatedAt: string; consentExpiresAt: string | null; itemUpdatedAt?: string | null };
  accounts: Account[];
  transactions: Tx[];
  investments: Investment[];
}

/* ---- O que a Pluggy devolve (só os campos usados) ---- */

export interface PluggyAccount {
  id: string;
  type?: string;
  subtype?: string;
  name?: string | null;
  marketingName?: string | null;
  balance?: number | null;
  creditData?: {
    creditLimit?: number | null;
    availableCreditLimit?: number | null;
    balanceDueDate?: string | null;
    balanceCloseDate?: string | null;
  } | null;
}

export interface PluggyTx {
  id: string;
  description?: string | null;
  descriptionRaw?: string | null;
  amount?: number | null;
  type?: string;
  date?: string;
  category?: string | null;
  status?: string;
  paymentData?: { paymentMethod?: string | null } | null;
  creditCardMetadata?: {
    installmentNumber?: number | null;
    totalInstallments?: number | null;
    purchaseDate?: string | null;
  } | null;
}

export interface PluggyInvestment {
  id: string;
  name?: string | null;
  type?: string | null;
  subtype?: string | null;
  balance?: number | null;
  amount?: number | null;
  rate?: number | null;
  date?: string | null;
}

export interface Page<T> { results?: T[]; next?: string | null }
