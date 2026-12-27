import { useCallback, useState } from 'react';
import type { AppState, ExternalData } from '../domain/types.ts';
import {
  pairSyncDevice,
  pullExternalReadOnly,
  syncAppState,
  type ExternalSourceStatus,
} from '../sync/client.ts';
import {
  clearSessionSecrets,
  loadSyncMeta,
  readSessionSecrets,
  saveSyncMeta,
  writeSessionSecrets,
  type SyncMeta,
} from '../sync/storage.ts';

export type SyncUiStatus = 'local' | 'ready' | 'syncing' | 'ok' | 'error';

interface UseSyncControllerOptions {
  state: AppState;
  replaceState: (next: AppState) => void;
  replaceExternalData: (next: ExternalData) => void;
  notify: (message: string) => void;
}

export function useSyncController({
  state,
  replaceState,
  replaceExternalData,
  notify,
}: UseSyncControllerOptions) {
  const [meta, setMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [secrets, setSecrets] = useState(() => readSessionSecrets());
  const [status, setStatus] = useState<SyncUiStatus>(() =>
    readSessionSecrets().token ? 'ready' : 'local',
  );
  const [error, setError] = useState<string | null>(null);
  const [sources, setSources] = useState<{
    leson: ExternalSourceStatus;
    kova: ExternalSourceStatus;
  }>({ leson: 'skipped', kova: 'skipped' });

  const updateMeta = useCallback((updater: (prev: SyncMeta) => SyncMeta) => {
    setMeta((prev) => {
      const next = updater(prev);
      saveSyncMeta(next);
      return next;
    });
  }, []);

  const setBaseUrl = useCallback(
    (baseUrl: string) => {
      updateMeta((prev) => ({ ...prev, baseUrl }));
    },
    [updateMeta],
  );

  const setPassphrase = useCallback((passphrase: string) => {
    writeSessionSecrets({ passphrase });
    setSecrets((prev) => ({ ...prev, passphrase }));
    setError(null);
  }, []);

  const pair = useCallback(
    async (code: string, deviceName: string): Promise<boolean> => {
      setError(null);
      setStatus('syncing');
      const res = await pairSyncDevice({
        code,
        deviceName,
        baseUrl: meta.baseUrl,
      });
      if (!res.ok) {
        setStatus(secrets.token ? 'error' : 'local');
        setError(res.error);
        return false;
      }

      writeSessionSecrets({ token: res.token });
      setSecrets((prev) => ({ ...prev, token: res.token }));
      updateMeta((prev) => ({
        ...prev,
        deviceId: res.deviceId,
        deviceName: res.deviceName,
        scopes: res.scopes,
      }));
      setStatus('ready');
      notify(`Dispositivo emparejado (${res.deviceName})`);
      return true;
    },
    [meta.baseUrl, secrets.token, updateMeta, notify],
  );

  const syncNow = useCallback(async (): Promise<boolean> => {
    const currentSecrets = readSessionSecrets();
    if (!currentSecrets.token.trim()) {
      setError('Empareja este dispositivo antes de sincronizar.');
      setStatus('local');
      return false;
    }
    if (!currentSecrets.passphrase.trim()) {
      setError('Introduce tu frase de cifrado de Personal OS.');
      setStatus('error');
      return false;
    }

    setError(null);
    setStatus('syncing');

    const res = await syncAppState({
      token: currentSecrets.token,
      passphrase: currentSecrets.passphrase,
      localState: state,
      baseVersion: meta.lastVersion,
      baseUrl: meta.baseUrl,
    });

    if (!res.ok) {
      if (res.unauthorized) {
        clearSessionSecrets();
        setSecrets({ token: '', passphrase: '' });
      }
      setStatus('error');
      setError(res.error);
      return false;
    }

    replaceState(res.state);
    updateMeta((prev) => ({
      ...prev,
      lastVersion: res.version,
      lastSyncAt: Date.now(),
    }));

    // Pull external read-only data (Leson + Kova) defensively; never breaks main sync
    const external = await pullExternalReadOnly({
      token: currentSecrets.token,
      passphrase: currentSecrets.passphrase,
      scopes: meta.scopes,
      baseUrl: meta.baseUrl,
    });
    setSources(external.sources);
    if (external.sources.leson === 'ok' || external.sources.kova === 'ok') {
      replaceExternalData(external.externalData);
    }

    setStatus('ok');
    notify(
      res.resolvedConflict
        ? `Sincronizado (v${res.version}, conflicto resuelto)`
        : `Sincronizado (v${res.version})`,
    );
    return true;
  }, [
    state,
    meta.lastVersion,
    meta.baseUrl,
    meta.scopes,
    replaceState,
    replaceExternalData,
    updateMeta,
    notify,
  ]);

  const disconnect = useCallback(() => {
    clearSessionSecrets();
    setSecrets({ token: '', passphrase: '' });
    setStatus('local');
    setError(null);
    setSources({ leson: 'skipped', kova: 'skipped' });
    notify('Sesión de sincronización cerrada');
  }, [notify]);

  return {
    meta,
    paired: Boolean(secrets.token),
    passphrase: secrets.passphrase,
    status,
    error,
    sources,
    setBaseUrl,
    setPassphrase,
    pair,
    syncNow,
    disconnect,
  };
}

export type SyncController = ReturnType<typeof useSyncController>;
