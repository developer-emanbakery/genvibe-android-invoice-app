import type { CartLine } from '../../features/invoicing/types';
import {
  OdooIntegrationError,
  OdooInvoicePostError,
  type OdooConfig,
} from './config.ts';
import { OdooJsonRpcClient } from './json-rpc.ts';
import type { OdooSessionManager } from './session-manager.ts';

export interface InvoiceLineMapping {
  productOdooId: number;
  quantity: number;
  priceUnit: number;
}

export interface CustomerInvoicePayload {
  move_type: 'out_invoice';
  partner_id: number;
  invoice_date: string;
  invoice_line_ids: [0, 0, { product_id: number; quantity: number; price_unit: number }][];
}

export interface PostedInvoice {
  moveId: number;
  name: string | null;
}

export function buildCustomerInvoicePayload(
  partnerOdooId: number,
  lines: readonly InvoiceLineMapping[],
  invoiceDate = localDate(),
): CustomerInvoicePayload {
  if (!Number.isSafeInteger(partnerOdooId) || partnerOdooId <= 0) {
    throw new OdooIntegrationError('This customer is missing a valid Odoo partner ID.', 'validation');
  }
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(invoiceDate);
  if (!dateParts) {
    throw new OdooIntegrationError('Invoice date must use YYYY-MM-DD format.', 'validation');
  }
  const [, yearText, monthText, dayText] = dateParts;
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, Number(dayText)));
  if (
    date.getUTCFullYear() !== Number(yearText) ||
    date.getUTCMonth() !== Number(monthText) - 1 ||
    date.getUTCDate() !== Number(dayText)
  ) {
    throw new OdooIntegrationError('Invoice date must be a valid calendar date.', 'validation');
  }
  if (lines.length === 0) {
    throw new OdooIntegrationError('Add at least one product before creating an invoice.', 'validation');
  }

  return {
    move_type: 'out_invoice',
    partner_id: partnerOdooId,
    invoice_date: invoiceDate,
    invoice_line_ids: lines.map((line): CustomerInvoicePayload['invoice_line_ids'][number] => {
      if (!Number.isSafeInteger(line.productOdooId) || line.productOdooId <= 0) {
        throw new OdooIntegrationError('A product is missing a valid Odoo product ID.', 'validation');
      }
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        throw new OdooIntegrationError('Every invoice quantity must be greater than zero.', 'validation');
      }
      if (!Number.isFinite(line.priceUnit) || line.priceUnit <= 0) {
        throw new OdooIntegrationError('Every unit price must be greater than zero.', 'validation');
      }
      return [0, 0, {
        product_id: line.productOdooId,
        quantity: line.quantity,
        price_unit: line.priceUnit,
      }];
    }),
  };
}

export async function createAndPostCustomerInvoice(
  config: OdooConfig,
  sessions: OdooSessionManager,
  partnerOdooId: number,
  lines: readonly InvoiceLineMapping[],
  onCreated?: (moveId: number) => void,
): Promise<PostedInvoice> {
  const client = new OdooJsonRpcClient(config, sessions);
  const payload = buildCustomerInvoicePayload(partnerOdooId, lines);
  const moveId = await client.execute<number>('account.move', 'create', [payload]);
  if (!Number.isSafeInteger(moveId) || moveId <= 0) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice record ID.', 'network', true);
  }
  try {
    onCreated?.(moveId);
    return await postAndReadInvoice(client, moveId);
  } catch (error) {
    if (error instanceof OdooInvoicePostError) throw error;
    if (error instanceof OdooIntegrationError) {
      throw new OdooInvoicePostError(moveId, error.message, error.uncertain);
    }
    throw new OdooInvoicePostError(moveId, 'The invoice was created, but Odoo did not confirm posting.', true);
  }
}

export async function retryPostingCustomerInvoice(
  config: OdooConfig,
  sessions: OdooSessionManager,
  moveId: number,
): Promise<PostedInvoice> {
  if (!Number.isSafeInteger(moveId) || moveId <= 0) {
    throw new OdooIntegrationError('The Odoo invoice ID is invalid.', 'validation');
  }
  return postAndReadInvoice(new OdooJsonRpcClient(config, sessions), moveId);
}

export function mapInvoiceLines(
  lines: readonly CartLine[],
  productIds: ReadonlyMap<string, number | undefined>,
): InvoiceLineMapping[] {
  return lines.map((line) => {
    const productOdooId = productIds.get(line.productId);
    if (productOdooId === undefined) {
      throw new OdooIntegrationError(`Product "${line.name}" has no Odoo product ID.`, 'validation');
    }
    return { productOdooId, quantity: line.quantity, priceUnit: line.price };
  });
}

async function postAndReadInvoice(client: OdooJsonRpcClient, moveId: number): Promise<PostedInvoice> {
  try {
    const [existing] = await client.execute<{ state: string; name: string }[]>(
      'account.move',
      'read',
      [[moveId]],
      { fields: ['state', 'name'] },
    );
    if (!existing) throw new OdooIntegrationError('Odoo could not find the created invoice.', 'rpc');
    if (existing.state !== 'posted') {
      await client.execute<boolean>('account.move', 'action_post', [[moveId]]);
    }

    const [posted] = await client.execute<{ state: string; name: string }[]>(
      'account.move',
      'read',
      [[moveId]],
      { fields: ['state', 'name'] },
    );
    if (posted?.state !== 'posted') {
      throw new OdooIntegrationError('Odoo did not confirm that the invoice is posted.', 'rpc', true);
    }
    return { moveId, name: posted.name || null };
  } catch (error) {
    if (error instanceof OdooIntegrationError) throw error;
    throw new OdooIntegrationError('Odoo could not confirm the invoice posting status.', 'network', true);
  }
}

function localDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
