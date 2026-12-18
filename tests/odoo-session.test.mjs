import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { getOdooConfig, OdooIntegrationError, OdooSessionExpiredError } from '../services/odoo/config.ts';
import { buildCustomerInvoicePayload, createAndPostCustomerInvoice } from '../services/odoo/invoices.ts';
import { OdooLogoutError, OdooSessionManager } from '../services/odoo/session-manager.ts';

const config = { baseUrl: 'https://odoo.example.test', database: 'eman_test' };
const credentials = { login: 'user@example.test', password: randomBytes(24).toString('base64url') };

function createStorage(initial = null) {
  let value = initial;
  const saved = [];
  let clearCount = 0;
  return {
    saved,
    get clearCount() {
      return clearCount;
    },
    async load() {
      return value;
    },
    async save(_config, session) {
      value = session;
      saved.push(session);
    },
    async clear() {
      value = null;
      clearCount += 1;
    },
  };
}

function rpcResponse(request, result, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (options.cookie) headers['Set-Cookie'] = options.cookie;
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }), {
    status: options.status ?? 200,
    headers,
  });
}

test('missing Odoo environment configuration fails clearly', () => {
  assert.throws(
    () => getOdooConfig({}),
    (error) =>
      error instanceof OdooIntegrationError &&
      error.kind === 'configuration' &&
      error.message.includes('EXPO_PUBLIC_ODOO_URL'),
  );
});

test('login stores only session metadata and never the password', async () => {
  const storage = createStorage();
  const requests = [];
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push({ url: String(url), body });
    return rpcResponse(body, {
      uid: 17,
      username: 'user@example.test',
      name: 'Eman User',
      company_id: [4, 'Eman Bakery'],
    }, { cookie: 'session_id=private-session-token; HttpOnly; Path=/' });
  });

  const session = await manager.authenticate(config, credentials.login, credentials.password);
  assert.equal(session.uid, 17);
  assert.equal(session.companyId, 4);
  assert.equal(session.sessionId, 'private-session-token');
  assert.deepEqual(Object.keys(storage.saved[0]).sort(), ['companyId', 'name', 'sessionId', 'uid', 'username']);
  assert.equal(JSON.stringify(storage.saved[0]).includes(credentials.password), false);
  assert.deepEqual(requests[0].body.params, {
    db: config.database,
    login: credentials.login,
    password: credentials.password,
  });
  assert.match(requests[0].url, /\/web\/session\/authenticate$/);
  assert.equal(manager.getSession().username, credentials.login);
});

test('invalid Odoo credentials do not create a session', async () => {
  const storage = createStorage();
  const manager = new OdooSessionManager(storage, 'native', async (_url, init) => {
    const body = JSON.parse(init.body);
    return rpcResponse(body, { uid: false });
  });

  await assert.rejects(manager.authenticate(config, credentials.login, randomBytes(24).toString('base64url')), {
    kind: 'authentication',
  });
  assert.equal(storage.saved.length, 0);
  assert.equal(manager.getSession(), null);
});

test('restore validates the saved session and sends its cookie on native', async () => {
  const storage = createStorage({
    uid: 17,
    username: credentials.login,
    name: 'Old name',
    companyId: 4,
    sessionId: 'restorable-session',
  });
  let request;
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    request = { url: String(url), headers: init.headers, body: JSON.parse(init.body) };
    return rpcResponse(request.body, {
      uid: 17,
      username: credentials.login,
      name: 'Eman User',
      company_id: 4,
    });
  });

  const session = await manager.restore(config);
  assert.equal(session.name, 'Eman User');
  assert.equal(session.sessionId, 'restorable-session');
  assert.equal(request.url, `${config.baseUrl}/web/session/get_session_info`);
  assert.equal(request.headers.Cookie, 'session_id=restorable-session');
});

test('expired session clears secure storage and active auth state', async () => {
  const storage = createStorage();
  let requestNumber = 0;
  const manager = new OdooSessionManager(storage, 'native', async (_url, init) => {
    const body = JSON.parse(init.body);
    requestNumber += 1;
    if (requestNumber === 1) {
      return rpcResponse(body, { uid: 17, username: credentials.login, name: 'Eman User' });
    }
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: body.id,
        error: {
          code: 100,
          message: 'Session expired',
          data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  });
  await manager.authenticate(config, credentials.login, credentials.password);

  await assert.rejects(
    manager.execute(config, 'account.move', 'create', [{}]),
    (error) => error instanceof OdooSessionExpiredError,
  );
  assert.equal(storage.clearCount, 1);
  assert.equal(manager.getSession(), null);
});

test('logout clears local session metadata even when server revocation fails', async () => {
  const storage = createStorage();
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    const body = JSON.parse(init.body);
    if (String(url).endsWith('/web/session/destroy')) throw new Error('offline');
    return rpcResponse(body, { uid: 17, username: credentials.login, name: 'Eman User' });
  });
  await manager.authenticate(config, credentials.login, credentials.password);

  await assert.rejects(
    manager.destroy(config),
    (error) => error instanceof OdooLogoutError && error.serverRevocationFailed && !error.localSessionClearFailed,
  );
  assert.equal(storage.clearCount, 1);
  assert.equal(manager.getSession(), null);
});

