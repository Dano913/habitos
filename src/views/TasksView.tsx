import { useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { TaskRow } from '../components/TaskRow.tsx';
import type { FocusTarget } from '../domain/focus.ts';
import { filterTasks, getInboxTasks } from '../domain/tasks.ts';
import {
  CONTEXT_IDS,
  CONTEXT_META,
  type ContextId,
  type TaskItem,
} from '../domain/types.ts';

type TaskViewFilter = 'open' | 'inbox' | 'today' | 'done' | 'all';

interface TasksViewProps {
  todayKey: string;
  tasks: TaskItem[];
  onQuickInboxAdd: (title: string) => void;
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onScheduleToday: (taskId: string) => void;
  onMoveToInbox: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onFocus: (target: FocusTarget) => void;
}

export function TasksView({
  todayKey,
  tasks,
  onQuickInboxAdd,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onToggleSubtask,
  onScheduleToday,
  onMoveToInbox,
  onDeleteTask,
  onFocus,
}: TasksViewProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const [query, setQuery] = useState('');
  const [contextFilter, setContextFilter] = useState<ContextId | 'all'>('all');
  const [viewFilter, setViewFilter] = useState<TaskViewFilter>('open');

  const inboxCount = useMemo(() => getInboxTasks(tasks).length, [tasks]);
  const filteredTasks = useMemo(
    () =>
      filterTasks(tasks, {
        query,
        context: contextFilter,
        view: viewFilter,
        todayKey,
      }),
    [tasks, query, contextFilter, viewFilter, todayKey],
  );

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    onQuickInboxAdd(clean);
    setQuickTitle('');
  };

  return (
    <section aria-labelledby="tasks-view-title">
      <div className="view-header">
        <div>
          <h1 id="tasks-view-title" className="view-title">
            Tareas y Bandeja
          </h1>
          <p className="view-subtitle">
            {inboxCount} en bandeja sin fecha · {filteredTasks.length} mostradas
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onOpenNewTask}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Nueva tarea</span>
        </button>
      </div>

      <div className="panel">
        {/* Quick inbox capture */}
        <form className="quick-add-form" onSubmit={handleQuickSubmit}>
          <input
            className="input input-grow"
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Captura rápida a Bandeja (sin fecha)…"
            aria-label="Captura rápida a Bandeja"
          />
          <button
            type="submit"
            className="btn"
            disabled={!quickTitle.trim()}
          >
            Añadir a bandeja
          </button>
        </form>

        {/* Single clean filter bar */}
        <div className="filter-bar">
          <input
            className="input input-grow"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tarea o subtarea…"
            aria-label="Buscar tarea"
          />

          <select
            className="select"
            value={contextFilter}
            onChange={(e) => setContextFilter(e.target.value as ContextId | 'all')}
            aria-label="Filtrar por contexto"
          >
            <option value="all">Todos los contextos</option>
            {CONTEXT_IDS.map((cid) => (
              <option key={cid} value={cid}>
                {CONTEXT_META[cid].label}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={viewFilter}
            onChange={(e) => setViewFilter(e.target.value as TaskViewFilter)}
            aria-label="Filtrar por estado"
          >
            <option value="open">Bandeja + Activas</option>
            <option value="inbox">Solo bandeja</option>
            <option value="today">Solo hoy</option>
            <option value="done">Completadas</option>
            <option value="all">Todas</option>
          </select>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="empty-state">
            <p>No hay tareas que coincidan con los filtros actuales.</p>
            {(query || contextFilter !== 'all' || viewFilter !== 'open') && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setQuery('');
                  setContextFilter('all');
                  setViewFilter('open');
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="item-list">
            {filteredTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                todayKey={todayKey}
                primaryAction="today"
                onToggleDone={onToggleTask}
                onToggleSubtask={onToggleSubtask}
                onScheduleToday={onScheduleToday}
                onMoveToInbox={onMoveToInbox}
                onFocus={onFocus}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
