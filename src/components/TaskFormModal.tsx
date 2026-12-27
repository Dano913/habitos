import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { CreateTaskInput, UpdateTaskPatch } from '../domain/tasks.ts';
import {
  CONTEXT_IDS,
  CONTEXT_META,
  type ContextId,
  type Priority,
  type Subtask,
  type TaskItem,
} from '../domain/types.ts';

interface TaskFormModalProps {
  initialTask?: TaskItem | null;
  defaultDueDate?: string;
  onClose: () => void;
  onCreate: (input: CreateTaskInput) => void;
  onUpdate: (taskId: string, patch: UpdateTaskPatch) => void;
}

export function TaskFormModal({
  initialTask,
  defaultDueDate,
  onClose,
  onCreate,
  onUpdate,
}: TaskFormModalProps) {
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [context, setContext] = useState<ContextId>(initialTask?.context ?? 'estudio');
  const [priority, setPriority] = useState<Priority>(initialTask?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ?? defaultDueDate ?? '');
  const [estimateMin, setEstimateMin] = useState(
    initialTask?.estimateMin ? String(initialTask.estimateMin) : '',
  );
  const [notes, setNotes] = useState(initialTask?.notes ?? '');
  const [subtasks, setSubtasks] = useState<Subtask[]>(initialTask?.subtasks ?? []);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleAddSubtask = () => {
    const clean = newSubtaskTitle.trim();
    if (!clean) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `sub_${Date.now().toString(36)}_${prev.length}`, title: clean, done: false },
    ]);
    setNewSubtaskTitle('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Escribe un título para la tarea.');
      return;
    }

    const parsedEstimate = estimateMin.trim() ? Number(estimateMin) : undefined;
    if (
      parsedEstimate !== undefined &&
      (!Number.isFinite(parsedEstimate) || parsedEstimate <= 0)
    ) {
      setError('La duración estimada debe ser un número positivo.');
      return;
    }

    const payload = {
      title: cleanTitle,
      context,
      priority,
      dueDate: dueDate.trim() || undefined,
      estimateMin: parsedEstimate,
      notes: notes.trim() || undefined,
      subtasks,
    };

    if (initialTask) {
      onUpdate(initialTask.id, payload);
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
        aria-labelledby="task-modal-title"
      >
        <div className="modal-head">
          <h2 id="task-modal-title" className="modal-title">
            {initialTask ? 'Editar tarea' : 'Nueva tarea'}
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
            <label htmlFor="task-title" className="field-label">Título</label>
            <input
              id="task-title"
              className="input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              placeholder="Ej. Repasar tema 4 DAW · APIs REST"
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="task-context" className="field-label">Contexto</label>
              <select
                id="task-context"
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
              <label htmlFor="task-priority" className="field-label">Prioridad</label>
              <select
                id="task-priority"
                className="select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="high">Alta</option>
                <option value="medium">Media</option>
                <option value="low">Baja</option>
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="task-date" className="field-label">
                Fecha (vacío = Bandeja)
              </label>
              <input
                id="task-date"
                className="input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="task-estimate" className="field-label">
                Estimación (min)
              </label>
              <input
                id="task-estimate"
                className="input"
                type="number"
                min={5}
                max={480}
                step={5}
                value={estimateMin}
                onChange={(e) => setEstimateMin(e.target.value)}
                placeholder="30"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="task-notes" className="field-label">Notas (opcional)</label>
            <textarea
              id="task-notes"
              className="textarea"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles o enlaces breves"
            />
          </div>

          <div className="field">
            <span className="field-label">Subtareas ({subtasks.length})</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                className="input input-grow"
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Añadir paso concreto…"
                aria-label="Nueva subtarea"
              />
              <button
                type="button"
                className="btn"
                onClick={handleAddSubtask}
                aria-label="Añadir subtarea"
              >
                <Plus size={15} aria-hidden="true" />
              </button>
            </div>

            {subtasks.length > 0 && (
              <div className="subtask-list">
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <label className={`subtask-row${st.done ? ' is-done' : ''}`}>
                      <input
                        type="checkbox"
                        checked={st.done}
                        onChange={() =>
                          setSubtasks((prev) =>
                            prev.map((item) =>
                              item.id === st.id
                                ? { ...item, done: !item.done }
                                : item,
                            ),
                          )
                        }
                      />
                      <span>{st.title}</span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Eliminar subtarea ${st.title}`}
                      onClick={() =>
                        setSubtasks((prev) => prev.filter((item) => item.id !== st.id))
                      }
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {initialTask ? 'Guardar cambios' : 'Crear tarea'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
