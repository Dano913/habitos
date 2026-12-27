import {
  createEmptyExternalData,
  parseKovaPayload,
  parseLesonPayload,
} from '../domain/externalAdapters.ts';
import { mergeAppState } from '../domain/merge.ts';
import { normalizeAppState } from '../domain/storage.ts';
import type { AppState, ExternalData } from '../domain/types.ts';
import {
  pairSyncDevice,
  syncApiGet,
  syncApiPut,
  type FetchLike,
  type PairResult,
  type SyncGetResult,
  type SyncPutResult,
} from './api.ts';
import {
  PBKDF2_ITERATIONS,
  SYNC_SCHEMA_VERSION,
  decryptRemotePayload,
  encryptPayload,
} from './crypto.ts';
import { SYNC_APP_ID } from './storage.ts';

export {
  pairSyncDevice,
  syncApiGet,
  syncApiPut,
  type FetchLike,
  type PairResult,
  type SyncGetResult,
  type SyncPutResult,
};

export type ExternalSourceStatus =
  | 'ok'
  | 'skipped'
  | 'not_found'
  | 'forbidden'
  | 'error';

export type FullSyncResult =
  | {
      ok: true;
      state: AppState;
      version: number;
      resolvedConflict: boolean;
    }
  | {
      ok: false;
      unauthorized?: boolean;
      forbidden?: boolean;
      error: string;
    };

/**
 * Full bidirectional sync with automatic 409 Conflict resolution:
 * pull -> decrypt -> normalize -> deterministic merge -> encrypt -> push (retry on 409).
 */
export async function syncAppState(params: {
  app?: string;
  token: string;
  passphrase: string;
  localState: AppState;
  baseVersion?: number;
  baseUrl?: string;
  fetchImpl?: FetchLike;
  iterations?: number;
  maxConflictRetries?: number;
}): Promise<FullSyncResult> {
  const app = params.app ?? SYNC_APP_ID;
  const iterations = params.iterations ?? PBKDF2_ITERATIONS;
  const maxRetries = params.maxConflictRetries ?? 2;

  let workingState = params.localState;
  let resolvedConflict = false;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const pullRes = await syncApiGet({
      token: params.token,
      app,
      baseUrl: params.baseUrl,
      fetchImpl: params.fetchImpl,
    });
    if (!pullRes.ok) {
      return pullRes;
    }

    let nextBaseVersion = 0;
    if (!pullRes.notFound) {
      nextBaseVersion = pullRes.version;
      try {
        const decrypted = await decryptRemotePayload(
          pullRes.payload,
          params.passphrase,
          SYNC_SCHEMA_VERSION,
        );
        const remoteNormalized = normalizeAppState(decrypted.data);
        workingState = mergeAppState(workingState, remoteNormalized);
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudieron descifrar los datos remotos.',
        };
      }
    }

    let encryptedEnvelope: unknown;
    try {
      encryptedEnvelope = await encryptPayload(workingState, params.passphrase, {
        schemaVersion: SYNC_SCHEMA_VERSION,
        iterations,
      });
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo cifrar el estado local.',
      };
    }

    const putRes = await syncApiPut({
      token: params.token,
      app,
      schemaVersion: SYNC_SCHEMA_VERSION,
      payload: encryptedEnvelope,
      baseVersion: nextBaseVersion > 0 ? nextBaseVersion : undefined,
      baseUrl: params.baseUrl,
      fetchImpl: params.fetchImpl,
    });

    if (putRes.ok) {
      return {
        ok: true,
        state: workingState,
        version: putRes.version,
        resolvedConflict,
      };
    }

    if (putRes.conflict && attempt < maxRetries) {
      resolvedConflict = true;
      continue;
    }

    return putRes;
  }

  return {
    ok: false,
    error: 'No se pudo resolver el conflicto de sincronización tras reintentar.',
  };
}

function canReadScope(scopes: string[], appName: string): boolean {
  if (scopes.length === 0) return true;
  return scopes.includes(appName) || scopes.includes(`${appName}:ro`);
}

/**
 * Defensive read-only fetch for Leson (`shifts:ro`) and Kova (`ironlog:ro`).
 * Never throws; degrades silently when scope is absent, 404/403, offline, or schema changes.
 */
export async function pullExternalReadOnly(params: {
  token: string;
  passphrase: string;
  scopes: string[];
  baseUrl?: string;
  fetchImpl?: FetchLike;
}): Promise<{
  externalData: ExternalData;
  sources: { leson: ExternalSourceStatus; kova: ExternalSourceStatus };
}> {
  const result = createEmptyExternalData();
  const sources: { leson: ExternalSourceStatus; kova: ExternalSourceStatus } = {
    leson: 'skipped',
    kova: 'skipped',
  };

  const fetchSource = async (
    appName: 'shifts' | 'ironlog',
  ): Promise<{ status: ExternalSourceStatus; data?: unknown }> => {
    if (!canReadScope(params.scopes, appName)) {
      return { status: 'skipped' };
    }
    const res = await syncApiGet({
      token: params.token,
      app: appName,
      baseUrl: params.baseUrl,
      fetchImpl: params.fetchImpl,
    });
    if (!res.ok) {
      return { status: res.forbidden ? 'forbidden' : 'error' };
    }
    if (res.notFound) {
      return { status: 'not_found' };
    }
    try {
      const decrypted = await decryptRemotePayload(
        res.payload,
        params.passphrase,
      );
      return { status: 'ok', data: decrypted.data };
    } catch {
      return { status: 'error' };
    }
  };

  const [lesonRes, kovaRes] = await Promise.all([
    fetchSource('shifts'),
    fetchSource('ironlog'),
  ]);

  sources.leson = lesonRes.status;
  if (lesonRes.status === 'ok') {
    result.shifts = parseLesonPayload(lesonRes.data);
  }

  sources.kova = kovaRes.status;
  if (kovaRes.status === 'ok') {
    const parsed = parseKovaPayload(kovaRes.data);
    result.workouts = parsed.workouts;
    result.scheduledRoutineByWeekday = parsed.scheduledRoutineByWeekday;
  }

  if (sources.leson === 'ok' || sources.kova === 'ok') {
    result.updatedAt = Date.now();
  }

  return { externalData: result, sources };
}
