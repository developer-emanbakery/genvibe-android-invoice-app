import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const APP_PORT = 8081;
const ODOO_PORT = 8765;
const APP_URL = `http://127.0.0.1:${APP_PORT}`;
const ODOO_URL = `http://127.0.0.1:${ODOO_PORT}`;
const VALID_LOGIN = 'operator@eman.test';
const VALID_PASSWORD = randomBytes(24).toString('base64url');
const MOCK_UID = 17;
const TODAY_LOCAL = (() => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
})();

const counters = {
  authenticated: 0,
  info: 0,
  validInfo: 0,
  invalidInfo: 0,
  destroyed: 0,
  customerReads: 0,
  productReads: 0,
  invoiceReads: 0,
  invoiceDetailReads: 0,
  invoiceLineReads: 0,
  invoicePosts: 0,
  expiredCatalogReads: 0,
  failedProductReads: 0,
  failedInvoiceLineReads: 0,
  expiredInvoiceLineReads: 0,
};
const mockRequests = [];
const customerDomains = [];
const customerFieldRequests = [];
let expireNextCustomerRead = true;
let failNextProductRead = false;
let failNextInvoiceLineRead = false;
let expireNextInvoiceLineRead = false;
let failNextInvoicePost = false;
const mockPartners = [
  {
    id: 41,
    user_id: [MOCK_UID, 'Eman Operator'],
    active: true,
    customer_rank: 0,
    name: 'Playwright Customer',
    phone: '+966 11 123 4567',
    mobile: false,
    email: 'accounts@example.test',
    vat: '300123456700003',
    street: 'Main Road',
    city: 'Riyadh',
    credit: 125.75,
    total_invoiced: 0,
  },
  {
    id: 42,
    user_id: [99, 'Other Salesperson'],
    active: true,
    customer_rank: 1,
    name: 'Other Salesperson Customer',
    phone: false,
    mobile: false,
    email: false,
    vat: false,
    street: false,
    city: false,
    credit: 0,
    total_invoiced: 100,
  },
  {
    id: 43,
    user_id: [MOCK_UID, 'Eman Operator'],
    active: false,
    customer_rank: 1,
    name: 'Inactive Customer',
    phone: false,
    mobile: false,
    email: false,
    vat: false,
    street: false,
    city: false,
    credit: 0,
    total_invoiced: 100,
  },
  {
    id: 44,
    user_id: [MOCK_UID, 'Eman Operator'],
    active: true,
    customer_rank: 0,
    name: 'Invoice-free Customer',
    phone: false,
    mobile: false,
    email: false,
    vat: false,
    street: false,
    city: false,
    credit: 0,
    total_invoiced: 0,
  },
];
const mockInvoices = [
  {
    id: 501,
    name: 'INV/2025/00501',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: TODAY_LOCAL,
    invoice_date_due: '2025-04-09',
    amount_total: 250.5,
    amount_residual: 125.25,
    state: 'posted',
    payment_state: 'partial',
    edi_state: 'sent',
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 502,
    name: 'INV/2025/00502',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: '2025-03-09',
    invoice_date_due: '2025-04-08',
    amount_total: 80,
    amount_residual: 80,
    state: 'posted',
    payment_state: 'not_paid',
    edi_state: 'to_send',
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 503,
    name: 'INV/2025/00503',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: '2025-03-08',
    invoice_date_due: false,
    amount_total: 120,
    amount_residual: 120,
    state: 'posted',
    payment_state: 'not_paid',
    edi_state: 'to_send',
    edi_error_message: 'ZATCA rejected the document.',
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 504,
    name: 'DRAFT/2025/00504',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: TODAY_LOCAL,
    invoice_date_due: false,
    amount_total: 20,
    amount_residual: 20,
    state: 'draft',
    payment_state: false,
    edi_state: false,
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 507,
    name: 'DRAFT/2025/00507',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: TODAY_LOCAL,
    invoice_date_due: false,
    amount_total: 30,
    amount_residual: 30,
    state: 'draft',
    payment_state: false,
    edi_state: false,
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 505,
    name: 'INV/2025/00505',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: '2025-03-06',
    invoice_date_due: false,
    amount_total: 15,
    amount_residual: 15,
    state: 'cancel',
    payment_state: false,
    edi_state: false,
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: MOCK_UID,
  },
  {
    id: 506,
    name: 'INV/2025/00506',
    partner_id: [41, 'Playwright Customer'],
    invoice_date: '2025-03-05',
    invoice_date_due: false,
    amount_total: 20,
    amount_residual: 20,
    state: 'draft',
    payment_state: false,
    edi_state: false,
    edi_error_message: false,
    move_type: 'out_invoice',
    invoice_user_id: 99,
  },
];
const mockInvoiceLines = [
  {
    id: 9001,
    move_id: [501, 'INV/2025/00501'],
    product_id: [93, 'Playwright Flour'],
    name: 'Playwright Flour',
    quantity: 2,
    price_unit: 50,
    tax_ids: [1],
    price_subtotal: 100,
    price_total: 115,
    display_type: 'product',
  },
  {
    id: 9002,
    move_id: [501, 'INV/2025/00501'],
    product_id: [94, 'Packaging'],
    name: 'Packaging',
    quantity: 1,
    price_unit: 117.83,
    tax_ids: [1],
    price_subtotal: 117.83,
    price_total: 135.5,
    display_type: 'product',
  },
  {
    id: 9003,
    move_id: [501, 'INV/2025/00501'],
    product_id: false,
    name: 'VAT',
    quantity: 0,
    price_unit: 0,
    tax_ids: [],
    price_subtotal: 0,
    price_total: 0,
    display_type: 'tax',
  },
  {
    id: 9004,
    move_id: [502, 'INV/2025/00502'],
    product_id: [93, 'Playwright Flour'],
    name: 'Other invoice line',
    quantity: 1,
    price_unit: 10,
    tax_ids: [],
    price_subtotal: 10,
    price_total: 10,
    display_type: 'product',
  },
];
const odooServer = createServer(async (request, response) => {
  mockRequests.push(`${request.method} ${request.url} (${request.headers.origin ?? 'no origin'})`);
  const origin = request.headers.origin ?? '';
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Access-Control-Allow-Credentials', 'true');
  response.setHeader('Access-Control-Allow-Headers', 'content-type');
  response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  response.setHeader('Vary', 'Origin');
  if (request.method === 'OPTIONS') {
    response.writeHead(204).end();
    return;
  }
  if (request.method !== 'POST') {
    response.writeHead(404).end();
    return;
  }

  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const rawBody = Buffer.concat(chunks).toString('utf8');
  if (!rawBody) {
    console.error(`Empty mock Odoo request: ${request.method} ${request.url}`);
    response.writeHead(400).end();
    return;
  }
  const body = JSON.parse(rawBody);
  const sessionValid = request.headers.cookie?.includes('session_id=browser-session') ?? false;
  let result;
  let rpcError;
  if (request.url === '/web/session/authenticate') {
    counters.authenticated += 1;
    const { login, password } = body.params;
    if (login === VALID_LOGIN && password === VALID_PASSWORD) {
      response.setHeader('Set-Cookie', 'session_id=browser-session; HttpOnly; SameSite=Lax; Path=/');
      result = { uid: MOCK_UID, username: login, name: 'Eman Operator', company_id: [4, 'Eman Bakery'] };
    } else {
      result = { uid: false };
    }
  } else if (request.url === '/web/session/get_session_info') {
    counters.info += 1;
    if (sessionValid) counters.validInfo += 1;
    else counters.invalidInfo += 1;
    result = sessionValid
      ? { uid: MOCK_UID, username: VALID_LOGIN, name: 'Eman Operator', company_id: [4, 'Eman Bakery'] }
      : { uid: false };
  } else if (request.url === '/web/session/destroy') {
    counters.destroyed += 1;
    response.setHeader('Set-Cookie', 'session_id=; Max-Age=0; HttpOnly; SameSite=Lax; Path=/');
    result = true;
  } else if (request.url === '/web/dataset/call_kw/res.partner/search_read') {
    counters.customerReads += 1;
    customerDomains.push(body.params.args[0]);
    customerFieldRequests.push(body.params.kwargs.fields);
    if (!sessionValid || expireNextCustomerRead) {
      expireNextCustomerRead = false;
      counters.expiredCatalogReads += 1;
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else {
      const domain = body.params.args[0];
      const userId = domain.find(([field]) => field === 'user_id')?.[2];
      const active = domain.find(([field]) => field === 'active')?.[2];
      result = mockPartners
        .filter((partner) => partner.user_id[0] === userId && partner.active === active)
        .map((partner) =>
          Object.fromEntries(body.params.kwargs.fields.map((field) => [field, partner[field]])),
        );
    }
  } else if (request.url === '/web/dataset/call_kw/product.product/search_read') {
    counters.productReads += 1;
    if (!sessionValid) {
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else if (failNextProductRead) {
      failNextProductRead = false;
      counters.failedProductReads += 1;
      rpcError = {
        code: 200,
        message: 'Temporary catalog failure',
        data: { name: 'odoo.exceptions.AccessError', message: 'Temporary product catalog failure.' },
      };
    } else {
      result = [{
        id: 93,
        name: 'Playwright Flour',
        default_code: 'FLOUR-01',
        list_price: 10,
        uom_id: [6, 'kg'],
        taxes_id: [1],
        barcode: '6281000000093',
      }];
    }
  } else if (request.url === '/web/dataset/call_kw/account.move/search_read') {
    counters.invoiceReads += 1;
    if (!sessionValid) {
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else {
      const domain = body.params.args[0];
      const moveType = domain.find(([field]) => field === 'move_type')?.[2];
      const userId = domain.find(([field]) => field === 'invoice_user_id')?.[2];
      result = mockInvoices
        .filter((invoice) => invoice.move_type === moveType && invoice.invoice_user_id === userId)
        .map((invoice) =>
          Object.fromEntries(body.params.kwargs.fields.map((field) => [field, invoice[field]])),
        );
    }
  } else if (request.url === '/web/dataset/call_kw/account.move/action_post') {
    counters.invoicePosts += 1;
    if (!sessionValid) {
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else if (failNextInvoicePost) {
      failNextInvoicePost = false;
      rpcError = {
        code: 200,
        message: 'Validation Error',
        data: {
          name: 'odoo.exceptions.ValidationError',
          message: 'Customer address is missing a building number and ZIP code.',
        },
      };
    } else {
      const moveId = body.params.args[0][0];
      const invoice = mockInvoices.find((candidate) => candidate.id === moveId);
      if (!invoice || invoice.state !== 'draft') {
        rpcError = {
          code: 200,
          message: 'Invalid invoice state',
          data: { name: 'odoo.exceptions.UserError', message: 'Only draft invoices can be posted.' },
        };
      } else {
        invoice.state = 'posted';
        invoice.name = `INV/2025/00${moveId}`;
        result = true;
      }
    }
  } else if (request.url === '/web/dataset/call_kw/account.move/read') {
    counters.invoiceDetailReads += 1;
    if (!sessionValid) {
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else {
      const moveId = body.params.args[0][0];
      const invoice = mockInvoices.find((candidate) => candidate.id === moveId);
      result = invoice
        ? [Object.fromEntries(body.params.kwargs.fields.map((field) => [
            field,
            field === 'invoice_user_id'
              ? [invoice.invoice_user_id, invoice.invoice_user_id === MOCK_UID ? 'Eman Operator' : 'Other Salesperson']
              : invoice[field],
          ]))]
        : [];
    }
  } else if (request.url === '/web/dataset/call_kw/account.move.line/search_read') {
    counters.invoiceLineReads += 1;
    if (!sessionValid) {
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else if (expireNextInvoiceLineRead) {
      expireNextInvoiceLineRead = false;
      counters.expiredInvoiceLineReads += 1;
      rpcError = {
        code: 100,
        message: 'Session expired',
        data: { name: 'odoo.http.SessionExpiredException', message: 'Session expired' },
      };
    } else if (failNextInvoiceLineRead) {
      failNextInvoiceLineRead = false;
      counters.failedInvoiceLineReads += 1;
      rpcError = {
        code: 200,
        message: 'Temporary invoice detail failure',
        data: { name: 'odoo.exceptions.AccessError', message: 'Temporary invoice line failure.' },
      };
    } else {
      const domain = body.params.args[0];
      const moveId = domain.find(([field]) => field === 'move_id')?.[2];
      const displayType = domain.find(([field]) => field === 'display_type')?.[2];
      result = mockInvoiceLines
        .filter((line) => line.move_id[0] === moveId && line.display_type === displayType)
        .map((line) =>
          Object.fromEntries(body.params.kwargs.fields.map((field) => [field, line[field]])),
        );
    }
  } else {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({
    jsonrpc: '2.0',
    id: body.id,
    ...(rpcError ? { error: rpcError } : { result }),
  }));
});

async function startExpo(configured) {
  expoOutput = '';
  const env = {
    ...process.env,
    CI: '1',
    EXPO_NO_DOTENV: '1',
    EXPO_NO_TELEMETRY: '1',
    BROWSER: 'none',
  };
  env.EXPO_PUBLIC_ODOO_URL = configured ? ODOO_URL : '';
  env.EXPO_PUBLIC_ODOO_DATABASE = configured ? 'eman_test' : '';

  const expoChild = spawn(
    'node_modules/.bin/expo',
    ['start', '--web', '--port', String(APP_PORT), '--clear'],
    { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  let output = '';
  expoChild.stdout.on('data', (data) => {
    output += data.toString();
    expoOutput = output;
  });
  expoChild.stderr.on('data', (data) => {
    output += data.toString();
    expoOutput = output;
  });

  try {
    await waitForApp(expoChild, () => output);
  } catch (error) {
    await stopExpo(expoChild);
    throw new Error(`${error.message}\n${output}`);
  }
  return expoChild;
}

async function waitForApp(process, getOutput) {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    if (process.exitCode !== null) throw new Error(`Expo exited with code ${process.exitCode}`);
    try {
      const response = await fetch(APP_URL);
      if (response.ok) return;
    } catch {}
    await delay(500);
  }
  throw new Error(`Expo did not become available at ${APP_URL}: ${getOutput()}`);
}

async function stopExpo(process) {
  if (process.exitCode !== null) return;
  process.kill('SIGTERM');
  await Promise.race([once(process, 'exit'), delay(10_000)]);
  if (process.exitCode === null) process.kill('SIGKILL');
}

async function newCheckedPage(browser, errors) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => browserNetworkFailures.push(`${request.url()}: ${request.failure()?.errorText}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
  });
  return { context, page };
}

await new Promise((resolve, reject) => {
  odooServer.once('error', reject);
  odooServer.listen(ODOO_PORT, '127.0.0.1', resolve);
});

let browser;
const browserErrors = [];
const browserNetworkFailures = [];
let expoProcess;
let expoOutput = '';
let debugPage;
try {
  browser = await chromium.launch({ headless: true });
  expoProcess = await startExpo(false);
  const missingConfig = await newCheckedPage(browser, browserErrors);
  debugPage = missingConfig.page;
  missingConfig.page.setDefaultNavigationTimeout(180_000);
  missingConfig.page.setDefaultTimeout(30_000);
  await missingConfig.page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await missingConfig.page.getByText('Odoo is not configured.', { exact: false }).waitFor();
  assert.equal(await missingConfig.page.getByRole('button', { name: /continue in demo mode/i }).count(), 0);
  await missingConfig.context.close();
  await stopExpo(expoProcess);

  expoProcess = await startExpo(true);
  const session = await newCheckedPage(browser, browserErrors);
  const { page } = session;
  debugPage = page;
  page.setDefaultNavigationTimeout(180_000);
  page.setDefaultTimeout(30_000);
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Username').fill(VALID_LOGIN);
  await page.getByLabel('Password').fill(VALID_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForFunction(() => {
    const username = document.querySelector('input[aria-label="Username"]');
    return username instanceof HTMLInputElement && username.value === '';
  });
  assert.equal(counters.expiredCatalogReads, 1, 'an expired catalog session should be cleared');
  failNextProductRead = true;
  await page.getByLabel('Username').fill(VALID_LOGIN);
  await page.getByLabel('Password').fill(VALID_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Quick actions' }).first().waitFor();
  await page.getByText('Eman Operator', { exact: true }).waitFor();
  await page.getByText('Playwright Customer', { exact: true }).waitFor();
  assert.equal(await page.getByText('Other Salesperson Customer', { exact: true }).count(), 0);
  assert.equal(counters.failedProductReads, 1, 'the transient product read should fail once');
  assert.deepEqual(customerDomains.at(-1), [
    ['user_id', '=', MOCK_UID],
    ['active', '=', true],
  ]);
  assert.ok(customerFieldRequests.at(-1).includes('user_id'));

  await page.getByRole('button', { name: 'New invoice' }).click();
  await page.getByRole('button', { name: /Playwright Customer/ }).click();
  await page.getByText('Temporary product catalog failure').waitFor();
  await page.getByRole('button', { name: 'Retry product sync' }).click();
  await page.getByRole('button', { name: /Playwright Flour/ }).click();
  await page.getByRole('button', { name: '2' }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: '4' }).click();
  await page.getByRole('button', { name: 'Decimal point' }).click();
  await page.getByRole('button', { name: '5' }).click();
  await page.getByRole('button', { name: 'OK' }).click();
  await page.getByRole('button', { name: 'Finish and continue' }).click();
  await page.getByText('Review invoice', { exact: true }).waitFor();
  assert.ok(counters.customerReads >= 2, 'the app should load customer records from Odoo');
  assert.ok(counters.productReads >= 2, 'the app should load and retry the product catalog');
  const catalogRequests = mockRequests.filter((entry) => entry.includes('/web/dataset/call_kw/'));
  assert.ok(catalogRequests.some((entry) => entry.includes('res.partner/search_read')));
  assert.ok(catalogRequests.some((entry) => entry.includes('product.product/search_read')));

  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Quick actions' }).first().waitFor();
  assert.ok(counters.validInfo > 0, 'the authenticated web cookie should be validated after reload');
  await page.getByText('Invoices today', { exact: true }).waitFor();
  const invoiceCountToday = await page
    .getByText('Invoices today', { exact: true })
    .evaluate((label) => label.parentElement?.querySelector('[dir="auto"]')?.textContent);
  const owedAmount = await page
    .getByText('Owed to you, SAR', { exact: true })
    .evaluate((label) => label.parentElement?.querySelector('[dir="auto"]')?.textContent);
  assert.equal(invoiceCountToday, '1');
  assert.equal(owedAmount, '325');
  await page.getByRole('tab', { name: 'Invoices' }).click();
  await page.getByText('INV/2025/00501', { exact: true }).waitFor();
  await page.getByText('ZATCA Cleared', { exact: true }).waitFor();
  await page.getByText('ZATCA Error', { exact: true }).waitFor();
  assert.equal(await page.getByText('ZATCA Pending', { exact: true }).count(), 4);
  assert.equal(await page.getByText('Posted', { exact: true }).count(), 3);
  assert.equal(await page.getByText('Draft', { exact: true }).count(), 2);
  assert.equal(await page.getByText('Cancelled', { exact: true }).count(), 1);
  assert.equal(await page.getByText('INV/2025/00506', { exact: true }).count(), 0, 'other salesperson invoices must be excluded');
  const invoiceReadsBeforeRefresh = counters.invoiceReads;
  await page.getByRole('button', { name: 'Refresh invoices' }).click();
  const refreshDeadline = Date.now() + 10_000;
  while (counters.invoiceReads <= invoiceReadsBeforeRefresh && Date.now() < refreshDeadline) {
    await delay(50);
  }
  assert.ok(counters.invoiceReads > invoiceReadsBeforeRefresh, 'manual refresh should fetch invoices again');

  failNextInvoiceLineRead = true;
  await page.getByRole('link', { name: 'Open invoice INV/2025/00501' }).click();
  await page.getByText('Temporary invoice line failure').waitFor();
  assert.equal(counters.failedInvoiceLineReads, 1);
  await page.getByRole('button', { name: 'Retry invoice load' }).click();
  await page.getByText('Playwright Flour', { exact: true }).waitFor();
  await page.getByText('Posted', { exact: true }).last().waitFor();
  await page.getByText('ZATCA Cleared', { exact: true }).last().waitFor();
  await page.getByText('SAR 217.83', { exact: true }).waitFor();
  await page.getByText('SAR 32.67', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Print', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: /edit/i }).count(), 0);
  assert.equal(await page.getByRole('button', { name: /delete/i }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Post Invoice' }).count(), 0);
  assert.ok(counters.invoiceDetailReads >= 2, 'invoice detail should retry the header read');
  assert.ok(counters.invoiceLineReads >= 2, 'invoice detail should retry the line read');
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('link', { name: 'Open invoice INV/2025/00505' }).click();
  await page.getByRole('button', { name: 'Print', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Post Invoice' }).count(), 0);
  await page.getByRole('button', { name: 'Back' }).click();

  failNextInvoicePost = true;
  await page.getByRole('link', { name: 'Open invoice DRAFT/2025/00504' }).click();
  await page.getByRole('button', { name: 'Post Invoice' }).click();
  await page.getByText('Invoice is still in Draft. Customer address is missing a building number and ZIP code.').waitFor();
  assert.ok(await page.getByRole('button', { name: 'Post Invoice' }).isVisible(), 'the invoice remains retryable after a validation failure');
  await page.getByRole('button', { name: 'Post Invoice' }).click();
  await page.getByText('INV/2025/00504', { exact: true }).waitFor();
  await page.getByText('Posted', { exact: true }).last().waitFor();
  assert.equal(await page.getByRole('button', { name: 'Post Invoice' }).count(), 0);
  await page.getByRole('button', { name: 'Print', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.waitForFunction(() => {
    const posted = [...document.querySelectorAll('[dir="auto"]')].filter((node) => node.textContent === 'Posted');
    return posted.length === 4;
  });

  await page.getByRole('tab', { name: 'Home' }).click();
  await page.getByRole('button', { name: 'Customers' }).click();
  await page.getByRole('button', { name: /Playwright Customer/ }).click();
  await page.getByText('Customer Invoice History', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Open invoice INV/2025/00501' }).waitFor();
  await page.getByRole('link', { name: 'Open invoice DRAFT/2025/00507' }).click();
  await page.getByRole('button', { name: 'Post Invoice' }).click();
  await page.getByText('INV/2025/00507', { exact: true }).waitFor();
  await page.getByText('Posted', { exact: true }).last().waitFor();
  assert.equal(await page.getByRole('button', { name: 'Post Invoice' }).count(), 0);
  await page.getByRole('button', { name: 'Print', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Open invoice INV/2025/00507' }).waitFor();
  assert.equal(counters.invoicePosts, 3, 'failed post and both invoice entry points should post only the existing records');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  const updatedInvoiceCount = await page
    .getByText('Invoices today', { exact: true })
    .evaluate((label) => label.parentElement?.querySelector('[dir="auto"]')?.textContent);
  assert.equal(updatedInvoiceCount, '3', 'posting should refresh the Home invoice KPI');
  await page.getByRole('button', { name: 'Customers' }).click();
  await page.getByRole('button', { name: /Playwright Customer/ }).click();
  await page.getByRole('link', { name: 'Open invoice INV/2025/00501' }).click();
  await page.getByRole('button', { name: 'Print', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Back' }).click();
  expireNextInvoiceLineRead = true;
  await page.getByRole('link', { name: 'Open invoice INV/2025/00501' }).click();
  await page.getByText('Sign in with your Odoo account').waitFor();
  assert.equal(counters.expiredInvoiceLineReads, 1, 'expired detail sessions should redirect to login');
  await page.getByLabel('Username').fill(VALID_LOGIN);
  await page.getByLabel('Password').fill(VALID_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('heading', { name: 'Quick actions' }).first().waitFor();
  await page.getByRole('button', { name: 'Customers' }).click();
  await page.getByRole('button', { name: /Invoice-free Customer/ }).click();
  await page.getByText('No invoices were found for this customer.').waitFor();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();

  await page.getByRole('tab', { name: 'Profile' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.getByText('Log out?', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Log Out' }).last().click();
  await page.getByText('Sign in with your Odoo account').waitFor();
  assert.equal(counters.destroyed, 1, 'logout should destroy the Odoo session');

  const invalidSessionChecksBeforeReload = counters.invalidInfo;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('Sign in with your Odoo account').waitFor();
  assert.ok(
    counters.invalidInfo > invalidSessionChecksBeforeReload,
    'a cleared browser cookie should not restore the logged-out session',
  );

  await page.getByLabel('Username').fill('wrong@eman.test');
  await page.getByLabel('Password').fill(randomBytes(24).toString('base64url'));
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByText('Odoo rejected the username or password.').waitFor();
  await session.context.close();

  assert.deepEqual(browserErrors, [], `browser runtime errors:\n${browserErrors.join('\n')}`);
  console.log('PASS: invoice list and KPI sync, draft posting and retry from invoice list and customer history, detail and Print affordance, session/auth flows; no browser errors.');
} catch (error) {
  const body = await debugPage?.locator('body').innerText().catch(() => '');
  console.error(
    `Expo output:\n${expoOutput}\nMock requests: ${mockRequests.join('\n')}\nBrowser network failures: ${browserNetworkFailures.join('\n')}\nBrowser errors: ${browserErrors.join('\n')}\nPage text:\n${body}`,
  );
  throw error;
} finally {
  if (expoProcess) await stopExpo(expoProcess);
  await browser?.close();
  await new Promise((resolve) => odooServer.close(resolve));
}
