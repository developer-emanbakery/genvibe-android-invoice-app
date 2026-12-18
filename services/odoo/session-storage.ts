import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import type { OdooConfig, OdooSession } from './config';
import type { OdooSessionStorage } from './session-manager';

const SESSION_KEY_PREFIX = 'odoo_session_metadata_v1_';
const STORAGE_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const odooSessionStorage: OdooSessionStorage = {
  async load(config) {
    if (Platform.OS === 'web') return null;
    if (!(await SecureStore.isAvailableAsync())) {
      throw new Error('Secure session storage is unavailable on this device.');
    }
    const key = await sessionKey(config);
    const saved = await SecureStore.getItemAsync(key, STORAGE_OPTIONS);
    if (!saved) return null;
    try {
      const parsed: unknown = JSON.parse(saved);
      if (isSessionMetadata(parsed)) return parsed;
    } catch {
      await SecureStore.deleteItemAsync(key, STORAGE_OPTIONS);
      return null;
    }
    await SecureStore.deleteItemAsync(key, STORAGE_OPTIONS);
    return null;
  },
  async save(config, session: OdooSession) {
    if (Platform.OS === 'web') return;
    if (!(await SecureStore.isAvailableAsync())) {
      throw new Error('Secure session storage is unavailable on this device.');
    }
    await SecureStore.setItemAsync(await sessionKey(config), JSON.stringify(session), STORAGE_OPTIONS);
  },
  async clear(config) {
    if (Platform.OS === 'web') return;
    await SecureStore.deleteItemAsync(await sessionKey(config), STORAGE_OPTIONS);
  },
};

async function sessionKey(config: OdooConfig): Promise<string> {
  const identifier = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${config.baseUrl}\n${config.database}`,
  );
  return `${SESSION_KEY_PREFIX}${identifier}`;
}

function isSessionMetadata(value: unknown): value is OdooSession {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session.uid === 'number' &&
    Number.isSafeInteger(session.uid) &&
    session.uid > 0 &&
    typeof session.username === 'string' &&
    typeof session.name === 'string' &&
    (session.companyId === null || typeof session.companyId === 'number') &&
    (session.sessionId === undefined || typeof session.sessionId === 'string')
  );
}