test('invoice create and post use the validated web session payload', async () => {
  const storage = createStorage();
  const calls = [];
  let readCount = 0;
  const manager = new OdooSessionManager(storage, 'native', async (url, init) => {
    const body = JSON.parse(init.body);
    const path = new URL(String(url)).pathname;
    calls.push({ path, body, headers: init.headers });
    if (path.endsWith('/web/session/authenticate')) {
      return rpcResponse(body, { uid: 17, username: credentials.login, name: 'Eman User' }, {
        cookie: 'session_id=invoice-session; HttpOnly; Path=/',
      });
    }
    if (path.endsWith('/account.move/create')) return rpcResponse(body, 555);
    if (path.endsWith('/account.move/read')) {
      readCount += 1;
      return rpcResponse(body, [{ state: readCount === 1 ? 'draft' : 'posted', name: 'INV/00555' }]);
    }
    if (path.endsWith('/account.move/action_post')) return rpcResponse(body, true);
    throw new Error(`Unexpected request: ${path}`);
  });
  await manager.authenticate(config, credentials.login, credentials.password);

  const invoice = await createAndPostCustomerInvoice(
    config,
    manager,
    21,
    [{ productOdooId: 31, quantity: 2, priceUnit: 4.5 }],
    () => undefined,
  );
  const createCall = calls.find((call) => call.path.endsWith('/account.move/create'));
  assert.deepEqual(createCall.body.params.args, [{
    move_type: 'out_invoice',
    partner_id: 21,
    invoice_date: createCall.body.params.args[0].invoice_date,
    invoice_line_ids: [[0, 0, { product_id: 31, quantity: 2, price_unit: 4.5 }]],
  }]);
  assert.equal(createCall.body.params.model, 'account.move');
  const createPayload = createCall.body.params.args[0];
  assert.deepEqual(Object.keys(createPayload).sort(), [
    'invoice_date',
    'invoice_line_ids',
    'move_type',
    'partner_id',
  ]);
  assert.match(createPayload.invoice_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(Object.keys(createPayload.invoice_line_ids[0][2]).sort(), [
    'price_unit',
    'product_id',
    'quantity',
  ]);
  assert.equal(invoice.moveId, 555);
  assert.equal(invoice.name, 'INV/00555');
  assert.equal(calls.filter((call) => call.path.endsWith('/account.move/create')).length, 1);
  assert.ok(calls.filter((call) => !call.path.endsWith('/web/session/authenticate'))
    .every((call) => call.headers.Cookie === 'session_id=invoice-session'));
});

test('invoice payload validation rejects empty and non-positive or non-finite amounts', () => {
  assert.throws(() => buildCustomerInvoicePayload(21, []), { kind: 'validation' });
  for (const quantity of [0, -1, Number.NaN]) {
    assert.throws(
      () => buildCustomerInvoicePayload(21, [{ productOdooId: 31, quantity, priceUnit: 1 }]),
      { kind: 'validation' },
    );
  }
  for (const priceUnit of [0, -1, Number.NaN]) {
    assert.throws(
      () => buildCustomerInvoicePayload(21, [{ productOdooId: 31, quantity: 1, priceUnit }]),
      { kind: 'validation' },
    );
  }
});

test('network timeout is reported as an uncertain request', async () => {
  const manager = new OdooSessionManager(
    createStorage(),
    'native',
    async (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      }),
    5,
  );

  await assert.rejects(manager.authenticate(config, credentials.login, credentials.password), {
    kind: 'timeout',
    uncertain: true,
  });

  test('network failures are explicit and marked uncertain', async () => {
    const manager = new OdooSessionManager(createStorage(), 'native', async () => {
      throw new Error('offline');
    });
    await assert.rejects(manager.authenticate(config, credentials.login, credentials.password), {
      kind: 'network',
      uncertain: true,
    });
  });
});
