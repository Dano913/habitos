import { useState, type FormEvent } from 'react';
import { Link2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import type { SyncController } from '../state/useSyncController.ts';
import type { ExternalSourceStatus } from '../sync/client.ts';

interface SyncSectionProps {
  sync: SyncController;
}

function sourceLabel(status: ExternalSourceStatus): {
  text: string;
  tone: 'success' | 'neutral' | 'warning';
} {
  if (status === 'ok') return { text: 'OK', tone: 'success' };
  if (status === 'forbidden') return { text: 'Sin scope', tone: 'neutral' };
  if (status === 'not_found') return { text: 'Sin datos', tone: 'neutral' };
  if (status === 'error') return { text: 'No disponible', tone: 'warning' };
  return { text: 'Pendiente', tone: 'neutral' };
}

export function SyncSection({ sync }: SyncSectionProps) {
  const [pairCode, setPairCode] = useState('');
  const [deviceName, setDeviceName] = useState(
    sync.meta.deviceName || 'Navegador Personal OS',
  );

  const handlePair = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await sync.pair(pairCode, deviceName);
    if (ok) setPairCode('');
  };

  const lesonBadge = sourceLabel(sync.sources.leson);
  const kovaBadge = sourceLabel(sync.sources.kova);

  return (
    <section className="panel stack">
      <div className="panel-head" style={{ marginBottom: 0 }}>
        <h3 className="panel-title">
          <ShieldCheck size={16} strokeWidth={1.8} aria-hidden="true" />
          <span>Sincronización Personal OS</span>
        </h3>
        <span
          className={`badge ${
            sync.status === 'ok'
              ? 'badge-success'
              : sync.status === 'error'
                ? 'badge-danger'
                : sync.paired
                  ? 'badge-info'
                  : 'badge-neutral'
          }`}
        >
          {sync.status === 'syncing'
            ? 'Sincronizando…'
            : sync.status === 'ok'
              ? `v${sync.meta.lastVersion}`
              : sync.paired
                ? 'Emparejado'
                : 'Solo local'}
        </span>
      </div>

      <p className="view-subtitle" style={{ margin: 0 }}>
        Cifrado extremo a extremo (AES-GCM 256). El token y la frase solo viven en{' '}
        <code>sessionStorage</code> y se borran al cerrar la pestaña.
      </p>

      {sync.error && (
        <div className="form-error" role="alert">
          {sync.error}
        </div>
      )}

      <div className="field">
        <label htmlFor="sync-base-url" className="field-label">
          Servicio de sincronización
        </label>
        <input
          id="sync-base-url"
          className="input"
          type="url"
          value={sync.meta.baseUrl}
          onChange={(e) => sync.setBaseUrl(e.target.value)}
          placeholder="https://cachyos-dano.taildff672.ts.net:11443"
        />
      </div>

      {!sync.paired ? (
        <form className="stack" onSubmit={handlePair}>
          <div className="field">
            <label htmlFor="sync-pair-code" className="field-label">
              Código de emparejamiento (1 uso)
            </label>
            <input
              id="sync-pair-code"
              className="input tabular"
              type="text"
              autoComplete="off"
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
            />
          </div>

          <div className="field">
            <label htmlFor="sync-device-name" className="field-label">
              Nombre de dispositivo
            </label>
            <input
              id="sync-device-name"
              className="input"
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={sync.status === 'syncing' || !pairCode.trim()}
          >
            <Link2 size={15} aria-hidden="true" />
            <span>Emparejar dispositivo</span>
          </button>

          <p className="row-meta" style={{ margin: 0 }}>
            CLI:{' '}
            <code>
              ./pos sync pair --device &quot;PC&quot; --scope habitos --scope
              shifts:ro --scope ironlog:ro
            </code>
          </p>
        </form>
      ) : (
        <div className="stack">
          <div className="row-meta" style={{ margin: 0 }}>
            <span>Dispositivo: {sync.meta.deviceName || 'Conectado'}</span>
            {sync.meta.scopes.length > 0 && (
              <span>· Scopes: {sync.meta.scopes.join(', ')}</span>
            )}
          </div>

          <div className="field">
            <label htmlFor="sync-passphrase" className="field-label">
              Frase de cifrado (solo sesión actual)
            </label>
            <input
              id="sync-passphrase"
              className="input"
              type="password"
              autoComplete="current-password"
              value={sync.passphrase}
              onChange={(e) => sync.setPassphrase(e.target.value)}
              placeholder="Misma frase que Leson / Kova"
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={sync.status === 'syncing' || !sync.passphrase.trim()}
              onClick={() => {
                void sync.syncNow();
              }}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>
                {sync.status === 'syncing'
                  ? 'Sincronizando…'
                  : 'Sincronizar ahora'}
              </span>
            </button>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={sync.disconnect}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px',
              alignItems: 'center',
            }}
          >
            <span className={`badge badge-${lesonBadge.tone}`}>
              Leson (shifts:ro): {lesonBadge.text}
            </span>
            <span className={`badge badge-${kovaBadge.tone}`}>
              Kova (ironlog:ro): {kovaBadge.text}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
