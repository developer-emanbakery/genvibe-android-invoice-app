export interface OpenInvoice {
  number: string;
  amount: number;
}

export interface Customer {
  id: string;
  odooId?: number;
  name: string;
  vat: string;
  /** Balance owed, in SAR. */
  balance: number;
  /** Listed newest first (as shown to the rep). */
  openInvoices: OpenInvoice[];
}

export interface Product {
  id: string;
  odooId?: number;
  name: string;
  /** Price-per-unit cap in SAR. */
  maxPrice: number;
  /** Whether quantity may be fractional (sold by kg). */
  allowDecimalQty: boolean;
}

export interface CartLine {
  productId: string;
  name: string;
  quantity: number;
  price: number;
}

export type PaperWidth = 58 | 70 | 80;
export type PaymentType = 'cash' | 'bank';

export interface InvoiceHistoryItem {
  number: string;
  customerId: string;
  customerName: string;
  period: 'today' | 'yesterday';
  time: string;
  total: number;
  status: 'Cleared' | 'Pending';
}

export interface CashTotals {
  cash: number;
  bank: number;
}

export type RunKind = 'invoice' | 'payment';
export type RunOutcome = 'ok' | 'create_error' | 'post_error';

/** One create-invoice / record-payment attempt, shared by the processing and result screens. */
export interface RunSession {
  kind: RunKind;
  reference: string;
  customerId: string;
  total: number;
  outcome: RunOutcome | null;
  /** True when opened from history (no processing, no payment row). */
  archived: boolean;
  odooMoveId?: number;
  odooMoveName?: string | null;
  errorMessage?: string;
  operationUncertain?: boolean;
}

export interface PaymentDraft {
  amount: number;
  type: PaymentType;
  bank: number;
  reference: string;
}

export type AllocationStatus = 'settled' | 'partial' | 'none';

export interface Allocation {
  number: string;
  due: number;
  applied: number;
  status: AllocationStatus;
}
