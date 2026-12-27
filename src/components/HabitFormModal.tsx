import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { CreateHabitInput, UpdateHabitPatch } from '../domain/habits.ts';
import {
  CONTEXT_IDS,
  CONTEXT_META,
  type ContextId,
  type HabitFrequency,
  type HabitItem,
} from '../domain/types.ts';

interface HabitFormModalProps {
  initialHabit?: HabitItem | null;
  onClose: () => void;
  onCreate: (input: CreateHabitInput) => void;
  onUpdate: (habitId: string, patch: UpdateHabitPatch) => void;
}

export function HabitFormModal({
  initialHabit,
  onClose,
  onCreate,
  onUpdate,
}: HabitFormModalProps) {
  const [name, setName] = useState(initialHabit?.name ?? '');
  const [context, setContext] = useState<ContextId>(
    initialHabit?.context ?? 'personal',
  );
  const [freqType, setFreqType] = useState<'daily' | 'weekly'>(
    initialHabit?.frequency.type ?? 'daily',
  );
  const [targetDays, setTargetDays] = useState<number>(
    initialHabit?.frequency.type === 'weekly'
      ? initialHabit.frequency.targetDays
      : 4,
  );
  const [reminderTime, setReminderTime] = useState(
    initialHabit?.reminderTime ?? '',
  );
  const [linkKova, setLinkKova] = useState(
    initialHabit?.autoSource === 'kova_session',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Escribe un nombre para el hábito.');
      return;
    }

    const frequency: HabitFrequency =
      freqType === 'daily'
        ? { type: 'daily' }
        : { type: 'weekly', targetDays };

    const payload = {
      name: cleanName,
      context,
      frequency,
      reminderTime: reminderTime.trim() || undefined,
      autoSource: linkKova ? ('kova_session' as const) : null,
    };

    if (initialHabit) {
      onUpdate(initialHabit.id, payload);
    } else {
      onCreate(payload);
    }
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-modal-title"
      >
        <div className="modal-head">
          <h2 id="habit-modal-title" className="modal-title">
            {initialHabit ? 'Editar hábito' : 'Nuevo hábito'}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar diálogo"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="stack" onSubmit={handleSubmit}>
          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="field">
            <label htmlFor="habit-name" className="field-label">Nombre</label>
            <input
              id="habit-name"
              className="input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Ej. Estudiar 45 min sin distracciones"
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="habit-context" className="field-label">Contexto</label>
              <select
                id="habit-context"
                className="select"
                value={context}
                onChange={(e) => setContext(e.target.value as ContextId)}
              >
                {CONTEXT_IDS.map((cid) => (
                  <option key={cid} value={cid}>
                    {CONTEXT_META[cid].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="habit-freq" className="field-label">Frecuencia</label>
              <select
                id="habit-freq"
                className="select"
                value={freqType}
                onChange={(e) => setFreqType(e.target.value as 'daily' | 'weekly')}
              >
                <option value="daily">Diario (todos los días)</option>
                <option value="weekly">Semanal (N días / semana)</option>
              </select>
            </div>
          </div>

          {freqType === 'weekly' && (
            <div className="field">
              <label htmlFor="habit-target" className="field-label">
                Objetivo semanal ({targetDays} días / semana)
              </label>
              <input
                id="habit-target"
                className="input"
                type="number"
                min={1}
                max={7}
                value={targetDays}
                onChange={(e) =>
                  setTargetDays(Math.max(1, Math.min(7, Number(e.target.value) || 1)))
                }
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="habit-reminder" className="field-label">
              Recordatorio en sesión (HH:MM, opcional)
            </label>
            <input
              id="habit-reminder"
              className="input"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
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
              checked={linkKova}
              onChange={(e) => setLinkKova(e.target.checked)}
            />
            <span>Marcar automáticamente con sesiones de entreno de Kova</span>
          </label>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {initialHabit ? 'Guardar cambios' : 'Crear hábito'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
