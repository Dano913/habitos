import {
  AlertCircle,
  Calendar,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  CloudOff,
  Moon,
  RefreshCw,
  Repeat,
  Settings,
  Sun,
} from 'lucide-react';
import { formatLongDate } from '../domain/dates.ts';
import type { ExternalShift } from '../domain/types.ts';
import type { SyncUiStatus } from '../state/useSyncController.ts';

export type NavTabId = 'today' | 'tasks' | 'habits' | 'week';

interface AppHeaderProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
  todayKey: string;
  todayShift: ExternalShift | null;
  theme: 'dark' | 'light';
  syncStatus: SyncUiStatus;
  onSyncClick: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{ id: NavTabId; label: string; Icon: typeof Calendar }> = [
  { id: 'today', label: 'Hoy', Icon: Calendar },
  { id: 'tasks', label: 'Tareas', Icon: CheckSquare },
  { id: 'habits', label: 'Hábitos', Icon: Repeat },
  { id: 'week', label: 'Semana', Icon: CalendarRange },
];

export function AppHeader({
  activeTab,
  onSelectTab,
  todayKey,
  todayShift,
  theme,
  syncStatus,
  onSyncClick,
  onToggleTheme,
  onOpenSettings,
}: AppHeaderProps) {
  const dateLabel = formatLongDate(todayKey);
  const subLabel = todayShift
    ? `${dateLabel} · ${todayShift.type} (${todayShift.startTime}–${todayShift.endTime})`
    : dateLabel;

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Sync…'
      : syncStatus === 'ok'
        ? 'Sync OK'
        : syncStatus === 'error'
          ? 'Error sync'
          : syncStatus === 'ready'
            ? 'Sincronizar'
            : 'Local';

  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 512 512" width="22" height="22">
                <circle
                  cx="256"
                  cy="256"
                  r="156"
                  fill="none"
                  stroke="#1e2632"
                  strokeWidth="38"
                />
                <path
                  d="M 256 100 A 156 156 0 1 1 121 334"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="38"
                  strokeLinecap="round"
                />
                <path
                  d="M 182 260 L 234 312 L 342 192"
                  fill="none"
                  stroke="#57dfb1"
                  strokeWidth="44"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="brand-text">
              <div className="brand-title">Cadence</div>
              <div className="brand-sub">{subLabel}</div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Navegación principal">
            {NAV_ITEMS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className="nav-tab"
                aria-current={activeTab === id ? 'page' : undefined}
                onClick={() => onSelectTab(id)}
              >
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={onSyncClick}
              disabled={syncStatus === 'syncing'}
              title="Estado de sincronización Personal OS"
            >
              {syncStatus === 'ok' ? (
                <CheckCircle2 size={14} strokeWidth={1.9} aria-hidden="true" />
              ) : syncStatus === 'error' ? (
                <AlertCircle size={14} strokeWidth={1.9} aria-hidden="true" />
              ) : syncStatus === 'local' ? (
                <CloudOff size={14} strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />
              )}
              <span>{syncLabel}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}
            >
              {theme === 'dark' ? (
                <Sun size={17} strokeWidth={1.7} aria-hidden="true" />
              ) : (
                <Moon size={17} strokeWidth={1.7} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={onOpenSettings}
              aria-label="Abrir ajustes"
              title="Ajustes"
            >
              <Settings size={17} strokeWidth={1.7} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Navegación móvil">
        {NAV_ITEMS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className="mobile-nav-btn"
            aria-current={activeTab === id ? 'page' : undefined}
            onClick={() => onSelectTab(id)}
          >
            <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </>
  );
}
