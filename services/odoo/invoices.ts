import type {
  CartLine,
  InvoiceDetail,
  InvoiceEdiStatus,
  InvoiceLineDetail,
  InvoiceState,
  InvoiceSummary,
} from '../../features/invoicing/types';
import {
  getOdooConfig,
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

export async function postDraftInvoice(
  moveId: number,
  client?: OdooJsonRpcClient,
): Promise<InvoiceDetail> {
  if (!Number.isSafeInteger(moveId) || moveId <= 0) {
    throw new OdooIntegrationError('The Odoo invoice ID is invalid.', 'validation');
  }
  let rpcClient = client;
  if (!rpcClient) {
    const { odooSessionManager } = await import('./session-runtime.ts');
    rpcClient = new OdooJsonRpcClient(getOdooConfig(), odooSessionManager);
  }
  const sessionUid = rpcClient.getSessionUid();
  const records = await rpcClient.execute<unknown[]>('account.move', 'read', [[moveId]], {
    fields: ['id', 'state', 'invoice_user_id'],
  });
  if (!Array.isArray(records) || records.length === 0) {
    throw new OdooIntegrationError('Invoice not found or you do not have access to it.', 'rpc');
  }
  const record = invoiceRecord(records[0]);
  if (invoiceId(record.id) !== moveId) {
    throw new OdooIntegrationError('Odoo returned a different invoice than requested.', 'rpc');
  }
  if (invoiceMany2oneId(record.invoice_user_id, 'invoice salesperson') !== sessionUid) {
    throw new OdooIntegrationError('You can only post invoices assigned to your Odoo account.', 'validation');
  }
  if (record.state !== 'draft') {
    throw new OdooIntegrationError('Only draft invoices can be posted.', 'validation');
  }

  await rpcClient.execute<boolean>('account.move', 'action_post', [[moveId]]);
  const invoice = await fetchInvoiceDetail(moveId, rpcClient);
  if (invoice.state !== 'posted') {
    throw new OdooIntegrationError('Odoo did not confirm that the invoice was posted.', 'rpc', true);
  }
  return invoice;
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

const INVOICE_SEARCH_FIELDS = [
  'id',
  'name',
  'partner_id',
  'invoice_date',
  'invoice_date_due',
  'amount_total',
  'amount_residual',
  'state',
  'payment_state',
  'edi_state',
  'edi_error_message',
];
const INVOICE_SEARCH_ORDER = 'invoice_date desc, id desc';
const INVOICE_SEARCH_LIMIT = 50;
const INVOICE_DETAIL_FIELDS = [
  'id',
  'name',
  'move_type',
  'invoice_user_id',
  'partner_id',
  'invoice_date',
  'invoice_date_due',
  'amount_total',
  'amount_residual',
  'state',
  'payment_state',
  'edi_state',
  'edi_error_message',
];
const INVOICE_LINE_FIELDS = [
  'id',
  'move_id',
  'product_id',
  'name',
  'quantity',
  'price_unit',
  'tax_ids',
  'price_subtotal',
  'price_total',
];

export async function fetchInvoices(client: OdooJsonRpcClient): Promise<InvoiceSummary[]> {
  const domain = [
    ['move_type', '=', 'out_invoice'],
    ['invoice_user_id', '=', client.getSessionUid()],
  ];
  const records = await client.execute<unknown[]>('account.move', 'search_read', [domain], {
    fields: INVOICE_SEARCH_FIELDS,
    order: INVOICE_SEARCH_ORDER,
    limit: INVOICE_SEARCH_LIMIT,
  });
  if (!Array.isArray(records)) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice list.', 'rpc');
  }
  return records.map(mapInvoiceSummary);
}

export async function fetchInvoiceDetail(
  moveId: number,
  client?: OdooJsonRpcClient,
): Promise<InvoiceDetail> {
  if (!Number.isSafeInteger(moveId) || moveId <= 0) {
    throw new OdooIntegrationError('The Odoo invoice ID is invalid.', 'validation');
  }
  let rpcClient = client;
  if (!rpcClient) {
    const { odooSessionManager } = await import('./session-runtime.ts');
    rpcClient = new OdooJsonRpcClient(getOdooConfig(), odooSessionManager);
  }
  const sessionUid = rpcClient.getSessionUid();
  const records = await rpcClient.execute<unknown[]>('account.move', 'read', [[moveId]], {
    fields: INVOICE_DETAIL_FIELDS,
  });
  if (!Array.isArray(records) || records.length === 0) {
    throw new OdooIntegrationError('Invoice not found or you do not have access to it.', 'rpc');
  }

  const record = invoiceRecord(records[0]);
  const summary = mapInvoiceSummary(record);
  const invoiceUserId = invoiceMany2oneId(record.invoice_user_id, 'invoice salesperson');
  if (record.move_type !== 'out_invoice' || invoiceUserId !== sessionUid) {
    throw new OdooIntegrationError('Invoice not found or you do not have access to it.', 'rpc');
  }

  const lineRecords = await rpcClient.execute<unknown[]>('account.move.line', 'search_read', [[
    ['move_id', '=', moveId],
    ['display_type', '=', 'product'],
  ]], {
    fields: INVOICE_LINE_FIELDS,
  });
  if (!Array.isArray(lineRecords)) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice line list.', 'rpc');
  }

  return {
    ...summary,
    moveType: 'out_invoice',
    invoiceUserId,
    lines: lineRecords.map((line) => mapInvoiceLineDetail(line, moveId)),
  };
}

