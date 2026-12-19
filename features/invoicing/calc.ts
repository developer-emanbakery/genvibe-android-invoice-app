import type { Allocation, CartLine, Customer, InvoiceDetail, OpenInvoice } from './types';

export const VAT_RATE = 0.15;

export interface Totals {
  subtotal: number;
  vat: number;
  total: number;
}

export type ValueCheck = { ok: true } | { ok: false; message: string };

export function validateQuantity(quantity: number, allowDecimal: boolean): ValueCheck {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { ok: false, message: 'Enter a number greater than 0.' };
  }
  if (!allowDecimal && !Number.isInteger(quantity)) {
    return { ok: false, message: 'This product must be entered in whole units.' };
  }
  return { ok: true };
}

/** A unit price must be finite, positive, and within the product's configured cap. */
export function validatePrice(price: number, maxPrice: number): ValueCheck {
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, message: 'Enter a valid price greater than 0.' };
  }
  if (!Number.isFinite(maxPrice) || maxPrice <= 0) {
    return { ok: false, message: 'A valid price limit is not available for this product.' };
  }
  if (price > maxPrice) {
    const fmt = (n: number) => n.toFixed(2);
    return {
      ok: false,
      message: `PRICE LIMIT EXCEEDED: SAR ${fmt(price)} is above the maximum of SAR ${fmt(maxPrice)} for this product. Enter a lower price.`,
    };
  }
  return { ok: true };
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Cart totals with 15% VAT. */
export function calcTotals(lines: readonly CartLine[]): Totals {
  const subtotal = roundCurrency(lines.reduce((sum, line) => sum + roundCurrency(line.quantity * line.price), 0));
  const vat = roundCurrency(subtotal * VAT_RATE);
  return { subtotal, vat, total: roundCurrency(subtotal + vat) };
}

export interface InvoiceDetailTotals {
  subtotal: number;
  vat: number;
  total: number;
  balanceDue: number;
}

export function calcInvoiceDetailTotals(
  invoice: Pick<InvoiceDetail, 'lines' | 'amountTotal' | 'amountResidual'>,
): InvoiceDetailTotals {
  const subtotal = roundCurrency(invoice.lines.reduce((sum, line) => sum + line.priceSubtotal, 0));
  return {
    subtotal,
    vat: roundCurrency(invoice.amountTotal - subtotal),
    total: invoice.amountTotal,
    balanceDue: invoice.amountResidual,
  };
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
