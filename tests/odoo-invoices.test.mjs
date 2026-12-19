import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { OdooIntegrationError, OdooSessionExpiredError } from '../services/odoo/config.ts';
import { calcInvoiceDetailTotals } from '../features/invoicing/calc.ts';
import { fetchInvoiceDetail, fetchInvoices, postDraftInvoice } from '../services/odoo/invoices.ts';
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

test('invoice detail reads the header and product lines with the verified fields', async () => {
  const header = {
    id: 501,
    name: 'INV/2025/00501',
    move_type: 'out_invoice',
    invoice_user_id: [17, 'Eman Operator'],
    partner_id: [41, 'Bakery Customer'],
    invoice_date: '2025-03-10',
    invoice_date_due: '2025-04-09',
    amount_total: 28.75,
    amount_residual: 12.5,
    state: 'posted',
    payment_state: 'partial',
    edi_state: 'sent',
    edi_error_message: false,
  };
  const lines = [
    {
      id: 701,
      move_id: [501, 'INV/2025/00501'],
      product_id: [93, 'Flour'],
      name: 'Flour',
      quantity: 2,
      price_unit: 10,
      tax_ids: [1],
      price_subtotal: 20,
      price_total: 23,
      display_type: 'product',
    },
    {
      id: 702,
      move_id: [501, 'INV/2025/00501'],
      product_id: false,
      name: 'Delivery',
      quantity: 1,
      price_unit: 5,
      tax_ids: [],
      price_subtotal: 5,
      price_total: 5.75,
      display_type: 'product',
    },
  ];
  const { client, requests } = await authenticatedClient(({ body }) => {
    if (body.params.model === 'account.move') {
      return rpcResponse(body, [Object.fromEntries(body.params.kwargs.fields.map((field) => [field, header[field]]))]);
    }
    const domain = body.params.args[0];
    const moveId = domain.find(([field]) => field === 'move_id')?.[2];
    const displayType = domain.find(([field]) => field === 'display_type')?.[2];
    return rpcResponse(
      body,
      lines
        .filter((line) => line.move_id[0] === moveId && line.display_type === displayType)
        .map((line) => Object.fromEntries(body.params.kwargs.fields.map((field) => [field, line[field]]))),
    );
  });

  const invoice = await fetchInvoiceDetail(501, client);
  const [headerRequest, lineRequest] = requests.slice(-2);
  assert.equal(headerRequest.body.params.model, 'account.move');
  assert.equal(headerRequest.body.params.method, 'read');
  assert.deepEqual(headerRequest.body.params.args, [[501]]);
  assert.deepEqual(headerRequest.body.params.kwargs, {
    fields: [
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
    ],
  });
  assert.equal(lineRequest.body.params.model, 'account.move.line');
  assert.equal(lineRequest.body.params.method, 'search_read');
  assert.deepEqual(lineRequest.body.params.args, [[
    ['move_id', '=', 501],
    ['display_type', '=', 'product'],
  ]]);
  assert.deepEqual(lineRequest.body.params.kwargs, {
    fields: [
      'id',
      'move_id',
      'product_id',
      'name',
      'quantity',
      'price_unit',
      'tax_ids',
      'price_subtotal',
      'price_total',
    ],
  });
  assert.deepEqual(invoice, {
    id: 501,
    name: 'INV/2025/00501',
    partnerId: 41,
    customerName: 'Bakery Customer',
    invoiceDate: '2025-03-10',
    invoiceDateDue: '2025-04-09',
    amountTotal: 28.75,
    amountResidual: 12.5,
    state: 'posted',
    paymentState: 'partial',
    ediState: 'sent',
    ediStatus: 'sent',
    ediErrorMessage: null,
    moveType: 'out_invoice',
    invoiceUserId: 17,
    lines: [
      {
        id: 701,
        moveId: 501,
        productId: 93,
        productName: 'Flour',
        description: 'Flour',
        quantity: 2,
        priceUnit: 10,
        taxIds: [1],
        priceSubtotal: 20,
        priceTotal: 23,
      },
      {
        id: 702,
        moveId: 501,
        productId: null,
        productName: null,
        description: 'Delivery',
        quantity: 1,
        priceUnit: 5,
        taxIds: [],
        priceSubtotal: 5,
        priceTotal: 5.75,
      },
    ],
  });
  assert.deepEqual(calcInvoiceDetailTotals(invoice), {
    subtotal: 25,
    vat: 3.75,
    total: 28.75,
    balanceDue: 12.5,
  });
});

test('invoice detail rejects invalid IDs and invoices assigned to another salesperson', async () => {
  const { client, requests } = await authenticatedClient(({ body }) =>
    rpcResponse(body, [{
      id: 501,
      name: 'INV/2025/00501',
      move_type: 'out_invoice',
      invoice_user_id: [99, 'Other Salesperson'],
      partner_id: [41, 'Bakery Customer'],
      invoice_date: '2025-03-10',
      invoice_date_due: false,
      amount_total: 20,
      amount_residual: 20,
      state: 'posted',
      payment_state: 'not_paid',
      edi_state: 'to_send',
      edi_error_message: false,
    }]),
  );

  await assert.rejects(fetchInvoiceDetail(0, client), (error) =>
    error instanceof OdooIntegrationError && error.kind === 'validation',
  );
  await assert.rejects(fetchInvoiceDetail(501, client), (error) =>
    error instanceof OdooIntegrationError && error.message === 'Invoice not found or you do not have access to it.',
  );
  assert.equal(requests.filter((request) => request.body.params.model === 'account.move.line').length, 0);
});

