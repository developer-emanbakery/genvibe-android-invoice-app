import {
  OdooIntegrationError,
  OdooSessionExpiredError,
  type OdooConfig,
  type OdooSession,
} from './config.ts';

const REQUEST_TIMEOUT_MS = 20_000;

export interface OdooSessionStorage {
  load(config: OdooConfig): Promise<OdooSession | null>;
  save(config: OdooConfig, session: OdooSession): Promise<void>;
  clear(config: OdooConfig): Promise<void>;
}

export class OdooLogoutError extends Error {
  readonly serverRevocationFailed: boolean;
  readonly localSessionClearFailed: boolean;

  constructor(
    serverRevocationFailed: boolean,
    localSessionClearFailed: boolean,
  ) {
    super(
      localSessionClearFailed
        ? 'The saved session could not be cleared from this device.'
        : 'Odoo could not confirm session revocation.',
    );
    this.name = 'OdooLogoutError';
    this.serverRevocationFailed = serverRevocationFailed;
    this.localSessionClearFailed = localSessionClearFailed;
  }
}

interface RpcEnvelope {
  jsonrpc?: unknown;
  id?: unknown;
  result?: unknown;
  error?: unknown;
  name?: unknown;
  message?: unknown;
  data?: unknown;
}

export class OdooSessionManager {
  private activeConfig: OdooConfig | null = null;
  private activeSession: OdooSession | null = null;
  private nextRequestId = 1;
  private readonly storage: OdooSessionStorage;
  private readonly platform: 'native' | 'web';
  private readonly fetcher: typeof fetch;
  private readonly timeoutMs: number;

  constructor(
    storage: OdooSessionStorage,
    platform: 'native' | 'web',
    fetcher: typeof fetch = fetch,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ) {
    this.storage = storage;
    this.platform = platform;
    this.fetcher = fetcher;
    this.timeoutMs = timeoutMs;
  }

  async authenticate(config: OdooConfig, username: string, password: string): Promise<OdooSession> {
    const login = username.trim();
    if (!login || !password) {
      throw new OdooIntegrationError('Enter your Odoo username and password.', 'validation');
    }

    const { result, sessionId } = await this.request(
      config,
      '/web/session/authenticate',
      { db: config.database, login, password },
    );
    const session = this.sessionFromResult(result, sessionId, login);
    if (!session) {
      throw new OdooIntegrationError('Odoo rejected the username or password.', 'authentication');
    }

    await this.activate(config, session);
    return session;
  }

  async restore(config: OdooConfig): Promise<OdooSession | null> {
    const saved = await this.storage.load(config);
    try {
      const { result, sessionId } = await this.request(
        config,
        '/web/session/get_session_info',
        {},
        saved?.sessionId,
      );
      const restored = this.sessionFromResult(result, sessionId, saved?.username);
      if (!restored) {
        await this.clear(config);
        return null;
      }

      const session = {
        ...restored,
        sessionId: sessionId ?? saved?.sessionId,
      };
      await this.activate(config, session);
      return session;
    } catch (error) {
      if (error instanceof OdooSessionExpiredError) {
        await this.clear(config);
        return null;
      }
      throw error;
    }
  }

  async execute<T>(
    requestedConfig: OdooConfig,
    model: string,
    method: string,
    args: unknown[],
    kwargs: Record<string, unknown> = {},
  ): Promise<T> {
    const activeConfig = this.activeConfig;
    const session = this.activeSession;
    if (!activeConfig || !session) {
      throw new OdooIntegrationError('Sign in to Odoo again before continuing.', 'authentication');
    }
    if (requestedConfig.baseUrl !== activeConfig.baseUrl || requestedConfig.database !== activeConfig.database) {
      throw new OdooIntegrationError('The active Odoo session belongs to a different configuration.', 'authentication');
    }

    try {
      const { result } = await this.request(
        activeConfig,
        `/web/dataset/call_kw/${encodeURIComponent(model)}/${encodeURIComponent(method)}`,
        { model, method, args, kwargs },
        session.sessionId,
      );
      return result as T;
    } catch (error) {
      if (error instanceof OdooSessionExpiredError) await this.clear(activeConfig);
      throw error;
    }
  }

  async destroy(config?: OdooConfig): Promise<void> {
    const activeConfig = config ?? this.activeConfig;
    let session = this.activeSession;
    let serverError: unknown;
    let storageError: unknown;
    try {
      if (!session && activeConfig) session = await this.storage.load(activeConfig);
    } catch (error) {
      storageError = error;
    }
    if (activeConfig && session && !storageError) {
      try {
        await this.request(activeConfig, '/web/session/destroy', {}, session.sessionId);
      } catch (error) {
        serverError = error;
      }
    }
    if (activeConfig) {
      try {
        await this.storage.clear(activeConfig);
      } catch (error) {
        storageError = error;
      }
    }
    this.activeConfig = null;
    this.activeSession = null;
    if (serverError || storageError) throw new OdooLogoutError(Boolean(serverError), Boolean(storageError));
  }

