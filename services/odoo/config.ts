export interface OdooConfig {
  baseUrl: string;
  database: string;
}

export interface OdooCredentials {
  uid: number;
  username: string;
  password: string;
}

let activeCredentials: OdooCredentials | null = null;
let activeConfig: OdooConfig | null = null;

export class OdooIntegrationError extends Error {
  constructor(
    message: string,
    readonly kind: 'configuration' | 'authentication' | 'validation' | 'rpc' | 'network' | 'timeout',
    readonly uncertain = false,
  ) {
    super(message);
    this.name = 'OdooIntegrationError';
  }
}

export class OdooInvoicePostError extends OdooIntegrationError {
  constructor(
    readonly moveId: number,
    message: string,
    uncertain: boolean,
  ) {
    super(message, 'rpc', uncertain);
    this.name = 'OdooInvoicePostError';
  }
}

export function getOdooConfig(): OdooConfig | null {
  const rawUrl = process.env.EXPO_PUBLIC_ODOO_URL?.trim();
  const database = process.env.EXPO_PUBLIC_ODOO_DATABASE?.trim();
  if (!rawUrl && !database) return null;
  if (!rawUrl || !database) {
    throw new OdooIntegrationError(
      'Set both EXPO_PUBLIC_ODOO_URL and EXPO_PUBLIC_ODOO_DATABASE to enable Odoo.',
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

export function setOdooCredentials(config: OdooConfig, credentials: OdooCredentials): void {
  activeConfig = config;
  activeCredentials = credentials;
}

export function getOdooCredentials(config: OdooConfig): OdooCredentials {
  if (
    !activeCredentials ||
    !activeConfig ||
    activeConfig.baseUrl !== config.baseUrl ||
    activeConfig.database !== config.database
  ) {
    throw new OdooIntegrationError('Sign in to Odoo again before creating an invoice.', 'authentication');
  }
  return activeCredentials;
}

export function clearOdooCredentials(): void {
  activeCredentials = null;
  activeConfig = null;
}
