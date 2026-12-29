import {
  AlertTriangle,
  Check,
  Edit3,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { TaskRow } from '../components/TaskRow.tsx';
import { computeTimelineSlots } from '../domain/blocks.ts';
import { formatMinutesCompact } from '../domain/dates.ts';
import type { FocusTarget } from '../domain/focus.ts';
import { getHabitStats } from '../domain/habits.ts';
import {
  CONTEXT_META,
  type ExternalShift,
  type HabitItem,
  type TaskItem,
  type TimeBlock,
} from '../domain/types.ts';

interface TodayTimelineLayoutProps {
  todayKey: string;
  selectedDateKey: string;
  dayShift: ExternalShift | null;
  dayBlocks: TimeBlock[];
  dayTasks: TaskItem[];
  activeHabits: HabitItem[];
  checkins: Record<string, string[]>;
  onOpenNewBlock: (startTime?: string, endTime?: string) => void;
  onEditBlock: (block: TimeBlock) => void;
  onToggleBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onScheduleTaskToday: (taskId: string) => void;
  onMoveTaskToInbox: (taskId: string) => void;
  onDeleteTask: (taskId: string) => void;
  onToggleHabitCheckin: (habitId: string, dateKey: string) => void;
  onFocus: (target: FocusTarget) => void;
}

export function TodayTimelineLayout({
  todayKey,
  selectedDateKey,
  dayShift,
  dayBlocks,
  dayTasks,
  activeHabits,
  checkins,
  onOpenNewBlock,
  onEditBlock,
  onToggleBlock,
  onDeleteBlock,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onToggleSubtask,
  onScheduleTaskToday,
  onMoveTaskToInbox,
  onDeleteTask,
  onToggleHabitCheckin,
  onFocus,
}: TodayTimelineLayoutProps) {
  const isToday = selectedDateKey === todayKey;
  const slots = computeTimelineSlots(dayBlocks, dayShift, {
    dayStart: '08:00',
    dayEnd: '22:30',
    minGapMin: 30,
  });

  const scheduledTaskIds = new Set(
    dayBlocks.map((b) => b.taskId).filter((id): id is string => Boolean(id)),
  );
  const unscheduledTasks = dayTasks.filter((t) => !scheduledTaskIds.has(t.id));

  return (
    <div className="stack">
      <section className="panel" aria-labelledby="timeline-heading">
        <div className="panel-head">
          <h2 id="timeline-heading" className="panel-title">
            Agenda horaria integrada
          </h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onOpenNewBlock()}
          >
            <Plus size={14} aria-hidden="true" />
            <span>Bloque</span>
          </button>
        </div>

        <div className="timeline-grid">
          {slots.map((slot) => {
            if (slot.kind === 'gap') {
              return (
                <div key={slot.id} className="slot-row">
                  <div className="slot-hour">{slot.startTime}</div>
                  <div className="slot-card is-free">
                    <div>
                      <div className="row-title">
                        Hueco libre ({slot.startTime}–{slot.endTime})
                      </div>
                      <div className="row-meta">
                        {formatMinutesCompact(slot.durationMin)} disponibles
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onOpenNewBlock(slot.startTime, slot.endTime)}
                    >
                      <Plus size={13} aria-hidden="true" />
                      <span>Planificar</span>
                    </button>
                  </div>
                </div>
              );
            }

            if (slot.kind === 'shift') {
              return (
                <div key={slot.id} className="slot-row">
                  <div className="slot-hour">{slot.startTime}</div>
                  <div className="slot-card is-shift">
                    <div>
                      <div className="row-title">
                        Turno {slot.shift.type} (Leson)
                      </div>
                      <div className="row-meta">
                        {slot.startTime}–{slot.endTime} ·{' '}
                        {formatMinutesCompact(slot.durationMin)} · Solo lectura
                        {slot.shift.location ? ` · ${slot.shift.location}` : ''}
                      </div>
                    </div>
                    <span className="badge badge-info">Leson</span>
                  </div>
                </div>
              );
            }

            const blk = slot.block;
            const ctx = CONTEXT_META[blk.context];
            return (
              <div key={slot.id} className="slot-row">
                <div className="slot-hour">{slot.startTime}</div>
                <div
                  className={`slot-card${slot.overlapsShift ? ' is-overlap' : ''}${blk.done ? ' is-done' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
                    <span className={`ctx-bar ctx-${blk.context}`} aria-hidden="true" />
                    <div className="row-body">
                      <div className="row-title">
                        <span className="row-title-text">{blk.title}</span>
                        <span className={`badge badge-${ctx.badgeTone}`}>
                          {ctx.label}
                        </span>
                        {slot.overlapsShift && (
                          <span className="badge badge-warning">
                            <AlertTriangle size={11} aria-hidden="true" />
                            Solapa turno
                          </span>
                        )}
                      </div>
                      <div className="row-meta">
                        {blk.startTime}–{blk.endTime} ·{' '}
                        {formatMinutesCompact(slot.durationMin)}
                      </div>
                    </div>
                  </div>

                  <div className="row-actions">
                    <button
                      type="button"
                      className="check-btn"
                      aria-pressed={blk.done}
                      aria-label={blk.done ? `Reabrir ${blk.title}` : `Completar ${blk.title}`}
                      onClick={() => onToggleBlock(blk.id)}
                    >
                      {blk.done && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
                    </button>
                    {!blk.done && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          onFocus({
                            taskId: blk.taskId,
                            habitId: blk.habitId,
                            context: blk.context,
                            label: blk.title,
                          })
                        }
                      >
                        <Play size={13} aria-hidden="true" />
                        <span>Foco</span>
                      </button>
                    )}
                    <details className="row-menu">
                      <summary
                        className="btn btn-ghost btn-sm btn-icon"
                        aria-label={`Opciones de ${blk.title}`}
                      >
                        <MoreHorizontal size={15} aria-hidden="true" />
                      </summary>
                      <div className="row-menu-popover">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onEditBlock(blk)}
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => onDeleteBlock(blk.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </details>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Secondary compact row so tasks & habits remain actionable in Timeline mode */}
      <div className="grid-2">
        <section className="panel" aria-labelledby="tl-habits-heading">
          <div className="panel-head">
            <h2 id="tl-habits-heading" className="panel-title">
              {isToday ? 'Hábitos flexibles de hoy' : 'Hábitos flexibles del día'}
            </h2>
            <span className="panel-count">{activeHabits.length}</span>
          </div>
          {activeHabits.length === 0 ? (
            <div className="empty-state">
              <p>Sin hábitos activos todavía.</p>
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
                      aria-label={`Check-in ${habit.name}`}
                      onClick={() => onToggleHabitCheckin(habit.id, selectedDateKey)}
                    >
                      {stats.completedToday && (
                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                      )}
                    </button>
                    <div className="row-body">
                      <div className="row-title">
                        <span className="row-title-text">{habit.name}</span>
                      </div>
                      <div className="row-meta">
                        Racha {stats.currentStreak} {stats.streakUnit}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="tl-tasks-heading">
          <div className="panel-head">
            <h2 id="tl-tasks-heading" className="panel-title">
              {isToday ? 'Tareas de hoy sin franja' : 'Tareas del día sin franja'}
            </h2>
            <button type="button" className="btn btn-sm" onClick={onOpenNewTask}>
              <Plus size={14} aria-hidden="true" />
              <span>Tarea</span>
            </button>
          </div>
          {unscheduledTasks.length === 0 ? (
            <div className="empty-state">
              <p>
                {isToday
                  ? 'Todas tus tareas de hoy están en bloques o aún no añadiste ninguna.'
                  : 'Todas las tareas de este día están en bloques o aún no añadiste ninguna.'}
              </p>
            </div>
          ) : (
            <div className="item-list">
              {unscheduledTasks.map((task) => (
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
    </div>
  );
}
