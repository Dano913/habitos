import { useState, type FormEvent } from 'react';
import { Check, Play, Plus } from 'lucide-react';
import { BlockRow } from '../components/BlockRow.tsx';
import { TaskRow } from '../components/TaskRow.tsx';
import { hasShiftOverlap } from '../domain/blocks.ts';
import { formatShortDayMonth } from '../domain/dates.ts';
import type { FocusTarget } from '../domain/focus.ts';
import { getHabitStats } from '../domain/habits.ts';
import type {
  ExternalShift,
  HabitItem,
  TaskItem,
  TimeBlock,
} from '../domain/types.ts';

interface TodayCommandLayoutProps {
  todayKey: string;
  selectedDateKey: string;
  dayShift: ExternalShift | null;
  dayBlocks: TimeBlock[];
  dayTasks: TaskItem[];
  activeHabits: HabitItem[];
  checkins: Record<string, string[]>;
  onQuickAddTask: (title: string) => void;
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onScheduleTaskToday: (taskId: string) => void;
  onMoveTaskToInbox: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenNewBlock: (startTime?: string, endTime?: string) => void;
  onEditBlock: (block: TimeBlock) => void;
  onToggleBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onOpenNewHabit: () => void;
  onToggleHabitCheckin: (habitId: string, dateKey: string) => void;
  onFocus: (target: FocusTarget) => void;
}

