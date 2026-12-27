import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { getBlocksForDate, getTotalPlannedMinutes } from '../domain/blocks.ts';
import {
  addDays,
  formatMinutesCompact,
  formatWeekRange,
  getMediumWeekdayLabel,
  getWeekDates,
  getWeekStartMonday,
} from '../domain/dates.ts';
import { getShiftForDate, getWorkoutsForDate } from '../domain/externalAdapters.ts';
import { getFocusMinutesForDate, getFocusMinutesForDates } from '../domain/focus.ts';
import { getActiveHabits } from '../domain/habits.ts';
import { getTasksForDate } from '../domain/tasks.ts';
import type { AppState, ExternalData } from '../domain/types.ts';

interface WeekViewProps {
  todayKey: string;
  state: AppState;
  externalData: ExternalData;
  onMoveTaskToDate: (taskId: string, dateKey: string) => void;
  onOpenNewBlockForDate: (dateKey: string) => void;
}

export function WeekView({
  todayKey,
  state,
  externalData,
  onMoveTaskToDate,
  onOpenNewBlockForDate,
}: WeekViewProps) {
  const [weekStart, setWeekStart] = useState<string>(() =>
    getWeekStartMonday(todayKey),
  );
  const weekDates = getWeekDates(weekStart);
  const activeHabits = getActiveHabits(state.habits);
  const weeklyFocusMin = getFocusMinutesForDates(state.focusSessions, weekDates);

  const isCurrentWeek = weekStart === getWeekStartMonday(todayKey);

  return (
    <section aria-labelledby="week-view-title">
      <div className="view-header">
        <div>
          <h1 id="week-view-title" className="view-title">
            Semana
          </h1>
          <p className="view-subtitle tabular">
            {formatWeekRange(weekStart)} · {formatMinutesCompact(weeklyFocusMin)} de foco esta semana
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-sm btn-icon"
            onClick={() => setWeekStart((w) => addDays(w, -7))}
            aria-label="Semana anterior"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isCurrentWeek}
            onClick={() => setWeekStart(getWeekStartMonday(todayKey))}
          >
            Hoy
          </button>
          <button
            type="button"
            className="btn btn-sm btn-icon"
            onClick={() => setWeekStart((w) => addDays(w, 7))}
            aria-label="Semana siguiente"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="week-grid">
          {weekDates.map((dateKey) => {
            const isToday = dateKey === todayKey;
            const shift = getShiftForDate(externalData.shifts, dateKey);
            const workouts = getWorkoutsForDate(externalData.workouts, dateKey);
            const blocks = getBlocksForDate(state.blocks, dateKey);
            const tasks = getTasksForDate(state.tasks, dateKey);
            const plannedMin = getTotalPlannedMinutes(blocks);
            const focusMin = getFocusMinutesForDate(state.focusSessions, dateKey);
            const habitsDone = activeHabits.filter((h) =>
              (state.checkins[h.id] ?? []).includes(dateKey),
            ).length;
            const dayNum = Number(dateKey.slice(8, 10));

            return (
              <div
                key={dateKey}
                className={`week-col${isToday ? ' is-today' : ''}`}
              >
                <div className="week-col-head">
                  <span>{getMediumWeekdayLabel(dateKey)}</span>
                  <span>{dayNum}</span>
                </div>

                {shift ? (
                  <div className="week-pill is-shift" title={`${shift.type} ${shift.startTime}–${shift.endTime}`}>
                    {shift.type} {shift.startTime.slice(0, 2)}–{shift.endTime.slice(0, 2)}
                  </div>
                ) : (
                  <div className="week-pill">Sin turno</div>
                )}

                {workouts.length > 0 && (
                  <div className="week-pill is-workout" title={workouts[0]?.routineName}>
                    Kova · {workouts[0]?.routineName}
                  </div>
                )}

                {blocks.length > 0 && (
                  <div className="week-pill tabular">
                    {blocks.length} {blocks.length === 1 ? 'bloque' : 'bloques'} (
                    {formatMinutesCompact(plannedMin)})
                  </div>
                )}

                {activeHabits.length > 0 && (
                  <div className="row-meta tabular" style={{ marginTop: 0 }}>
                    Hábitos: {habitsDone}/{activeHabits.length}
                    {focusMin > 0 ? ` · ${focusMin}m foco` : ''}
                  </div>
                )}

                {tasks.length > 0 && (
                  <div className="stack" style={{ gap: '4px' }}>
                    {tasks.map((task) => (
                      <div key={task.id} className="week-task-item">
                        <span
                          className="week-task-title"
                          style={{
                            textDecoration:
                              task.status === 'done' ? 'line-through' : 'none',
                            opacity: task.status === 'done' ? 0.6 : 1,
                          }}
                          title={task.title}
                        >
                          {task.title}
                        </span>
                        {task.status !== 'done' && (
                          <select
                            aria-label={`Mover tarea ${task.title} a otro día`}
                            className="select week-move-select"
                            value={dateKey}
                            onChange={(e) =>
                              onMoveTaskToDate(task.id, e.target.value)
                            }
                          >
                            {weekDates.map((targetDate) => (
                              <option key={targetDate} value={targetDate}>
                                {getMediumWeekdayLabel(targetDate)}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: 'auto', justifyContent: 'flex-start' }}
                  onClick={() => onOpenNewBlockForDate(dateKey)}
                >
                  <Plus size={12} aria-hidden="true" />
                  <span>Bloque</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
