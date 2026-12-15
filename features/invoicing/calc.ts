import type { Allocation, CartLine, Customer, OpenInvoice } from './types';

export const VAT_RATE = 0.15;

export interface Totals {
  subtotal: number;
  vat: number;
  total: number;
}

/** Cart totals with 15% VAT. */
export function calcTotals(lines: readonly CartLine[]): Totals {
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.price, 0);
  const vat = subtotal * VAT_RATE;
  return { subtotal, vat, total: subtotal + vat };
}

export type PriceCheck = { ok: true } | { ok: false; message: string };

/** A unit price may never exceed the product's maximum. */
export function validatePrice(price: number, maxPrice: number): PriceCheck {
  if (price > maxPrice) {
    const fmt = (n: number) => n.toFixed(2);
    return {
      ok: false,
      message: `PRICE LIMIT EXCEEDED: SAR ${fmt(price)} is above the maximum of SAR ${fmt(maxPrice)} for this product. Enter a lower price.`,
    };
  }
  return { ok: true };
}

export interface AllocationResult {
  allocations: Allocation[];
  /** Money left over after every open invoice is covered; kept as customer credit. */
  credit: number;
}

/** Applies a payment to open invoices, oldest first (input is newest first). */
export function allocateOldestFirst(openInvoices: readonly OpenInvoice[], amount: number): AllocationResult {
  let remaining = amount;
  const allocations = [...openInvoices].reverse().map<Allocation>((invoice) => {
    const applied = Math.min(remaining, invoice.amount);
    remaining -= applied;
    return {
      number: invoice.number,
      due: invoice.amount,
      applied,
      status: applied <= 0 ? 'none' : applied < invoice.amount ? 'partial' : 'settled',
    };
  });
  return { allocations, credit: Math.max(0, remaining) };
}

export function totalOwed(customers: readonly Customer[]): number {
  return customers.reduce((sum, customer) => sum + customer.balance, 0);
}