export function TodayCommandLayout({
  todayKey,
  selectedDateKey,
  dayShift,
  dayBlocks,
  dayTasks,
  activeHabits,
  checkins,
  onQuickAddTask,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onToggleSubtask,
  onScheduleTaskToday,
  onMoveTaskToInbox,
  onDeleteTask,
  onOpenNewBlock,
  onEditBlock,
  onToggleBlock,
  onDeleteBlock,
  onOpenNewHabit,
  onToggleHabitCheckin,
  onFocus,
}: TodayCommandLayoutProps) {
  const [quickTitle, setQuickTitle] = useState('');
  const isToday = selectedDateKey === todayKey;
  const quickAddLabel = isToday
    ? 'Añadir tarea rápida para hoy'
    : `Añadir tarea rápida para el ${formatShortDayMonth(selectedDateKey)}`;

  const handleQuickSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    onQuickAddTask(clean);
    setQuickTitle('');
  };

  const completedHabitsCount = activeHabits.filter((h) =>
    (checkins[h.id] ?? []).includes(selectedDateKey),
  ).length;

  return (
    <div className="grid-2">
      <div className="stack">
        <section className="panel" aria-labelledby="today-blocks-heading">
          <div className="panel-head">
            <h2 id="today-blocks-heading" className="panel-title">
              Bloques del día
            </h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onOpenNewBlock()}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Bloque</span>
            </button>
          </div>

          {dayBlocks.length === 0 && !dayShift ? (
            <div className="empty-state">
              <p>
                {isToday
                  ? 'Sin bloques planificados hoy.'
                  : 'Sin bloques planificados para este día.'}
              </p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenNewBlock('09:30', '10:30')}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Añadir primer bloque</span>
              </button>
            </div>
          ) : (
            <div className="item-list">
              {dayBlocks.map((blk) => (
                <BlockRow
                  key={blk.id}
                  block={blk}
                  overlapsShift={hasShiftOverlap(blk, dayShift)}
                  onToggle={onToggleBlock}
                  onEdit={onEditBlock}
                  onDelete={onDeleteBlock}
                  onFocus={onFocus}
                />
              ))}

              {dayShift && (
                <div className="block-row is-shift">
                  <span className="block-time">
                    {dayShift.startTime}–{dayShift.endTime}
                  </span>
                  <div className="row-body">
                    <div className="row-title">
                      <span>Turno {dayShift.type}</span>
                    </div>
                    <div className="row-meta">
                      <span>
                        Leson · Solo lectura
                        {dayShift.location ? ` · ${dayShift.location}` : ''}
                      </span>
                    </div>
                  </div>
                  <span className="badge badge-info">Leson</span>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="today-habits-heading">
          <div className="panel-head">
            <h2 id="today-habits-heading" className="panel-title">
              {isToday ? 'Hábitos de hoy' : 'Hábitos del día'}
            </h2>
            <span className="panel-count">
              {completedHabitsCount} / {activeHabits.length}
            </span>
          </div>

          {activeHabits.length === 0 ? (
            <div className="empty-state">
              <p>Todavía no tienes hábitos activos.</p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onOpenNewHabit}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Crear hábito</span>
              </button>
            </div>
          ) : (
            <div className="item-list">
              {activeHabits.map((habit) => {
                const stats = getHabitStats(
                  habit,
                  checkins[habit.id] ?? [],
                  selectedDateKey,
                );
                return (
                  <div
                    key={habit.id}
                    className={`row-item${stats.completedToday ? ' is-done' : ''}`}
                  >
                    <span className={`ctx-bar ctx-${habit.context}`} aria-hidden="true" />
                    <button
                      type="button"
                      className="check-btn"
                      aria-pressed={stats.completedToday}
                      aria-label={
                        stats.completedToday
                          ? `Desmarcar hábito ${habit.name}`
                          : `Marcar hábito ${habit.name}`
                      }
                      onClick={() => onToggleHabitCheckin(habit.id, selectedDateKey)}
                    >
                      {stats.completedToday && (
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                      )}
                    </button>
                    <div className="row-body">
                      <div className="row-title">
                        <span className="row-title-text">{habit.name}</span>
                        {habit.autoSource === 'kova_session' && (
                          <span className="badge badge-success">Auto Kova</span>
                        )}
                      </div>
                      <div className="row-meta">
                        <span>
                          {habit.frequency.type === 'daily'
                            ? 'Diario'
                            : `${stats.thisWeekCount}/${stats.weeklyTarget} ${isToday ? 'esta sem' : 'esa sem'}`}
                        </span>
                        <span>
                          · Racha {stats.currentStreak} {stats.streakUnit}
                        </span>
                        {habit.reminderTime && (
                          <span>· Aviso {habit.reminderTime}</span>
                        )}
                      </div>
                    </div>
                    {!stats.completedToday && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-icon"
                        onClick={() =>
                          onFocus({
                            habitId: habit.id,
                            context: habit.context,
                            label: habit.name,
                          })
                        }
                        aria-label={`Iniciar foco en ${habit.name}`}
                        title="Iniciar foco en este hábito"
                      >
                        <Play size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="panel" aria-labelledby="today-tasks-heading">
        <div className="panel-head">
          <h2 id="today-tasks-heading" className="panel-title">
            {isToday ? 'Tareas de hoy' : 'Tareas del día'}
          </h2>
          <button type="button" className="btn btn-sm" onClick={onOpenNewTask}>
            <Plus size={14} aria-hidden="true" />
            <span>Tarea</span>
          </button>
        </div>

        <form className="quick-add-form" onSubmit={handleQuickSubmit}>
          <input
            className="input input-grow"
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={`${quickAddLabel}…`}
            aria-label={quickAddLabel}
          />
          <button type="submit" className="btn btn-sm" disabled={!quickTitle.trim()}>
            Añadir
          </button>
        </form>

        {dayTasks.length === 0 ? (
          <div className="empty-state">
            <p>
              {isToday
                ? 'Sin tareas asignadas a hoy. Añade una arriba o trae tareas desde Bandeja.'
                : 'Sin tareas planificadas para este día. Añade una arriba o asigna una desde Bandeja.'}
            </p>
          </div>
        ) : (
          <div className="item-list">
            {dayTasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                todayKey={todayKey}
                primaryAction="focus"
                onToggleDone={onToggleTask}
                onToggleSubtask={onToggleSubtask}
                onScheduleToday={onScheduleTaskToday}
                onMoveToInbox={onMoveTaskToInbox}
                onFocus={onFocus}
                onEdit={onEditTask}
                onDelete={onDeleteTask}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
