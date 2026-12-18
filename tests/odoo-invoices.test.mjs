import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { OdooIntegrationError, OdooSessionExpiredError } from '../services/odoo/config.ts';
import { fetchInvoices } from '../services/odoo/invoices.ts';
import { OdooJsonRpcClient } from '../services/odoo/json-rpc.ts';
import { OdooSessionManager } from '../services/odoo/session-manager.ts';

const config = { baseUrl: 'https://odoo.example.test', database: 'eman_test' };
const login = 'invoice-user@example.test';
const password = randomBytes(24).toString('base64url');

function createStorage() {
  let session = null;
  let clearCount = 0;
  return {
    get clearCount() {
      return clearCount;
    },
    async load() {
      return session;
    },
    async save(_config, value) {
      session = value;
    },
    async clear() {
      session = null;
      clearCount += 1;
    },
  };
}

function rpcResponse(request, result, options = {}) {
  return new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      id: request.id,
      ...(options.error ? { error: options.error } : { result }),
    }),
    { status: options.status ?? 200, headers: { 'Content-Type': 'application/json' } },
  );
}

async function authenticatedClient(handler) {
  const storage = createStorage();
  const requests = [];
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push({ url: String(url), body, headers: init.headers });
    if (String(url).endsWith('/web/session/authenticate')) {
      return rpcResponse(body, { uid: 17, username: login, name: 'Eman Operator', company_id: [4, 'Eman'] });
    }
    return handler({ url: String(url), body, requests, storage });
  });
  await manager.authenticate(config, login, password);
  return { client: new OdooJsonRpcClient(config, manager), manager, requests, storage };
}

test('invoice search_read is scoped to the logged-in salesperson and maps invoice and EDI states', async () => {
  const records = [
    {
      id: 501,
      name: 'INV/2025/00501',
      partner_id: [41, 'Cleared Customer'],
      invoice_date: '2025-03-10',
      invoice_date_due: '2025-04-09',
      amount_total: 250.5,
      amount_residual: 125.25,
      state: 'posted',
      payment_state: 'partial',
      edi_state: 'sent',
      edi_error_message: false,
      move_type: 'out_invoice',
      invoice_user_id: 17,
    },
    {
      id: 502,
      name: 'INV/2025/00502',
      partner_id: [42, 'Pending Customer'],
      invoice_date: '2025-03-09',
      invoice_date_due: '2025-04-08',
      amount_total: 80,
      amount_residual: 80,
      state: 'posted',
      payment_state: 'not_paid',
      edi_state: 'to_send',
      edi_error_message: false,
      move_type: 'out_invoice',
      invoice_user_id: 17,
    },
    {
      id: 503,
      name: 'INV/2025/00503',
      partner_id: [43, 'Error Customer'],
      invoice_date: '2025-03-08',
      invoice_date_due: false,
      amount_total: 120,
      amount_residual: 120,
      state: 'posted',
      payment_state: 'not_paid',
      edi_state: 'to_send',
      edi_error_message: 'ZATCA rejected the document.',
      move_type: 'out_invoice',
      invoice_user_id: 17,
    },
  ];
  const { client, manager, requests } = await authenticatedClient(({ body }) => {
    const domain = body.params.args[0];
    const moveType = domain.find(([field]) => field === 'move_type')?.[2];
    const userId = domain.find(([field]) => field === 'invoice_user_id')?.[2];
    const filteredRecords = records
      .filter((record) => record.move_type === moveType && record.invoice_user_id === userId)
      .map((record) =>
        Object.fromEntries(body.params.kwargs.fields.map((field) => [field, record[field]])),
      );
    return rpcResponse(body, filteredRecords);
  });

  const invoices = await fetchInvoices(client);
  const request = requests.at(-1);
  assert.equal(request.body.params.model, 'account.move');
  assert.equal(request.body.params.method, 'search_read');
  assert.deepEqual(request.body.params.args, [[
    ['move_type', '=', 'out_invoice'],
    ['invoice_user_id', '=', manager.getSession().uid],
  ]]);
  assert.deepEqual(request.body.params.kwargs, {
    fields: [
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
    ],
    order: 'invoice_date desc, id desc',
    limit: 50,
  });
  assert.deepEqual(invoices, [
    {
      id: 501,
      name: 'INV/2025/00501',
      partnerId: 41,
      customerName: 'Cleared Customer',
      invoiceDate: '2025-03-10',
      invoiceDateDue: '2025-04-09',
      amountTotal: 250.5,
      amountResidual: 125.25,
      state: 'posted',
      paymentState: 'partial',
      ediState: 'sent',
      ediStatus: 'sent',
      ediErrorMessage: null,
    },
    {
      id: 502,
      name: 'INV/2025/00502',
      partnerId: 42,
      customerName: 'Pending Customer',
      invoiceDate: '2025-03-09',
      invoiceDateDue: '2025-04-08',
      amountTotal: 80,
      amountResidual: 80,
      state: 'posted',
      paymentState: 'not_paid',
      ediState: 'to_send',
      ediStatus: 'pending',
      ediErrorMessage: null,
    },
    {
      id: 503,
      name: 'INV/2025/00503',
      partnerId: 43,
      customerName: 'Error Customer',
      invoiceDate: '2025-03-08',
      invoiceDateDue: null,
      amountTotal: 120,
      amountResidual: 120,
      state: 'posted',
      paymentState: 'not_paid',
      ediState: 'to_send',
      ediStatus: 'error',
      ediErrorMessage: 'ZATCA rejected the document.',
    },
  ]);
});

test('invoice sync returns an empty list when Odoo has no matching invoices', async () => {
  const { client } = await authenticatedClient(({ body }) => rpcResponse(body, []));
  assert.deepEqual(await fetchInvoices(client), []);
});

test('invoice RPC errors are surfaced to the caller', async () => {
  const { client } = await authenticatedClient(({ body }) =>
    rpcResponse(body, null, {
      error: {
        code: 200,
        message: 'Access denied',
        data: { name: 'odoo.exceptions.AccessError', message: 'Invoice read is not allowed.' },
      },
    }),
  );

  await assert.rejects(fetchInvoices(client), (error) =>
    error instanceof OdooIntegrationError &&
    error.kind === 'rpc' &&
    error.message === 'Invoice read is not allowed.',
  );
});

test('expired invoice sessions are rejected and cleared', async () => {
  const { client, manager, storage } = await authenticatedClient(({ body }) =>
    rpcResponse(body, null, {
      error: {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      },
    }),
  );

  await assert.rejects(fetchInvoices(client), (error) => error instanceof OdooSessionExpiredError);
  assert.equal(manager.getSession(), null);
  assert.equal(storage.clearCount, 1);
});
