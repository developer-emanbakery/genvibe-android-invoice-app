export interface OpenInvoice {
  number: string;
  amount: number;
}

export type InvoiceState = 'draft' | 'posted' | 'cancel';
export type InvoiceEdiStatus = 'sent' | 'pending' | 'error';

export interface InvoiceSummary {
  id: number;
  name: string | null;
  partnerId: number;
  customerName: string;
  invoiceDate: string | null;
  invoiceDateDue: string | null;
  amountTotal: number;
  amountResidual: number;
  state: InvoiceState;
  paymentState: string | null;
  ediState: string | null;
  ediStatus: InvoiceEdiStatus;
  ediErrorMessage: string | null;
}

export interface InvoiceLineDetail {
  id: number;
  moveId: number;
  productId: number | null;
  productName: string | null;
  description: string;
  quantity: number;
  priceUnit: number;
  taxIds: number[];
  priceSubtotal: number;
  priceTotal: number;
}

export interface InvoiceDetail extends InvoiceSummary {
  moveType: 'out_invoice';
  invoiceUserId: number;
  lines: InvoiceLineDetail[];
}

export interface Customer {
  id: string;
  odooId: number;
  name: string;
  vat: string;
  phone: string | null;
  mobile: string | null;
  email: string | null;
  street: string | null;
  city: string | null;
  credit: number;
  totalInvoiced: number;
  /** Balance owed, in SAR. */
  balance: number;
}

export interface Product {
  id: string;
  odooId: number;
  name: string;
  defaultCode: string | null;
  /** Price-per-unit cap in SAR. */
  maxPrice: number;
  uomId: number | null;
  uomName: string | null;
  taxesIds: number[];
  barcode: string | null;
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
