export const DEFAULT_SYNC_API_BASE =
  'https://cachyos-dano.taildff672.ts.net:11443';

export const SYNC_APP_ID = 'habitos';

export const SESSION_KEYS = {
  token: 'pos_sync_token',
  passphrase: 'pos_sync_passphrase',
} as const;

const SYNC_META_KEY = 'pos_habitos_v2_sync_meta';

export interface SyncMeta {
  baseUrl: string;
  deviceId?: string;
  deviceName?: string;
  scopes: string[];
  lastVersion: number;
  lastSyncAt?: number;
}

export interface SyncSessionSecrets {
  token: string;
  passphrase: string;
}

export function createDefaultSyncMeta(): SyncMeta {
  return {
    baseUrl: DEFAULT_SYNC_API_BASE,
    scopes: [],
    lastVersion: 0,
  };
}

export function readSessionSecrets(): SyncSessionSecrets {
  try {
    if (typeof sessionStorage === 'undefined') {
      return { token: '', passphrase: '' };
    }
    return {
      token: sessionStorage.getItem(SESSION_KEYS.token) ?? '',
      passphrase: sessionStorage.getItem(SESSION_KEYS.passphrase) ?? '',
    };
  } catch {
    return { token: '', passphrase: '' };
  }
}

export function writeSessionSecrets(patch: Partial<SyncSessionSecrets>): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (patch.token !== undefined) {
      if (patch.token.trim()) {
        sessionStorage.setItem(SESSION_KEYS.token, patch.token.trim());
      } else {
        sessionStorage.removeItem(SESSION_KEYS.token);
      }
    }
    if (patch.passphrase !== undefined) {
      if (patch.passphrase) {
        sessionStorage.setItem(SESSION_KEYS.passphrase, patch.passphrase);
      } else {
        sessionStorage.removeItem(SESSION_KEYS.passphrase);
      }
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearSessionSecrets(): void {
  writeSessionSecrets({ token: '', passphrase: '' });
}

export function loadSyncMeta(): SyncMeta {
  const defaults = createDefaultSyncMeta();
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return defaults;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return defaults;
    }
    const obj = parsed as Record<string, unknown>;
    return {
      baseUrl:
        typeof obj.baseUrl === 'string' && obj.baseUrl.trim()
          ? obj.baseUrl.trim().replace(/\/+$/, '')
          : defaults.baseUrl,
      deviceId:
        typeof obj.deviceId === 'string' && obj.deviceId.trim()
          ? obj.deviceId.trim()
          : undefined,
      deviceName:
        typeof obj.deviceName === 'string' && obj.deviceName.trim()
          ? obj.deviceName.trim()
          : undefined,
      scopes: Array.isArray(obj.scopes)
        ? obj.scopes.filter((s): s is string => typeof s === 'string')
        : [],
      lastVersion:
        typeof obj.lastVersion === 'number' &&
        Number.isInteger(obj.lastVersion) &&
        obj.lastVersion >= 0
          ? obj.lastVersion
          : 0,
      lastSyncAt:
        typeof obj.lastSyncAt === 'number' && Number.isFinite(obj.lastSyncAt)
          ? obj.lastSyncAt
          : undefined,
    };
  } catch {
    return defaults;
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    // Never store secrets in localStorage; only non-sensitive metadata
    const sanitized: SyncMeta = {
      baseUrl: meta.baseUrl.trim().replace(/\/+$/, '') || DEFAULT_SYNC_API_BASE,
      deviceId: meta.deviceId,
      deviceName: meta.deviceName,
      scopes: meta.scopes,
      lastVersion: meta.lastVersion,
      lastSyncAt: meta.lastSyncAt,
    };
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage errors
  }
}
