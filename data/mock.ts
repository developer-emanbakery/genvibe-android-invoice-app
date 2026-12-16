import type { CashTotals, Customer, InvoiceHistoryItem, Product } from '@/features/invoicing/types';

export const DEMO_USER = {
  name: 'Suhail',
  initials: 'SU',
  email: 'suhail@inv.emanbakeries.com',
  appVersion: '2.0.0 (build 200)',
} as const;

export const CUSTOMERS: Customer[] = [
  {
    id: 'c1',
    name: 'Al Rawaq Al Halabi Restaurant',
    vat: '300124587100003',
    balance: 420.5,
    openInvoices: [
      { number: 'INV/10432', amount: 312.5 },
      { number: 'INV/10377', amount: 108 },
    ],
  },
  { id: 'c2', name: 'Najd Grocery', vat: '310987654300003', balance: 0, openInvoices: [] },
  {
    id: 'c3',
    name: 'Hotel Corniche Catering',
    vat: '300555111200003',
    balance: 1180,
    openInvoices: [
      { number: 'INV/10301', amount: 700 },
      { number: 'INV/10255', amount: 480 },
    ],
  },
  {
    id: 'c4',
    name: 'Baraka Mini Market',
    vat: '301222333400003',
    balance: 95.75,
    openInvoices: [{ number: 'INV/10402', amount: 95.75 }],
  },
];

export const PRODUCTS: Product[] = [
  { id: 'p1', name: 'Arabic bread pack', maxPrice: 1, allowDecimalQty: false },
  { id: 'p2', name: 'Samoli loaf', maxPrice: 1, allowDecimalQty: false },
  { id: 'p3', name: 'Toast bread', maxPrice: 3.5, allowDecimalQty: false },
  { id: 'p4', name: 'Burger bun pack', maxPrice: 2, allowDecimalQty: false },
  { id: 'p5', name: 'Croissant', maxPrice: 1.5, allowDecimalQty: false },
  { id: 'p6', name: "Za'atar manakish", maxPrice: 2, allowDecimalQty: false },
  { id: 'p7', name: 'Kaak (by kg)', maxPrice: 18, allowDecimalQty: true },
];

export const INVOICE_HISTORY: InvoiceHistoryItem[] = [
  { number: 'INV/10501', customerId: 'c2', customerName: 'Najd Grocery', period: 'today', time: '14:20', total: 86.25, status: 'Cleared' },
  { number: 'INV/10498', customerId: 'c4', customerName: 'Baraka Mini Market', period: 'today', time: '12:05', total: 95.75, status: 'Cleared' },
  { number: 'INV/10490', customerId: 'c3', customerName: 'Hotel Corniche Catering', period: 'yesterday', time: '09:40', total: 700, status: 'Pending' },
  { number: 'INV/10477', customerId: 'c1', customerName: 'Al Rawaq Al Halabi Restaurant', period: 'yesterday', time: '07:15', total: 312.5, status: 'Cleared' },
];

export const CASH_BY_PERIOD: { today: CashTotals; yesterday: CashTotals; all: CashTotals } = {
  today: { cash: 1845.5, bank: 960 },
  yesterday: { cash: 2310, bank: 1120 },
  all: { cash: 4155.5, bank: 2080 },
};
