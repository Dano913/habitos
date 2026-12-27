import { describe, expect, it } from 'vitest';
import { createDefaultAppState } from '../../domain/storage.ts';
import { createTask } from '../../domain/tasks.ts';
import {
  pairSyncDevice,
  pullExternalReadOnly,
  syncAppState,
  type FetchLike,
} from '../client.ts';
import { encryptPayload } from '../crypto.ts';

const TEST_ITERS = 10_000;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Personal OS Sync HTTP client', () => {
  it('pairs a device with POST /auth/pair and handles 401/429 gracefully', async () => {
    const okFetch: FetchLike = async (url, init) => {
      expect(String(url)).toBe('https://sync.test/auth/pair');
      expect(init?.method).toBe('POST');
      return jsonResponse(200, {
        ok: true,
        deviceId: 'dev_123',
        deviceName: 'PC Daniel',
        scopes: ['habitos', 'shifts:ro', 'ironlog:ro'],
        token: 'tok_secret_256',
      });
    };

    const paired = await pairSyncDevice({
      code: 'ABCD-EFGH-JKLM',
      deviceName: 'PC Daniel',
      baseUrl: 'https://sync.test',
      fetchImpl: okFetch,
    });
    expect(paired.ok).toBe(true);
    if (paired.ok) {
      expect(paired.token).toBe('tok_secret_256');
      expect(paired.scopes).toEqual(['habitos', 'shifts:ro', 'ironlog:ro']);
    }

    const rateLimited = await pairSyncDevice({
      code: 'XXXX-XXXX-XXXX',
      baseUrl: 'https://sync.test',
      fetchImpl: async () => jsonResponse(429, { error: 'rate_limited' }),
    });
    expect(rateLimited.ok).toBe(false);
    if (!rateLimited.ok) {
      expect(rateLimited.rateLimited).toBe(true);
    }
  });

  it('resolves 409 Conflict automatically with re-pull, deterministic merge, and retry', async () => {
    const passphrase = 'frase-sync-personal-os';
    const localState = createDefaultAppState(2000);
    localState.tasks = [createTask({ title: 'Tarea local' }, 2000, 't_local')];

    const remoteV1 = createDefaultAppState(1500);
    remoteV1.tasks = [createTask({ title: 'Tarea remota v1' }, 1500, 't_r1')];

    const remoteV2 = createDefaultAppState(2500);
    remoteV2.tasks = [
      ...remoteV1.tasks,
      createTask({ title: 'Tarea concurrente v2' }, 2500, 't_r2'),
    ];

    const envV1 = await encryptPayload(remoteV1, passphrase, {
      iterations: TEST_ITERS,
    });
    const envV2 = await encryptPayload(remoteV2, passphrase, {
      iterations: TEST_ITERS,
    });

    let getCount = 0;
    let putCount = 0;

    const conflictFetch: FetchLike = async (_url, init) => {
      if (init?.method === 'GET') {
        getCount += 1;
        return jsonResponse(200, {
          app: 'habitos',
          version: getCount === 1 ? 1 : 2,
          schemaVersion: 1,
          payload: getCount === 1 ? envV1 : envV2,
        });
      }
      if (init?.method === 'PUT') {
        putCount += 1;
        const body = JSON.parse(String(init.body)) as { baseVersion?: number };
        if (putCount === 1) {
          expect(body.baseVersion).toBe(1);
          return jsonResponse(409, { error: 'conflict', currentVersion: 2 });
        }
        expect(body.baseVersion).toBe(2);
        return jsonResponse(200, { ok: true, app: 'habitos', version: 3 });
      }
      return jsonResponse(500, {});
    };

    const result = await syncAppState({
      token: 'tok_abc',
      passphrase,
      localState,
      baseUrl: 'https://sync.test',
      fetchImpl: conflictFetch,
      iterations: TEST_ITERS,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.resolvedConflict).toBe(true);
      expect(result.version).toBe(3);
      expect(result.state.tasks.map((t) => t.id)).toEqual([
        't_local',
        't_r1',
        't_r2',
      ]);
    }
    expect(getCount).toBe(2);
    expect(putCount).toBe(2);
  });

  it('merges legacy v1 habitos remote payload without losing habits/checkins', async () => {
    const passphrase = 'frase-sync-personal-os';
    const legacyV1 = {
      schemaVersion: 1,
      habits: [
        {
          id: 'h_legacy',
          name: 'Leer 20 min',
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      checkins: { h_legacy: ['2026-12-26'] },
    };
    const envLegacy = await encryptPayload(legacyV1, passphrase, {
      iterations: TEST_ITERS,
    });

    const mockFetch: FetchLike = async (_url, init) => {
      if (init?.method === 'GET') {
        return jsonResponse(200, {
          app: 'habitos',
          version: 4,
          schemaVersion: 1,
          payload: envLegacy,
        });
      }
      return jsonResponse(200, { ok: true, app: 'habitos', version: 5 });
    };

    const res = await syncAppState({
      token: 'tok_abc',
      passphrase,
      localState: createDefaultAppState(2000),
      baseUrl: 'https://sync.test',
      fetchImpl: mockFetch,
      iterations: TEST_ITERS,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.habits.map((h) => h.id)).toEqual(['h_legacy']);
      expect(res.state.checkins.h_legacy).toEqual(['2026-12-26']);
    }
  });

  it('pulls shifts:ro (v1) and ironlog:ro (v2) defensively and degrades silently on 403/network', async () => {
    const passphrase = 'frase-compartida';
    const shiftsEnv = await encryptPayload(
      {
        schemaVersion: 1,
        shifts: [
          {
            date: '2026-12-27',
            startTime: '14:00',
            endTime: '22:00',
            type: 'Tarde',
          },
        ],
      },
      passphrase,
      { schemaVersion: 1, iterations: TEST_ITERS },
    );
    const kovaEnv = await encryptPayload(
      {
        schemaVersion: 2,
        sessions: [
          {
            id: 'w1',
            date: '2026-12-27',
            routineName: 'Torso A',
            elapsedSec: 3120,
          },
        ],
      },
      passphrase,
      { schemaVersion: 2, iterations: TEST_ITERS },
    );

    const okFetch: FetchLike = async (url) => {
      const u = String(url);
      if (u.endsWith('/sync/shifts')) {
        return jsonResponse(200, {
          app: 'shifts',
          version: 2,
          schemaVersion: 1,
          payload: shiftsEnv,
        });
      }
      if (u.endsWith('/sync/ironlog')) {
        return jsonResponse(200, {
          app: 'ironlog',
          version: 7,
          schemaVersion: 2,
          payload: kovaEnv,
        });
      }
      return jsonResponse(404, {});
    };

    const res = await pullExternalReadOnly({
      token: 'tok_abc',
      passphrase,
      scopes: ['habitos', 'shifts:ro', 'ironlog:ro'],
      baseUrl: 'https://sync.test',
      fetchImpl: okFetch,
    });

    expect(res.sources).toEqual({ leson: 'ok', kova: 'ok' });
    expect(res.externalData.shifts).toHaveLength(1);
    expect(res.externalData.workouts).toHaveLength(1);

    // Silent degradation when forbidden or offline
    const degraded = await pullExternalReadOnly({
      token: 'tok_abc',
      passphrase,
      scopes: ['habitos', 'shifts:ro', 'ironlog:ro'],
      baseUrl: 'https://sync.test',
      fetchImpl: async (url) => {
        if (String(url).endsWith('/sync/shifts')) {
          return jsonResponse(403, { error: 'forbidden' });
        }
        throw new Error('network down');
      },
    });
    expect(degraded.sources).toEqual({ leson: 'forbidden', kova: 'error' });
    expect(degraded.externalData.shifts).toEqual([]);
    expect(degraded.externalData.workouts).toEqual([]);
  });
});
