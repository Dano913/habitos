import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  hasShiftOverlap,
  validateTimeRange,
  type CreateBlockInput,
  type UpdateBlockPatch,
} from '../domain/blocks.ts';
import {
  CONTEXT_IDS,
  CONTEXT_META,
  type ContextId,
  type ExternalShift,
  type HabitItem,
  type TaskItem,
  type TimeBlock,
} from '../domain/types.ts';

interface BlockFormModalProps {
  initialBlock?: TimeBlock | null;
  defaultDate: string;
  defaultStartTime?: string;
  defaultEndTime?: string;
  shiftForDate: ExternalShift | null;
  tasks: TaskItem[];
  habits: HabitItem[];
  onClose: () => void;
  onCreate: (input: CreateBlockInput) => void;
  onUpdate: (blockId: string, patch: UpdateBlockPatch) => void;
}

export function BlockFormModal({
  initialBlock,
  defaultDate,
  defaultStartTime,
  defaultEndTime,
  shiftForDate,
  tasks,
  habits,
  onClose,
  onCreate,
  onUpdate,
}: BlockFormModalProps) {
  const [date, setDate] = useState(initialBlock?.date ?? defaultDate);
  const [startTime, setStartTime] = useState(
    initialBlock?.startTime ?? defaultStartTime ?? '09:30',
  );
  const [endTime, setEndTime] = useState(
    initialBlock?.endTime ?? defaultEndTime ?? '10:30',
  );
  const [title, setTitle] = useState(initialBlock?.title ?? '');
  const [context, setContext] = useState<ContextId>(
    initialBlock?.context ?? 'estudio',
  );
  const [linkValue, setLinkValue] = useState<string>(() => {
    if (initialBlock?.taskId) return `task:${initialBlock.taskId}`;
    if (initialBlock?.habitId) return `habit:${initialBlock.habitId}`;
    return '';
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const rangeCheck = validateTimeRange(startTime, endTime);
  const overlapsShift =
    rangeCheck.valid &&
    shiftForDate?.date === date &&
    hasShiftOverlap({ startTime, endTime }, shiftForDate);

  const handleLinkChange = (value: string) => {
    setLinkValue(value);
    if (!title.trim() && value) {
      if (value.startsWith('task:')) {
        const found = tasks.find((t) => t.id === value.slice(5));
        if (found) {
          setTitle(found.title);
          setContext(found.context);
        }
      } else if (value.startsWith('habit:')) {
        const found = habits.find((h) => h.id === value.slice(6));
        if (found) {
          setTitle(found.name);
          setContext(found.context);
        }
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Escribe un título para el bloque.');
      return;
    }
    if (!rangeCheck.valid) {
      setError(rangeCheck.error ?? 'Franja horaria inválida.');
      return;
    }

    const taskId = linkValue.startsWith('task:') ? linkValue.slice(5) : undefined;
    const habitId = linkValue.startsWith('habit:') ? linkValue.slice(6) : undefined;

    const payload = {
      date,
      startTime,
      endTime,
      title: cleanTitle,
      context,
      taskId,
      habitId,
    };

    if (initialBlock) {
      onUpdate(initialBlock.id, payload);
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
        aria-labelledby="block-modal-title"
      >
        <div className="modal-head">
          <h2 id="block-modal-title" className="modal-title">
            {initialBlock ? 'Editar bloque horario' : 'Nuevo bloque de tiempo'}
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
          {overlapsShift && shiftForDate && (
            <div className="form-warning" role="status">
              Esta franja se solapa con el turno de Leson ({shiftForDate.startTime}–
              {shiftForDate.endTime}).
            </div>
          )}

          <div className="field">
            <label htmlFor="block-title" className="field-label">Título del bloque</label>
            <input
              id="block-title"
              className="input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              placeholder="Ej. Bloque de estudio DAW"
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="block-start" className="field-label">Inicio</label>
              <input
                id="block-start"
                className="input"
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="block-end" className="field-label">Fin</label>
              <input
                id="block-end"
                className="input"
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setError(null);
                }}
              />
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="block-date" className="field-label">Fecha</label>
              <input
                id="block-date"
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="block-context" className="field-label">Contexto</label>
              <select
                id="block-context"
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
          </div>

          <div className="field">
            <label htmlFor="block-link" className="field-label">
              Vincular a tarea o hábito (opcional)
            </label>
            <select
              id="block-link"
              className="select"
              value={linkValue}
              onChange={(e) => handleLinkChange(e.target.value)}
            >
              <option value="">Sin vínculo</option>
              {tasks.length > 0 && (
                <optgroup label="Tareas abiertas">
                  {tasks.map((t) => (
                    <option key={t.id} value={`task:${t.id}`}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {habits.length > 0 && (
                <optgroup label="Hábitos activos">
                  {habits.map((h) => (
                    <option key={h.id} value={`habit:${h.id}`}>
                      {h.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {initialBlock ? 'Guardar cambios' : 'Añadir bloque'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
