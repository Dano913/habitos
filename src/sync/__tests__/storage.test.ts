import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SYNC_API_BASE,
  SESSION_KEYS,
  clearSessionSecrets,
  loadSyncMeta,
  readSessionSecrets,
  saveSyncMeta,
  writeSessionSecrets,
} from '../storage.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('sync storage isolation (sessionStorage vs localStorage)', () => {
  it('stores token and passphrase exclusively in sessionStorage and never in localStorage', () => {
    const mockSession = createMemoryStorage();
    const mockLocal = createMemoryStorage();
    const g = globalThis as unknown as {
      sessionStorage?: Storage;
      localStorage?: Storage;
    };
    const prevSession = g.sessionStorage;
    const prevLocal = g.localStorage;
    g.sessionStorage = mockSession;
    g.localStorage = mockLocal;

    try {
      writeSessionSecrets({ token: 'tok_secret', passphrase: 'my_passphrase' });
      expect(readSessionSecrets()).toEqual({
        token: 'tok_secret',
        passphrase: 'my_passphrase',
      });
      expect(mockSession.getItem(SESSION_KEYS.token)).toBe('tok_secret');
      expect(mockSession.getItem(SESSION_KEYS.passphrase)).toBe('my_passphrase');
      expect(mockLocal.length).toBe(0);

      saveSyncMeta({
        baseUrl: `${DEFAULT_SYNC_API_BASE}/`,
        deviceId: 'dev_1',
        deviceName: 'PC',
        scopes: ['habitos', 'shifts:ro', 'ironlog:ro'],
        lastVersion: 3,
      });
      const loaded = loadSyncMeta();
      expect(loaded.baseUrl).toBe(DEFAULT_SYNC_API_BASE);
      expect(loaded.lastVersion).toBe(3);

      // Ensure localStorage contains zero secrets
      const serializedLocal = mockLocal.getItem('pos_habitos_v2_sync_meta') ?? '';
      expect(serializedLocal).not.toContain('tok_secret');
      expect(serializedLocal).not.toContain('my_passphrase');

      clearSessionSecrets();
      expect(readSessionSecrets()).toEqual({ token: '', passphrase: '' });
    } finally {
      g.sessionStorage = prevSession;
      g.localStorage = prevLocal;
    }
  });
});
