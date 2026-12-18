import {
  OdooIntegrationError,
  type OdooConfig,
  type OdooCredentials,
} from './config';

let nextRequestId = 1;
const REQUEST_TIMEOUT_MS = 20_000;

export class OdooJsonRpcClient {
  constructor(
    private readonly config: OdooConfig,
    private readonly credentials?: OdooCredentials,
  ) {}

  async authenticate(username: string, password: string): Promise<number> {
    const result = await this.request<number | false>('common', 'authenticate', [
      this.config.database,
      username,
      password,
      {},
    ]);
    if (typeof result !== 'number' || !Number.isInteger(result) || result <= 0) {
      throw new OdooIntegrationError('Odoo rejected the username or password.', 'authentication');
    }
    return result;
  }

  async execute<T>(
    model: string,
    method: string,
    args: unknown[],
    kwargs?: Record<string, unknown>,
  ): Promise<T> {
    if (!this.credentials) {
      throw new OdooIntegrationError('Odoo authentication is required for this request.', 'authentication');
    }
    return this.request<T>('object', 'execute_kw', [
      this.config.database,
      this.credentials.uid,
      this.credentials.password,
      model,
      method,
      args,
      kwargs ?? {},
    ]);
  }

  private async request<T>(service: string, method: string, args: unknown[]): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);
    const url = `${this.config.baseUrl}/jsonrpc`;
    const requestId = nextRequestId++;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'call',
          params: { service, method, args },
          id: requestId,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new OdooIntegrationError(`Odoo returned HTTP ${response.status}.`, 'network', true);
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new OdooIntegrationError('Odoo returned an unreadable JSON-RPC response.', 'network', true);
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new OdooIntegrationError('Odoo returned an invalid JSON-RPC response.', 'network', true);
      }
      const envelope = payload as Record<string, unknown>;
      if (envelope.jsonrpc !== '2.0' || envelope.id !== requestId) {
        throw new OdooIntegrationError('Odoo returned a mismatched JSON-RPC response.', 'network', true);
      }
      if (envelope.error && typeof envelope.error === 'object' && !Array.isArray(envelope.error)) {
        const rpcError = envelope.error as Record<string, unknown>;
        const data = rpcError.data && typeof rpcError.data === 'object' ? (rpcError.data as Record<string, unknown>) : {};
        const message =
          (typeof data.message === 'string' && data.message) ||
          (typeof rpcError.message === 'string' && rpcError.message) ||
          'Odoo rejected the request.';
        throw new OdooIntegrationError(message, 'rpc');
      }
      if (!Object.prototype.hasOwnProperty.call(envelope, 'result')) {
        throw new OdooIntegrationError('Odoo returned an incomplete JSON-RPC response.', 'network', true);
      }
      return envelope.result as T;
    } catch (error) {
      if (error instanceof OdooIntegrationError) throw error;
      if (timedOut) {
        throw new OdooIntegrationError('Odoo did not respond in time. Check Odoo before retrying.', 'timeout', true);
      }
      throw new OdooIntegrationError(
        'Could not reach Odoo. Check your connection and verify whether the request completed before retrying.',
        'network',
        true,
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
