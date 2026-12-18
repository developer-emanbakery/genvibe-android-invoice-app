import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { OdooIntegrationError, OdooSessionExpiredError } from '../services/odoo/config.ts';
import { fetchCustomers, fetchProducts } from '../services/odoo/catalog.ts';
import { OdooJsonRpcClient } from '../services/odoo/json-rpc.ts';
import { OdooSessionManager } from '../services/odoo/session-manager.ts';

const config = { baseUrl: 'https://odoo.example.test', database: 'eman_test' };
const login = 'catalog-user@example.test';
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
  const headers = { 'Content-Type': 'application/json' };
  if (options.cookie) headers['Set-Cookie'] = options.cookie;
  return new Response(
    JSON.stringify({
      jsonrpc: '2.0',
      id: request.id,
      ...(options.error ? { error: options.error } : { result }),
    }),
    { status: options.status ?? 200, headers },
  );
}

async function authenticatedClient(handler) {
  const storage = createStorage();
  const requests = [];
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push({ url: String(url), body, headers: init.headers });
    if (String(url).endsWith('/web/session/authenticate')) {
      return rpcResponse(
        body,
        { uid: 2, username: login, name: 'Administrator', company_id: [4, 'Eman'] },
        { cookie: 'session_id=catalog-session; HttpOnly; Path=/' },
      );
    }
    return handler({ url: String(url), body, requests, storage });
  });
  await manager.authenticate(config, login, password);
  return { client: new OdooJsonRpcClient(config, manager), manager, requests, storage };
}

test('customer search_read filters by the active session salesperson and returns assigned prospects', async () => {
  const record = {
    id: 41,
    user_id: [2, 'Administrator'],
    active: true,
    customer_rank: 0,
    name: 'Live Bakery Customer',
    phone: '+966 11 123 4567',
    mobile: false,
    email: 'accounts@example.test',
    vat: '300123456700003',
    street: 'Main Road',
    city: 'Riyadh',
    credit: 125.75,
    total_invoiced: 2400,
  };
  const otherSalesperson = { ...record, id: 42, user_id: [99, 'Other Salesperson'], customer_rank: 1 };
  const inactive = { ...record, id: 43, active: false };
  const { client, manager, requests } = await authenticatedClient(({ body }) => {
    const domain = body.params.args[0];
    const userId = domain.find(([field]) => field === 'user_id')?.[2];
    const active = domain.find(([field]) => field === 'active')?.[2];
    const filteredRecords = [record, otherSalesperson, inactive]
      .filter((candidate) => candidate.user_id[0] === userId && candidate.active === active)
      .map((candidate) =>
        Object.fromEntries(body.params.kwargs.fields.map((field) => [field, candidate[field]])),
      );
    return rpcResponse(body, filteredRecords);
  });

  const customers = await fetchCustomers(client);
  const request = requests.at(-1);
  const sessionUid = manager.getSession().uid;
  assert.equal(request.body.params.model, 'res.partner');
  assert.equal(request.body.params.method, 'search_read');
  assert.deepEqual(request.body.params.args, [[
    ['user_id', '=', sessionUid],
    ['active', '=', true],
  ]]);
  assert.deepEqual(request.body.params.kwargs, {
    fields: ['id', 'user_id', 'name', 'phone', 'mobile', 'email', 'vat', 'street', 'city', 'credit', 'total_invoiced'],
  });
  assert.equal(record.customer_rank, 0, 'the assigned customer has no invoices yet');
  assert.equal(customers.length, 1);
  assert.equal(customers[0].odooId, record.id);
  assert.equal(customers.some((customer) => customer.odooId === otherSalesperson.id), false);
  assert.deepEqual(customers, [{
    id: '41',
    odooId: 41,
    name: 'Live Bakery Customer',
    phone: '+966 11 123 4567',
    mobile: null,
    email: 'accounts@example.test',
    vat: '300123456700003',
    street: 'Main Road',
    city: 'Riyadh',
    credit: 125.75,
    totalInvoiced: 2400,
    balance: 125.75,
  }]);
});

test('product search_read sends the requested domain and fields and maps sale data', async () => {
  const { client, requests } = await authenticatedClient(({ body }) =>
    rpcResponse(body, [{
      id: 93,
      name: 'Flour by weight',
      default_code: 'FLOUR-01',
      list_price: 8.25,
      uom_id: [6, 'kg'],
      taxes_id: [1, 3],
      barcode: '6281000000093',
    }]),
  );

  const products = await fetchProducts(client);
  const request = requests.at(-1);
  assert.equal(request.body.params.model, 'product.product');
  assert.equal(request.body.params.method, 'search_read');
  assert.deepEqual(request.body.params.args, [[
    ['sale_ok', '=', true],
    ['active', '=', true],
  ]]);
  assert.deepEqual(request.body.params.kwargs, {
    fields: ['id', 'name', 'default_code', 'list_price', 'uom_id', 'taxes_id', 'barcode'],
  });
  assert.deepEqual(products, [{
    id: '93',
    odooId: 93,
    name: 'Flour by weight',
    defaultCode: 'FLOUR-01',
    maxPrice: 8.25,
    uomId: 6,
    uomName: 'kg',
    taxesIds: [1, 3],
    barcode: '6281000000093',
    allowDecimalQty: true,
  }]);
});

test('empty customer and product catalogs return empty arrays', async () => {
  const { client } = await authenticatedClient(({ body }) => rpcResponse(body, []));

  assert.deepEqual(await fetchCustomers(client), []);
  assert.deepEqual(await fetchProducts(client), []);
});

test('Odoo catalog RPC errors are surfaced to the caller', async () => {
  const { client } = await authenticatedClient(({ body }) =>
    rpcResponse(body, null, {
      error: {
        code: 200,
        message: 'Access denied',
        data: { name: 'odoo.exceptions.AccessError', message: 'Catalog read is not allowed.' },
      },
    }),
  );

  await assert.rejects(fetchCustomers(client), (error) =>
    error instanceof OdooIntegrationError &&
    error.kind === 'rpc' &&
    error.message === 'Catalog read is not allowed.',
  );
});

test('expired catalog sessions are rejected and cleared', async () => {
  const { client, manager, storage } = await authenticatedClient(({ body }) =>
    rpcResponse(body, null, {
      error: {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      },
    }),
  );

  await assert.rejects(fetchProducts(client), (error) => error instanceof OdooSessionExpiredError);
  assert.equal(manager.getSession(), null);
  assert.equal(storage.clearCount, 1);
});
