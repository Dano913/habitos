import {
  CalendarPlus,
  Check,
  Edit3,
  Inbox,
  MoreHorizontal,
  Play,
  Trash2,
} from 'lucide-react';
import { formatMinutesCompact, formatShortDayMonth } from '../domain/dates.ts';
import type { FocusTarget } from '../domain/focus.ts';
import {
  CONTEXT_META,
  PRIORITY_META,
  type TaskItem,
} from '../domain/types.ts';

interface TaskRowProps {
  task: TaskItem;
  todayKey: string;
  primaryAction: 'focus' | 'today';
  onToggleDone: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onScheduleToday: (taskId: string) => void;
  onMoveToInbox: (taskId: string) => void;
  onFocus: (target: FocusTarget) => void;
  onEdit: (task: TaskItem) => void;
  onDelete: (taskId: string) => void;
}

export function TaskRow({
  task,
  todayKey,
  primaryAction,
  onToggleDone,
  onToggleSubtask,
  onScheduleToday,
  onMoveToInbox,
  onFocus,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const isDone = task.status === 'done';
  const ctx = CONTEXT_META[task.context];
  const prio = PRIORITY_META[task.priority];
  const doneSubtasks = task.subtasks.filter((s) => s.done).length;
  const isToday = task.dueDate === todayKey;

  const triggerFocus = () => {
    onFocus({
      taskId: task.id,
      context: task.context,
      label: task.title,
    });
  };

  return (
    <div className={`row-item${isDone ? ' is-done' : ''}`}>
      <span className={`ctx-bar ctx-${task.context}`} aria-hidden="true" />

      <button
        type="button"
        className="check-btn"
        aria-pressed={isDone}
        aria-label={isDone ? `Marcar pendiente: ${task.title}` : `Completar: ${task.title}`}
        onClick={() => onToggleDone(task.id)}
      >
        {isDone && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
      </button>

      <div className="row-body">
        <div className="row-title">
          <span className="row-title-text">{task.title}</span>
          {task.priority === 'high' && (
            <span className={`badge badge-${prio.badgeTone}`}>{prio.label}</span>
          )}
          {!task.dueDate && task.status !== 'done' && (
            <span className="badge badge-neutral">Bandeja</span>
          )}
        </div>

        <div className="row-meta">
          <span>{ctx.label}</span>
          {task.priority !== 'high' && <span>· {prio.label}</span>}
          {task.dueDate && (
            <span>
              · {isToday ? 'Hoy' : formatShortDayMonth(task.dueDate)}
            </span>
          )}
          {task.estimateMin && (
            <span>· Est. {formatMinutesCompact(task.estimateMin)}</span>
          )}
        </div>

        {task.subtasks.length > 0 && (
          <details className="subtasks">
            <summary>
              Ver subtareas ({doneSubtasks}/{task.subtasks.length})
            </summary>
            <div className="subtask-list">
              {task.subtasks.map((st) => (
                <label
                  key={st.id}
                  className={`subtask-row${st.done ? ' is-done' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={st.done}
                    onChange={() => onToggleSubtask(task.id, st.id)}
                  />
                  <span>{st.title}</span>
                </label>
              ))}
            </div>
          </details>
        )}
      </div>

      <div className="row-actions">
        {!isDone && primaryAction === 'focus' && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={triggerFocus}
            title="Cargar en temporizador de foco"
          >
            <Play size={13} strokeWidth={1.9} aria-hidden="true" />
            <span>Foco</span>
          </button>
        )}

        {!isDone && primaryAction === 'today' && !isToday && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onScheduleToday(task.id)}
          >
            <CalendarPlus size={13} strokeWidth={1.8} aria-hidden="true" />
            <span>A Hoy</span>
          </button>
        )}

        <details className="row-menu">
          <summary
            className="btn btn-ghost btn-sm btn-icon"
            aria-label={`Más opciones para ${task.title}`}
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </summary>
          <div className="row-menu-popover">
            {!isDone && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={triggerFocus}
              >
                <Play size={13} aria-hidden="true" />
                <span>Enviar a foco</span>
              </button>
            )}
            {!isToday && !isDone && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onScheduleToday(task.id)}
              >
                <CalendarPlus size={13} aria-hidden="true" />
                <span>Mover a Hoy</span>
              </button>
            )}
            {task.dueDate && !isDone && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onMoveToInbox(task.id)}
              >
                <Inbox size={13} aria-hidden="true" />
                <span>A bandeja</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onEdit(task)}
            >
              <Edit3 size={13} aria-hidden="true" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => onDelete(task.id)}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Eliminar</span>
            </button>
          </div>
        </details>
      </div>
    </div>
  );
}
