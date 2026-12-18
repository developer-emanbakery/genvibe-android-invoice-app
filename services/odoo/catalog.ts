import type { Customer, Product } from '../../features/invoicing/types';
import { OdooIntegrationError } from './config.ts';
import { OdooJsonRpcClient } from './json-rpc.ts';

const CUSTOMER_FIELDS = [
  'id',
  'user_id',
  'name',
  'phone',
  'mobile',
  'email',
  'vat',
  'street',
  'city',
  'credit',
  'total_invoiced',
];
const PRODUCT_DOMAIN = [
  ['sale_ok', '=', true],
  ['active', '=', true],
];
const PRODUCT_FIELDS = [
  'id',
  'name',
  'default_code',
  'list_price',
  'uom_id',
  'taxes_id',
  'barcode',
];

export async function fetchCustomers(client: OdooJsonRpcClient): Promise<Customer[]> {
  const domain = [
    ['user_id', '=', client.getSessionUid()],
    ['active', '=', true],
  ];
  const records = await client.execute<unknown[]>('res.partner', 'search_read', [domain], {
    fields: CUSTOMER_FIELDS,
  });
  if (!Array.isArray(records)) {
    throw new OdooIntegrationError('Odoo returned an invalid customer catalog.', 'rpc');
  }
  return records.map(mapCustomer);
}

export async function fetchProducts(client: OdooJsonRpcClient): Promise<Product[]> {
  const records = await client.execute<unknown[]>('product.product', 'search_read', [PRODUCT_DOMAIN], {
    fields: PRODUCT_FIELDS,
  });
  if (!Array.isArray(records)) {
    throw new OdooIntegrationError('Odoo returned an invalid product catalog.', 'rpc');
  }
  return records.map(mapProduct);
}

function mapCustomer(value: unknown): Customer {
  const record = asRecord(value, 'customer');
  const odooId = requiredId(record.id, 'customer');
  const credit = requiredNumber(record.credit, 'customer credit');

  return {
    id: String(odooId),
    odooId,
    name: requiredString(record.name, 'customer name'),
    phone: optionalString(record.phone, 'customer phone'),
    mobile: optionalString(record.mobile, 'customer mobile'),
    email: optionalString(record.email, 'customer email'),
    vat: optionalString(record.vat, 'customer VAT') ?? '',
    street: optionalString(record.street, 'customer street'),
    city: optionalString(record.city, 'customer city'),
    credit,
    totalInvoiced: requiredNumber(record.total_invoiced, 'customer total invoiced'),
    balance: credit,
  };
}

function mapProduct(value: unknown): Product {
  const record = asRecord(value, 'product');
  const odooId = requiredId(record.id, 'product');
  const [uomId, uomName] = readMany2one(record.uom_id, 'product unit of measure');

  return {
    id: String(odooId),
    odooId,
    name: requiredString(record.name, 'product name'),
    defaultCode: optionalString(record.default_code, 'product internal reference'),
    maxPrice: requiredNumber(record.list_price, 'product list price'),
    uomId,
    uomName,
    taxesIds: readIds(record.taxes_id, 'product taxes'),
    barcode: optionalString(record.barcode, 'product barcode'),
    allowDecimalQty: allowsFractionalQuantity(uomName),
  };
}

function asRecord(value: unknown, subject: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject} record.`, 'rpc');
  }
  return value as Record<string, unknown>;
}

function requiredId(value: unknown, subject: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject} ID.`, 'rpc');
  }
  return value;
}

function requiredNumber(value: unknown, subject: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return value;
}

function requiredString(value: unknown, subject: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return value;
}

function optionalString(value: unknown, subject: string): string | null {
  if (value === false || value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') {
    throw new OdooIntegrationError(`Odoo returned an invalid ${subject}.`, 'rpc');
  }
  return value;
}

function readMany2one(value: unknown, subject: string): [number | null, string | null] {
  if (value === false || value === null || value === undefined) return [null, null];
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

function readIds(value: unknown, subject: string): number[] {
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0)) {
    throw new OdooIntegrationError(`Odoo returned invalid ${subject}.`, 'rpc');
  }
  return value;
}

function allowsFractionalQuantity(unitName: string | null): boolean {
  return unitName ? /\b(?:kg|g|gram|grams|lb|lbs|oz|l|ml|liter|litre|m|meter|metre)\b/i.test(unitName) : false;
}
