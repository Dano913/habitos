export const SYNC_ENVELOPE_FORMAT = 'pos-sync';
export const SYNC_ENVELOPE_VERSION = 1;
export const SYNC_SCHEMA_VERSION = 1;
export const PBKDF2_ITERATIONS = 210_000;

export interface SyncEnvelope {
  format: typeof SYNC_ENVELOPE_FORMAT;
  v: typeof SYNC_ENVELOPE_VERSION;
  schemaVersion: number;
  alg: 'AES-GCM';
  kdf: {
    name: 'PBKDF2';
    hash: 'SHA-256';
    iterations: number;
    salt: string;
  };
  iv: string;
  data: string;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function assertPassphrase(passphrase: string): void {
  if (!passphrase || !passphrase.trim()) {
    throw new Error('La frase de cifrado no puede estar vacía.');
  }
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function isSyncEnvelope(value: unknown): value is SyncEnvelope {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  if (
    obj.format !== SYNC_ENVELOPE_FORMAT ||
    obj.v !== SYNC_ENVELOPE_VERSION ||
    obj.alg !== 'AES-GCM' ||
    typeof obj.schemaVersion !== 'number' ||
    typeof obj.iv !== 'string' ||
    typeof obj.data !== 'string' ||
    !obj.kdf ||
    typeof obj.kdf !== 'object'
  ) {
    return false;
  }
  const kdf = obj.kdf as Record<string, unknown>;
  return (
    kdf.name === 'PBKDF2' &&
    kdf.hash === 'SHA-256' &&
    typeof kdf.iterations === 'number' &&
    typeof kdf.salt === 'string'
  );
}

export async function encryptPayload(
  value: unknown,
  passphrase: string,
  options?: { schemaVersion?: number; iterations?: number },
): Promise<SyncEnvelope> {
  assertPassphrase(passphrase);
  const schemaVersion = options?.schemaVersion ?? SYNC_SCHEMA_VERSION;
  const iterations = options?.iterations ?? PBKDF2_ITERATIONS;

  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const key = await deriveAesKey(passphrase, salt, iterations);
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext,
  );

  return {
    format: SYNC_ENVELOPE_FORMAT,
    v: SYNC_ENVELOPE_VERSION,
    schemaVersion,
    alg: 'AES-GCM',
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt: bytesToBase64(salt),
    },
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptEnvelope(
  envelope: unknown,
  passphrase: string,
  expectedSchemaVersion?: number,
): Promise<unknown> {
  assertPassphrase(passphrase);
  if (!isSyncEnvelope(envelope)) {
    throw new Error('Sobre cifrado no válido.');
  }
  if (
    expectedSchemaVersion !== undefined &&
    envelope.schemaVersion !== expectedSchemaVersion
  ) {
    throw new Error(
      `Versión de esquema no soportada: ${String(envelope.schemaVersion)}.`,
    );
  }
  const { iterations, salt } = envelope.kdf;
  if (
    !Number.isInteger(iterations) ||
    iterations < 10_000 ||
    iterations > 2_000_000
  ) {
    throw new Error('Parámetros KDF no válidos.');
  }
  try {
    const key = await deriveAesKey(passphrase, base64ToBytes(salt), iterations);
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) },
      key,
      base64ToBytes(envelope.data),
    );
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new Error('Frase de cifrado incorrecta o datos corruptos.');
  }
}

export async function decryptRemotePayload(
  payload: unknown,
  passphrase: string,
  expectedSchemaVersion?: number,
): Promise<{ data: unknown; encrypted: boolean }> {
  if (isSyncEnvelope(payload)) {
    if (!passphrase || !passphrase.trim()) {
      throw new Error(
        'Falta la frase de cifrado para descifrar los datos remotos.',
      );
    }
    const data = await decryptEnvelope(
      payload,
      passphrase,
      expectedSchemaVersion,
    );
    return { data, encrypted: true };
  }
  return { data: payload, encrypted: false };
}
