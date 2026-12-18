import { OdooIntegrationError, type OdooConfig, type OdooSession } from './config.ts';
import { OdooSessionManager } from './session-manager.ts';

export class OdooJsonRpcClient {
  private readonly config: OdooConfig;
  private readonly sessions: OdooSessionManager;

  constructor(
    config: OdooConfig,
    sessions: OdooSessionManager,
  ) {
    this.config = config;
    this.sessions = sessions;
  }

  authenticate(username: string, password: string): Promise<OdooSession> {
    return this.sessions.authenticate(this.config, username, password);
  }

  getSessionUid(): number {
    const uid = this.sessions.getSession()?.uid;
    if (!uid) {
      throw new OdooIntegrationError('Sign in to Odoo again before continuing.', 'authentication');
    }
    return uid;
  }

  execute<T>(
    model: string,
    method: string,
    args: unknown[],
    kwargs?: Record<string, unknown>,
  ): Promise<T> {
    return this.sessions.execute<T>(this.config, model, method, args, kwargs);
  }
}