function mapInvoiceSummary(value: unknown): InvoiceSummary {
  const record = invoiceRecord(value);
  const [partnerId, customerName] = invoicePartner(record.partner_id);
  const ediState = invoiceOptionalString(record.edi_state, 'EDI state');
  const ediErrorMessage = invoiceOptionalString(record.edi_error_message, 'EDI error message');

  return {
    id: invoiceId(record.id),
    name: invoiceOptionalString(record.name, 'invoice number'),
    partnerId,
    customerName,
    invoiceDate: invoiceDate(record.invoice_date, 'invoice date'),
    invoiceDateDue: invoiceDate(record.invoice_date_due, 'invoice due date'),
    amountTotal: invoiceNumber(record.amount_total, 'invoice total'),
    amountResidual: invoiceNumber(record.amount_residual, 'invoice residual'),
    state: invoiceState(record.state),
    paymentState: invoiceOptionalString(record.payment_state, 'payment state'),
    ediState,
    ediStatus: invoiceEdiStatus(ediState, ediErrorMessage),
    ediErrorMessage,
  };
}

function mapInvoiceLineDetail(value: unknown, expectedMoveId: number): InvoiceLineDetail {
  const record = invoiceRecord(value);
  const [moveId] = invoiceMany2one(record.move_id, 'invoice line move') ?? [null, null];
  if (moveId !== expectedMoveId) {
    throw new OdooIntegrationError('Odoo returned an invoice line for a different invoice.', 'rpc');
  }
  const product = invoiceMany2one(record.product_id, 'invoice line product');
  const productName = product?.[1] ?? null;
  const description = invoiceOptionalString(record.name, 'invoice line description');

  return {
    id: invoiceId(record.id),
    moveId,
    productId: product?.[0] ?? null,
    productName,
    description: description ?? productName ?? 'Invoice line',
    quantity: invoiceNumber(record.quantity, 'invoice line quantity'),
    priceUnit: invoiceNumber(record.price_unit, 'invoice line unit price'),
    taxIds: invoiceIds(record.tax_ids, 'invoice line taxes'),
    priceSubtotal: invoiceNumber(record.price_subtotal, 'invoice line subtotal'),
    priceTotal: invoiceNumber(record.price_total, 'invoice line total'),
  };
}

function invoiceRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice record.', 'rpc');
  }
  return value as Record<string, unknown>;
}

function invoiceId(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice ID.', 'rpc');
  }
  return value;
}

function invoicePartner(value: unknown): [number, string] {
  if (
    !Array.isArray(value) ||
    value.length < 2 ||
    typeof value[0] !== 'number' ||
    !Number.isSafeInteger(value[0]) ||
    value[0] <= 0 ||
    typeof value[1] !== 'string' ||
    value[1].trim() === ''
  ) {
    throw new OdooIntegrationError('Odoo returned an invalid invoice customer.', 'rpc');
  }
  return [value[0], value[1]];
}

function invoiceMany2one(value: unknown, subject: string): [number, string] | null {
  if (value === false || value === null || value === undefined) return null;
  if (
    !Array.isArray(value) ||
    value.length < 2 ||
    typeof value[0] !== 'number' ||
    !Number.isSafeInteger(value[0]) ||
    value[0] <= 0 ||
    typeof value[1] !== 'string'
  ) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return [value[0], value[1]];
}

function invoiceMany2oneId(value: unknown, subject: string): number | null {
  return invoiceMany2one(value, subject)?.[0] ?? null;
}

function invoiceIds(value: unknown, subject: string): number[] {
  if (
    !Array.isArray(value) ||
    !value.every((id): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0)
  ) {
    throw new OdooIntegrationError(`Odoo returned invalid ${subject}.`, 'rpc');
  }
  return value;
}

function invoiceDate(value: unknown, subject: string): string | null {
  const date = invoiceOptionalString(value, subject);
  if (date === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return date;
}

function invoiceNumber(value: unknown, subject: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return value;
}

function invoiceOptionalString(value: unknown, subject: string): string | null {
  if (value === false || value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return value;
}

function invoiceState(value: unknown): InvoiceState {
  if (value === 'draft' || value === 'posted' || value === 'cancel') return value;
  throw new OdooIntegrationError('Odoo returned an unsupported invoice state.', 'rpc');
}

function invoiceEdiStatus(ediState: string | null, errorMessage: string | null): InvoiceEdiStatus {
  if (errorMessage) return 'error';
  return ediState === 'sent' ? 'sent' : 'pending';
}
