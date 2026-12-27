import { describe, expect, it } from 'vitest';
import {
  SYNC_ENVELOPE_FORMAT,
  decryptEnvelope,
  decryptRemotePayload,
  encryptPayload,
  isSyncEnvelope,
} from '../crypto.ts';

// Lower iterations in unit tests for fast deterministic execution
const TEST_ITERS = 10_000;

describe('pos-sync WebCrypto AES-GCM + PBKDF2-SHA256', () => {
  it('encrypts and decrypts payloads with random salt/iv per envelope', async () => {
    const payload = { schemaVersion: 1, tasks: [{ id: 't1', title: 'Estudiar' }] };
    const env1 = await encryptPayload(payload, 'mi-frase-secreta', {
      iterations: TEST_ITERS,
    });
    const env2 = await encryptPayload(payload, 'mi-frase-secreta', {
      iterations: TEST_ITERS,
    });

    expect(isSyncEnvelope(env1)).toBe(true);
    expect(env1.format).toBe(SYNC_ENVELOPE_FORMAT);
    expect(env1.alg).toBe('AES-GCM');
    expect(env1.kdf.name).toBe('PBKDF2');
    expect(env1.kdf.hash).toBe('SHA-256');
    expect(env1.iv).not.toBe(env2.iv);
    expect(env1.kdf.salt).not.toBe(env2.kdf.salt);

    const decrypted = await decryptEnvelope(env1, 'mi-frase-secreta', 1);
    expect(decrypted).toEqual(payload);
  });

  it('rejects wrong passphrase, tampered ciphertext, empty passphrase, and invalid KDF bounds', async () => {
    const env = await encryptPayload({ ok: true }, 'clave-correcta', {
      iterations: TEST_ITERS,
    });

    await expect(decryptEnvelope(env, 'clave-incorrecta', 1)).rejects.toThrow();
    await expect(encryptPayload({ ok: true }, '   ')).rejects.toThrow();

    const tampered = { ...env, data: `A${env.data.slice(1)}` };
    await expect(decryptEnvelope(tampered, 'clave-correcta', 1)).rejects.toThrow();

    const lowIters = {
      ...env,
      kdf: { ...env.kdf, iterations: 100 },
    };
    await expect(decryptEnvelope(lowIters, 'clave-correcta', 1)).rejects.toThrow();
  });

  it('supports decrypting external read-only envelopes with different schemaVersion (e.g. Kova v2)', async () => {
    const kovaData = {
      schemaVersion: 2,
      sessions: [{ id: 's1', date: '2026-12-27', routineName: 'Torso A' }],
    };
    const env = await encryptPayload(kovaData, 'frase-compartida', {
      schemaVersion: 2,
      iterations: TEST_ITERS,
    });

    // Strict check for schemaVersion 1 rejects it
    await expect(decryptEnvelope(env, 'frase-compartida', 1)).rejects.toThrow();

    // Without expectedSchemaVersion (read-only external pull) succeeds
    const res = await decryptRemotePayload(env, 'frase-compartida');
    expect(res.encrypted).toBe(true);
    expect(res.data).toEqual(kovaData);
  });
});
