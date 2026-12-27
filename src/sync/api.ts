import { DEFAULT_SYNC_API_BASE } from './storage.ts';

export type FetchLike = typeof fetch;

export type PairResult =
  | {
      ok: true;
      token: string;
      deviceId: string;
      deviceName: string;
      scopes: string[];
    }
  | { ok: false; rateLimited?: boolean; error: string };

export type SyncGetResult =
  | {
      ok: true;
      notFound?: false;
      version: number;
      schemaVersion: number;
      payload: unknown;
      updatedAt?: string;
    }
  | { ok: true; notFound: true; version: 0 }
  | {
      ok: false;
      unauthorized?: boolean;
      forbidden?: boolean;
      error: string;
    };

export type SyncPutResult =
  | { ok: true; version: number; updatedAt?: string }
  | {
      ok: false;
      conflict?: boolean;
      currentVersion?: number;
      unauthorized?: boolean;
      forbidden?: boolean;
      error: string;
    };

function cleanBaseUrl(baseUrl?: string): string {
  return (baseUrl?.trim() || DEFAULT_SYNC_API_BASE).replace(/\/+$/, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function pairSyncDevice(params: {
  code: string;
  deviceName?: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
}): Promise<PairResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const code = params.code.trim();
  if (!code) {
    return { ok: false, error: 'Introduce un código de emparejamiento.' };
  }

  try {
    const res = await fetchFn(`${cleanBaseUrl(params.baseUrl)}/auth/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        ...(params.deviceName?.trim()
          ? { deviceName: params.deviceName.trim() }
          : {}),
      }),
    });
    const data: unknown = await res.json().catch(() => null);
    if (res.status === 429) {
      return {
        ok: false,
        rateLimited: true,
        error: 'Demasiados intentos. Espera unos minutos antes de reintentar.',
      };
    }
    if (res.status === 401) {
      return {
        ok: false,
        error: 'Código inválido, caducado o ya utilizado.',
      };
    }
    if (!res.ok || !isRecord(data) || typeof data.token !== 'string') {
      return {
        ok: false,
        error: `No se pudo emparejar el dispositivo (${res.status}).`,
      };
    }

    return {
      ok: true,
      token: data.token,
      deviceId: typeof data.deviceId === 'string' ? data.deviceId : '',
      deviceName:
        typeof data.deviceName === 'string'
          ? data.deviceName
          : params.deviceName?.trim() || 'Dispositivo',
      scopes: Array.isArray(data.scopes)
        ? data.scopes.filter((s): s is string => typeof s === 'string')
        : [],
    };
  } catch {
    return {
      ok: false,
      error: 'Sin conexión con el servicio de sincronización.',
    };
  }
}

export async function syncApiGet(params: {
  token: string;
  app: string;
  baseUrl?: string;
  fetchImpl?: FetchLike;
}): Promise<SyncGetResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const token = params.token.trim();
  if (!token) {
    return {
      ok: false,
      unauthorized: true,
      error: 'Empareja este dispositivo para sincronizar.',
    };
  }

  try {
    const res = await fetchFn(
      `${cleanBaseUrl(params.baseUrl)}/sync/${encodeURIComponent(params.app)}`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (res.status === 404) {
      return { ok: true, notFound: true, version: 0 };
    }
    if (res.status === 401) {
      return {
        ok: false,
        unauthorized: true,
        error: 'Token de dispositivo inválido o revocado.',
      };
    }
    if (res.status === 403) {
      return {
        ok: false,
        forbidden: true,
        error: `Sin permiso de lectura para ${params.app}.`,
      };
    }

    const data: unknown = await res.json().catch(() => null);
    if (
      !res.ok ||
      !isRecord(data) ||
      typeof data.version !== 'number' ||
      typeof data.schemaVersion !== 'number' ||
      !('payload' in data)
    ) {
      return {
        ok: false,
        error: 'Respuesta del servicio de sincronización no válida.',
      };
    }

    return {
      ok: true,
      version: data.version,
      schemaVersion: data.schemaVersion,
      payload: data.payload,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'Sin conexión con el servicio de sincronización.',
    };
  }
}

export async function syncApiPut(params: {
  token: string;
  app: string;
  schemaVersion: number;
  payload: unknown;
  baseVersion?: number;
  baseUrl?: string;
  fetchImpl?: FetchLike;
}): Promise<SyncPutResult> {
  const fetchFn = params.fetchImpl ?? fetch;
  const token = params.token.trim();
  if (!token) {
    return {
      ok: false,
      unauthorized: true,
      error: 'Empareja este dispositivo para sincronizar.',
    };
  }

  const body: Record<string, unknown> = {
    schemaVersion: params.schemaVersion,
    payload: params.payload,
  };
  if (typeof params.baseVersion === 'number' && params.baseVersion > 0) {
    body.baseVersion = params.baseVersion;
  }

  try {
    const res = await fetchFn(
      `${cleanBaseUrl(params.baseUrl)}/sync/${encodeURIComponent(params.app)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );
    const data: unknown = await res.json().catch(() => null);
    if (res.status === 409) {
      return {
        ok: false,
        conflict: true,
        currentVersion:
          isRecord(data) && typeof data.currentVersion === 'number'
            ? data.currentVersion
            : undefined,
        error: 'Conflicto de versión: otro dispositivo actualizó los datos.',
      };
    }
    if (res.status === 401) {
      return {
        ok: false,
        unauthorized: true,
        error: 'Token de dispositivo inválido o revocado.',
      };
    }
    if (res.status === 403) {
      return {
        ok: false,
        forbidden: true,
        error: 'El dispositivo no tiene permiso de escritura.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Error al guardar en sincronización (${res.status}).`,
      };
    }
    return {
      ok: true,
      version:
        isRecord(data) && typeof data.version === 'number'
          ? data.version
          : (params.baseVersion ?? 0) + 1,
      updatedAt:
        isRecord(data) && typeof data.updatedAt === 'string'
          ? data.updatedAt
          : undefined,
    };
  } catch {
    return {
      ok: false,
      error: 'Sin conexión con el servicio de sincronización.',
    };
  }
}