  async clear(config = this.activeConfig): Promise<void> {
    this.activeConfig = null;
    this.activeSession = null;
    if (config) await this.storage.clear(config);
  }

  getSession(): OdooSession | null {
    return this.activeSession;
  }

  private async activate(config: OdooConfig, session: OdooSession): Promise<void> {
    await this.storage.save(config, session);
    this.activeConfig = config;
    this.activeSession = session;
  }

  private async request(
    config: OdooConfig,
    path: string,
    params: Record<string, unknown>,
    sessionId?: string,
  ): Promise<{ result: unknown; sessionId?: string }> {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const requestId = this.nextRequestId++;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.platform === 'native' && sessionId) {
      headers.Cookie = `session_id=${encodeURIComponent(sessionId)}`;
    }

    try {
      const response = await this.fetcher.call(globalThis, `${config.baseUrl}${path}`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params, id: requestId }),
        signal: controller.signal,
      });
      if (response.status === 401 || response.status === 403) {
        if (path === '/web/session/authenticate') {
          throw new OdooIntegrationError('Odoo rejected the username or password.', 'authentication');
        }
        throw new OdooSessionExpiredError();
      }
      if (!response.ok) {
        throw new OdooIntegrationError(`Odoo returned HTTP ${response.status}.`, 'network', true);
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new OdooIntegrationError('Odoo returned an unreadable JSON-RPC response.', 'network', true);
      }
      if (!isEnvelope(payload) || payload.jsonrpc !== '2.0' || payload.id !== requestId) {
        throw new OdooIntegrationError('Odoo returned an invalid JSON-RPC response.', 'network', true);
      }
      if (payload.error) {
        const error = rpcError(payload.error);
        if (path === '/web/session/authenticate' && error instanceof OdooSessionExpiredError) {
          throw new OdooIntegrationError('Odoo rejected the username or password.', 'authentication');
        }
        throw error;
      }
      if (!Object.prototype.hasOwnProperty.call(payload, 'result')) {
        throw new OdooIntegrationError('Odoo returned an incomplete JSON-RPC response.', 'network', true);
      }
      return { result: payload.result, sessionId: getSessionId(response.headers.get('set-cookie')) };
    } catch (error) {
      if (error instanceof OdooIntegrationError) throw error;
      if (timedOut) {
        throw new OdooIntegrationError('Odoo did not respond in time. Check your connection before retrying.', 'timeout', true);
      }
      const reason = error instanceof Error ? error.message : 'Unknown network error';
      throw new OdooIntegrationError(`Could not reach Odoo (${reason}). Check your connection and try again.`, 'network', true);
    } finally {
      clearTimeout(timeout);
    }
  }

  private sessionFromResult(result: unknown, sessionId?: string, fallbackUsername?: string): OdooSession | null {
    if (!result || typeof result !== 'object' || Array.isArray(result)) return null;
    const data = result as Record<string, unknown>;
    const uid = typeof data.uid === 'number' ? data.uid : null;
    if (!uid || !Number.isSafeInteger(uid) || uid < 1) return null;

    const username = typeof data.username === 'string' && data.username ? data.username : fallbackUsername;
    if (!username) {
      throw new OdooIntegrationError('Odoo did not return the authenticated username.', 'authentication');
    }
    return {
      uid,
      username,
      name:
        (typeof data.name === 'string' && data.name) ||
        (typeof data.partner_display_name === 'string' && data.partner_display_name) ||
        username,
      companyId: readCompanyId(data),
      ...(sessionId ? { sessionId } : {}),
    };
  }
}

function isEnvelope(value: unknown): value is RpcEnvelope {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function rpcError(value: unknown): OdooIntegrationError {
  const error = isEnvelope(value) ? value : {};
  const rawData = (error as Record<string, unknown>).data;
  const data = isEnvelope(rawData) ? rawData : {};
  const name = typeof data.name === 'string' ? data.name : '';
  const message =
    (typeof data.message === 'string' && data.message) ||
    (typeof error.message === 'string' && error.message) ||
    'Odoo rejected the request.';
  if (/SessionExpired|AccessDenied/i.test(name) || /session expired/i.test(message)) {
    return new OdooSessionExpiredError(message);
  }
  return new OdooIntegrationError(message, 'rpc');
}

function getSessionId(setCookie: string | null): string | undefined {
  const match = setCookie?.match(/(?:^|,\s*)session_id=([^;,\s]+)/i);
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

function readCompanyId(data: Record<string, unknown>): number | null {
  const companyId = data.company_id;
  if (typeof companyId === 'number' && Number.isSafeInteger(companyId) && companyId > 0) return companyId;
  if (Array.isArray(companyId) && typeof companyId[0] === 'number') return companyId[0];
  const companies = data.user_companies;
  const currentCompany =
    companies && typeof companies === 'object' && !Array.isArray(companies)
      ? (companies as Record<string, unknown>).current_company
      : null;
  if (Array.isArray(currentCompany) && typeof currentCompany[0] === 'number') return currentCompany[0];
  return null;
}
