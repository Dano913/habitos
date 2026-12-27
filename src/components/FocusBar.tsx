import { useEffect } from 'react';
import { Check, Coffee, Pause, Play, RotateCcw, X } from 'lucide-react';
import { formatSecondsTimer } from '../domain/dates.ts';
import { getPresetDurationsSec, type FocusTarget } from '../domain/focus.ts';
import { CONTEXT_META, type AppSettings, type FocusMode, type FocusSession } from '../domain/types.ts';
import { useFocusTimer } from '../state/useFocusTimer.ts';

export interface FocusTargetRequest {
  seq: number;
  target: FocusTarget;
}

interface FocusBarProps {
  settings: Pick<AppSettings, 'pomodoroWorkMin' | 'pomodoroBreakMin' | 'soundEnabled'>;
  todayFocusMinutes: number;
  pendingTarget: FocusTargetRequest | null;
  onSessionComplete: (session: FocusSession) => void;
}

const MODES: Array<{ id: FocusMode; title: string }> = [
  { id: 'pomodoro', title: 'Pomodoro' },
  { id: 'deep', title: 'Profundo 50/10' },
  { id: 'custom', title: 'Libre 15m' },
];

export function FocusBar({
  settings,
  todayFocusMinutes,
  pendingTarget,
  onSessionComplete,
}: FocusBarProps) {
  const {
    timer,
    remainingSec,
    customMin,
    toggleRun,
    reset,
    selectMode,
    togglePhase,
    loadTarget,
    clearTarget,
    finishEarly,
  } = useFocusTimer({ settings, onSessionComplete });

  useEffect(() => {
    if (!pendingTarget) return;
    loadTarget(pendingTarget.target, false);
  }, [pendingTarget, loadTarget]);

  const preset = getPresetDurationsSec(timer.mode, settings, customMin);
  const ctxMeta = CONTEXT_META[timer.context];
  const hasLinkedTarget = Boolean(timer.taskId || timer.habitId);
  const hasElapsed = remainingSec < timer.targetDurationSec;

  const cycleMode = () => {
    if (timer.running) return;
    const idx = MODES.findIndex((m) => m.id === timer.mode);
    const next = MODES[(idx + 1) % MODES.length] ?? MODES[0];
    if (next) selectMode(next.id);
  };

  return (
    <section className="focus-bar" aria-label="Temporizador de concentración">
      <div className="focus-bar-inner">
        <div className="focus-left">
          <div
            className={`focus-timer${timer.phase === 'break' ? ' is-break' : ''}`}
            aria-live="off"
          >
            {formatSecondsTimer(remainingSec)}
          </div>
          <div className="focus-meta">
            <div className="focus-label">
              <span>{timer.label}</span>
              {timer.phase === 'break' && (
                <span className="badge badge-success">Descanso</span>
              )}
              {hasLinkedTarget && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={clearTarget}
                  aria-label="Desvincular foco actual"
                  title="Desvincular"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="focus-sub">
              {preset.label} · {ctxMeta.label} · {todayFocusMinutes} min enfocados hoy
            </div>
          </div>
        </div>

        <div className="focus-controls">
          <button
            type="button"
            className="btn btn-sm"
            onClick={cycleMode}
            disabled={timer.running}
            title="Cambiar preset (Pomodoro / 50-10 / Libre)"
          >
            {preset.label}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={togglePhase}
            disabled={timer.running}
            title={timer.phase === 'work' ? 'Cambiar a descanso' : 'Cambiar a foco'}
            aria-label={timer.phase === 'work' ? 'Cambiar a descanso' : 'Cambiar a foco'}
          >
            <Coffee size={15} strokeWidth={1.7} aria-hidden="true" />
          </button>

          {hasElapsed && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={reset}
              title="Reiniciar temporizador"
              aria-label="Reiniciar temporizador"
            >
              <RotateCcw size={15} strokeWidth={1.7} aria-hidden="true" />
            </button>
          )}

          {hasElapsed && timer.phase === 'work' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={finishEarly}
              title="Guardar minutos registrados hasta ahora"
            >
              <Check size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Registrar</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={toggleRun}
          >
            {timer.running ? (
              <>
                <Pause size={14} strokeWidth={1.9} aria-hidden="true" />
                <span>Pausar</span>
              </>
            ) : (
              <>
                <Play size={14} strokeWidth={1.9} aria-hidden="true" />
                <span>{hasElapsed ? 'Reanudar' : 'Iniciar foco'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
