import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Bell, Download, Upload, X } from 'lucide-react';
import type { AppSettings, TodayViewMode } from '../domain/types.ts';
import type { SyncController } from '../state/useSyncController.ts';
import { SyncSection } from './SyncSection.tsx';

interface SettingsDrawerProps {
  settings: AppSettings;
  sync: SyncController;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJson: () => string;
  onImportJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  onClose: () => void;
}

export function SettingsDrawer({
  settings,
  sync,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onClose,
}: SettingsDrawerProps) {
  const [importError, setImportError] = useState<string | null>(null);
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDownloadBackup = () => {
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const text = await file.text();
    const result = onImportJson(text);
    if (!result.ok) {
      setImportError(result.error);
    }
    e.target.value = '';
  };

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="modal-head">
          <h2 id="settings-title" className="modal-title">
            Ajustes
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar ajustes"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <section className="panel stack">
          <h3 className="panel-title">Apariencia y vista «Hoy»</h3>

          <div className="field">
            <span className="field-label">Tema</span>
            <div className="segmented">
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={settings.theme === 'dark'}
                onClick={() => onUpdateSettings({ theme: 'dark' })}
              >
                Oscuro
              </button>
              <button
                type="button"
                className="segmented-btn"
                aria-pressed={settings.theme === 'light'}
                onClick={() => onUpdateSettings({ theme: 'light' })}
              >
                Claro
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="settings-today-mode" className="field-label">
              Modo predeterminado de «Hoy»
            </label>
            <select
              id="settings-today-mode"
              className="select"
              value={settings.todayViewMode}
              onChange={(e) =>
                onUpdateSettings({
                  todayViewMode: e.target.value as TodayViewMode,
                })
              }
            >
              <option value="command">A · Centro de mando (2 columnas)</option>
              <option value="timeline">B · Timeline horario</option>
            </select>
          </div>
        </section>

        <section className="panel stack">
          <h3 className="panel-title">Temporizador Pomodoro</h3>

          <div className="field-row">
            <div className="field">
              <label htmlFor="pomo-work" className="field-label">
                Foco (min)
              </label>
              <input
                id="pomo-work"
                className="input"
                type="number"
                min={5}
                max={90}
                value={settings.pomodoroWorkMin}
                onChange={(e) =>
                  onUpdateSettings({
                    pomodoroWorkMin: Math.max(
                      5,
                      Math.min(90, Number(e.target.value) || 25),
                    ),
                  })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="pomo-break" className="field-label">
                Descanso (min)
              </label>
              <input
                id="pomo-break"
                className="input"
                type="number"
                min={1}
                max={30}
                value={settings.pomodoroBreakMin}
                onChange={(e) =>
                  onUpdateSettings({
                    pomodoroBreakMin: Math.max(
                      1,
                      Math.min(30, Number(e.target.value) || 5),
                    ),
                  })
                }
              />
            </div>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) =>
                onUpdateSettings({ soundEnabled: e.target.checked })
              }
            />
            <span>Sonido discreto al completar bloque de foco</span>
          </label>

          {notifStatus !== 'unsupported' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span className="row-meta" style={{ margin: 0 }}>
                Avisos en sesión:{' '}
                {notifStatus === 'granted'
                  ? 'Activos'
                  : notifStatus === 'denied'
                    ? 'Bloqueados'
                    : 'Sin permiso'}
              </span>
              {notifStatus === 'default' && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleRequestNotifications}
                >
                  <Bell size={14} aria-hidden="true" />
                  <span>Activar</span>
                </button>
              )}
            </div>
          )}
        </section>

        <SyncSection sync={sync} />

        <section className="panel stack">
          <h3 className="panel-title">Copia local (JSON)</h3>
          <p className="view-subtitle" style={{ margin: 0 }}>
            Exporta o restaura tus tareas, hábitos, bloques y sesiones de foco
            en un archivo JSON local.
          </p>

          {importError && (
            <div className="form-error" role="alert">
              {importError}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              className="btn"
              onClick={handleDownloadBackup}
            >
              <Download size={15} aria-hidden="true" />
              <span>Exportar JSON</span>
            </button>

            <button
              type="button"
              className="btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} aria-hidden="true" />
              <span>Importar JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Seleccionar archivo JSON de respaldo"
              onChange={handleFileImport}
            />
          </div>
        </section>
      </aside>
    </div>
  );
}
