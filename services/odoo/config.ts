export interface OdooConfig {
  baseUrl: string;
  database: string;
}

export interface OdooSession {
  uid: number;
  username: string;
  name: string;
  companyId: number | null;
  sessionId?: string;
}

interface OdooEnvironment {
  EXPO_PUBLIC_ODOO_URL?: string;
  EXPO_PUBLIC_ODOO_DATABASE?: string;
}

export class OdooIntegrationError extends Error {
  readonly kind: 'configuration' | 'authentication' | 'validation' | 'rpc' | 'network' | 'timeout' | 'session';
  readonly uncertain: boolean;

  constructor(
    message: string,
    kind: 'configuration' | 'authentication' | 'validation' | 'rpc' | 'network' | 'timeout' | 'session',
    uncertain = false,
  ) {
    super(message);
    this.name = 'OdooIntegrationError';
    this.kind = kind;
    this.uncertain = uncertain;
  }
}

export class OdooSessionExpiredError extends OdooIntegrationError {
  constructor(message = 'Your Odoo session has expired. Sign in again to continue.') {
    super(message, 'session');
    this.name = 'OdooSessionExpiredError';
  }
}

export class OdooInvoicePostError extends OdooIntegrationError {
  readonly moveId: number;

  constructor(
    moveId: number,
    message: string,
    uncertain: boolean,
  ) {
    super(message, 'rpc', uncertain);
    this.name = 'OdooInvoicePostError';
    this.moveId = moveId;
  }
}

export function getOdooConfig(
  env: OdooEnvironment = {
    EXPO_PUBLIC_ODOO_URL: process.env.EXPO_PUBLIC_ODOO_URL,
    EXPO_PUBLIC_ODOO_DATABASE: process.env.EXPO_PUBLIC_ODOO_DATABASE,
  },
): OdooConfig {
  const rawUrl = env.EXPO_PUBLIC_ODOO_URL?.trim();
  const database = env.EXPO_PUBLIC_ODOO_DATABASE?.trim();
  if (!rawUrl || !database) {
    throw new OdooIntegrationError(
      'Odoo is not configured. Set EXPO_PUBLIC_ODOO_URL and EXPO_PUBLIC_ODOO_DATABASE, then rebuild the app.',
      'configuration',
    );
  }

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new OdooIntegrationError('EXPO_PUBLIC_ODOO_URL must be a valid HTTPS URL.', 'configuration');
  }
  const localHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if ((url.protocol !== 'https:' && !(localHost && url.protocol === 'http:')) || url.search || url.hash) {
    throw new OdooIntegrationError(
      'Odoo must use HTTPS. HTTP is allowed only for a local development server.',
      'configuration',
    );
  }

  const path = url.pathname.replace(/\/+$/, '').replace(/\/jsonrpc$/, '');
  const baseUrl = `${url.origin}${path}`;
  return { baseUrl, database };
}
