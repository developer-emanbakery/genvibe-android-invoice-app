export interface OpenInvoice {
  number: string;
  amount: number;
}

export interface Customer {
  id: string;
  name: string;
  vat: string;
  /** Balance owed, in SAR. */
  balance: number;
  /** Listed newest first (as shown to the rep). */
  openInvoices: OpenInvoice[];
}

export interface Product {
  id: string;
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

export type DemoScenario = 'ok' | 'queue' | 'zatca' | 'pay' | 'off';
export type PaperWidth = 58 | 70 | 80;
export type PaymentType = 'cash' | 'bank';

export interface InvoiceHistoryItem {
  number: string;
  customerId: string;
  customerName: string;
  time: string;
  total: number;
  status: 'Cleared' | 'Pending';
}

export interface CashTotals {
  cash: number;
  bank: number;
}

export type AllocationStatus = 'settled' | 'partial' | 'none';

export interface Allocation {
  number: string;
  due: number;
  applied: number;
  status: AllocationStatus;
}
