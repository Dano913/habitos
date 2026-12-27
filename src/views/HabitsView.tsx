import {
  Archive,
  ArchiveRestore,
  Edit3,
  MoreHorizontal,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  formatShortDayMonth,
  getLastNDays,
  getShortWeekdayLabel,
} from '../domain/dates.ts';
import type { FocusTarget } from '../domain/focus.ts';
import { getHabitStats, getLiveHabits } from '../domain/habits.ts';
import { CONTEXT_META, type HabitItem } from '../domain/types.ts';

interface HabitsViewProps {
  todayKey: string;
  habits: HabitItem[];
  checkins: Record<string, string[]>;
  onOpenNewHabit: () => void;
  onEditHabit: (habit: HabitItem) => void;
  onToggleCheckin: (habitId: string, dateKey: string) => void;
  onArchiveHabit: (habitId: string, archived: boolean) => void;
  onDeleteHabit: (habitId: string) => void;
  onFocus: (target: FocusTarget) => void;
}

export function HabitsView({
  todayKey,
  habits,
  checkins,
  onOpenNewHabit,
  onEditHabit,
  onToggleCheckin,
  onArchiveHabit,
  onDeleteHabit,
  onFocus,
}: HabitsViewProps) {
  const live = getLiveHabits(habits);
  const active = live.filter((h) => !h.archived);
  const archived = live.filter((h) => h.archived);
  const last7Days = getLastNDays(todayKey, 7);

  return (
    <section aria-labelledby="habits-view-title">
      <div className="view-header">
        <div>
          <h1 id="habits-view-title" className="view-title">
            Hábitos y constancia
          </h1>
          <p className="view-subtitle">
            {active.length} activos · pulsa cualquier día de los últimos 7 para marcar check-in
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onOpenNewHabit}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Nuevo hábito</span>
        </button>
      </div>

      <div className="panel">
        {active.length === 0 ? (
          <div className="empty-state">
            <p>Aún no has creado ningún hábito.</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenNewHabit}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Crear primer hábito</span>
            </button>
          </div>
        ) : (
          <div className="item-list">
            {active.map((habit) => {
              const dates = checkins[habit.id] ?? [];
              const dateSet = new Set(dates);
              const stats = getHabitStats(habit, dates, todayKey);
              const ctx = CONTEXT_META[habit.context];

              return (
                <div key={habit.id} className="row-item">
                  <span className={`ctx-bar ctx-${habit.context}`} aria-hidden="true" />
                  <div className="row-body">
                    <div className="row-title">
                      <span className="row-title-text">{habit.name}</span>
                      <span className="badge badge-neutral">
                        {habit.frequency.type === 'daily'
                          ? 'Diario'
                          : `${habit.frequency.targetDays}/sem`}
                      </span>
                      {habit.autoSource === 'kova_session' && (
                        <span className="badge badge-success">Auto Kova</span>
                      )}
                    </div>
                    <div className="row-meta">
                      <span>{ctx.label}</span>
                      <span>
                        · Racha: {stats.currentStreak} {stats.streakUnit}
                      </span>
                      <span>· Mejor: {stats.bestStreak}</span>
                      {habit.frequency.type === 'weekly' && (
                        <span>
                          · {stats.thisWeekCount}/{stats.weeklyTarget} esta semana
                        </span>
                      )}
                      {habit.reminderTime && (
                        <span>· Aviso {habit.reminderTime}</span>
                      )}
                    </div>
                  </div>

                  <div className="habit-controls">
                    <div className="mini-days" role="group" aria-label={`Últimos 7 días de ${habit.name}`}>
                      {last7Days.map((dayKey) => {
                        const hit = dateSet.has(dayKey);
                        const isToday = dayKey === todayKey;
                        return (
                          <button
                            key={dayKey}
                            type="button"
                            className={`mini-day-btn${isToday ? ' is-today' : ''}`}
                            aria-pressed={hit}
                            aria-label={`${habit.name} el ${formatShortDayMonth(dayKey)}`}
                            title={`${formatShortDayMonth(dayKey)}${isToday ? ' (Hoy)' : ''}`}
                            onClick={() => onToggleCheckin(habit.id, dayKey)}
                          >
                            {getShortWeekdayLabel(dayKey)}
                          </button>
                        );
                      })}
                    </div>

                    <details className="row-menu">
                      <summary
                        className="btn btn-ghost btn-sm btn-icon"
                        aria-label={`Opciones de ${habit.name}`}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </summary>
                      <div className="row-menu-popover">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            onFocus({
                              habitId: habit.id,
                              context: habit.context,
                              label: habit.name,
                            })
                          }
                        >
                          <Play size={13} aria-hidden="true" />
                          <span>Enviar a foco</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onEditHabit(habit)}
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onArchiveHabit(habit.id, true)}
                        >
                          <Archive size={13} aria-hidden="true" />
                          <span>Archivar</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => onDeleteHabit(habit.id)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </details>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {archived.length > 0 && (
          <details className="subtasks" style={{ marginTop: '16px' }}>
            <summary>Hábitos archivados ({archived.length})</summary>
            <div className="item-list" style={{ marginTop: '8px' }}>
              {archived.map((habit) => (
                <div key={habit.id} className="row-item is-done">
                  <span className={`ctx-bar ctx-${habit.context}`} aria-hidden="true" />
                  <div className="row-body">
                    <div className="row-title">{habit.name}</div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onArchiveHabit(habit.id, false)}
                    >
                      <ArchiveRestore size={14} aria-hidden="true" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm btn-icon"
                      aria-label={`Eliminar hábito ${habit.name}`}
                      onClick={() => onDeleteHabit(habit.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
