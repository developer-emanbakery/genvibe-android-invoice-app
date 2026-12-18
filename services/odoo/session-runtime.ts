import { Platform } from 'react-native';
import { OdooSessionManager } from './session-manager';
import { odooSessionStorage } from './session-storage';

export const odooSessionManager = new OdooSessionManager(
  odooSessionStorage,
  Platform.OS === 'web' ? 'web' : 'native',
);