test('invoice detail line errors surface and expired sessions are cleared', async () => {
  const header = {
    id: 501,
    name: 'INV/2025/00501',
    move_type: 'out_invoice',
    invoice_user_id: [17, 'Eman Operator'],
    partner_id: [41, 'Bakery Customer'],
    invoice_date: '2025-03-10',
    invoice_date_due: false,
    amount_total: 20,
    amount_residual: 20,
    state: 'posted',
    payment_state: 'not_paid',
    edi_state: 'to_send',
    edi_error_message: false,
  };

  const { client: errorClient } = await authenticatedClient(({ body }) => {
    if (body.params.model === 'account.move') return rpcResponse(body, [header]);
    return rpcResponse(body, null, {
      error: {
        code: 200,
        message: 'Access denied',
        data: { name: 'odoo.exceptions.AccessError', message: 'Invoice lines are not readable.' },
      },
    });
  });
  await assert.rejects(fetchInvoiceDetail(501, errorClient), (error) =>
    error instanceof OdooIntegrationError &&
    error.kind === 'rpc' &&
    error.message === 'Invoice lines are not readable.',
  );

  const { client: expiredClient, manager, storage } = await authenticatedClient(({ body }) => {
    if (body.params.model === 'account.move') return rpcResponse(body, [header]);
    return rpcResponse(body, null, {
      error: {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      },
    });
  });
  await assert.rejects(fetchInvoiceDetail(501, expiredClient), (error) =>
    error instanceof OdooSessionExpiredError,
  );
  assert.equal(manager.getSession(), null);
  assert.equal(storage.clearCount, 1);
});

test('draft invoice posting uses action_post and returns the updated posted detail', async () => {
  const header = {
    id: 501,
    name: 'Draft/2025/00501',
    move_type: 'out_invoice',
    invoice_user_id: [17, 'Eman Operator'],
    partner_id: [41, 'Bakery Customer'],
    invoice_date: '2025-03-10',
    invoice_date_due: false,
    amount_total: 20,
    amount_residual: 20,
    state: 'draft',
    payment_state: false,
    edi_state: false,
    edi_error_message: false,
  };
  const { client, requests } = await authenticatedClient(({ body }) => {
    if (body.params.method === 'read' && body.params.model === 'account.move') {
      if (body.params.kwargs.fields.length === 3) {
        return rpcResponse(body, [{
          id: header.id,
          state: header.state,
          invoice_user_id: header.invoice_user_id,
        }]);
      }
      return rpcResponse(body, [header]);
    }
    if (body.params.method === 'action_post') {
      header.state = 'posted';
      header.name = 'INV/2025/00501';
      return rpcResponse(body, true);
    }
    if (body.params.model === 'account.move.line') return rpcResponse(body, []);
    throw new Error(`Unexpected RPC method: ${body.params.method}`);
  });

  const invoice = await postDraftInvoice(501, client);
  assert.equal(invoice.state, 'posted');
  assert.equal(invoice.name, 'INV/2025/00501');
  const moveRequests = requests.filter((request) => request.body.params.model === 'account.move');
  assert.deepEqual(moveRequests[0].body.params.kwargs, {
    fields: ['id', 'state', 'invoice_user_id'],
  });
  assert.equal(moveRequests[1].body.params.method, 'action_post');
  assert.deepEqual(moveRequests[1].body.params.args, [[501]]);
  assert.deepEqual(requests.slice(1).map((request) => request.body.params.method), [
    'read',
    'action_post',
    'read',
    'search_read',
  ]);
});

test('draft invoice posting rejects non-draft or differently owned invoices before action_post', async () => {
  for (const invoice of [
    { state: 'posted', invoice_user_id: [17, 'Eman Operator'] },
    { state: 'draft', invoice_user_id: [99, 'Other Salesperson'] },
  ]) {
    const { client, requests } = await authenticatedClient(({ body }) =>
      rpcResponse(body, [{
        id: 501,
        state: invoice.state,
        invoice_user_id: invoice.invoice_user_id,
      }]),
    );

    await assert.rejects(postDraftInvoice(501, client), (error) =>
      error instanceof OdooIntegrationError &&
      error.kind === 'validation' &&
      error.message === (invoice.state !== 'draft'
        ? 'Only draft invoices can be posted.'
        : 'You can only post invoices assigned to your Odoo account.'),
    );
    assert.equal(
      requests.some((request) => request.body.params.method === 'action_post'),
      false,
    );
  }
});

test('draft invoice posting surfaces the Odoo validation message', async () => {
  const { client, requests } = await authenticatedClient(({ body }) => {
    if (body.params.method === 'read') {
      return rpcResponse(body, [{
        id: 501,
        state: 'draft',
        invoice_user_id: [17, 'Eman Operator'],
      }]);
    }
    return rpcResponse(body, null, {
      error: {
        code: 200,
        message: 'Validation Error',
        data: {
          name: 'odoo.exceptions.ValidationError',
          message: 'Customer address is missing a building number and ZIP code.',
        },
      },
    });
  });

  await assert.rejects(postDraftInvoice(501, client), (error) =>
    error instanceof OdooIntegrationError &&
    error.kind === 'rpc' &&
    error.message === 'Customer address is missing a building number and ZIP code.',
  );
  assert.equal(requests.filter((request) => request.body.params.method === 'action_post').length, 1);
});
