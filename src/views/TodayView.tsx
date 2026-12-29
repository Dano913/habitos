import { ChevronLeft, ChevronRight, Clock, Columns2 } from 'lucide-react';
import { getBlocksForDate, getLargestFreeWindow } from '../domain/blocks.ts';
import {
  addDays,
  formatMinutesCompact,
  getDayHeading,
  getWeekdayIndexMonday0,
  isValidDateKey,
} from '../domain/dates.ts';
import { getShiftForDate, getWorkoutsForDate } from '../domain/externalAdapters.ts';
import { getFocusMinutesForDate, type FocusTarget } from '../domain/focus.ts';
import { getActiveHabits } from '../domain/habits.ts';
import { getTasksForDate } from '../domain/tasks.ts';
import type {
  AppState,
  ExternalData,
  HabitItem,
  TaskItem,
  TimeBlock,
  TodayViewMode,
} from '../domain/types.ts';
import { TodayCommandLayout } from './TodayCommandLayout.tsx';
import { TodayTimelineLayout } from './TodayTimelineLayout.tsx';

interface TodayViewProps {
  todayKey: string;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  state: AppState;
  externalData: ExternalData;
  onChangeViewMode: (mode: TodayViewMode) => void;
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

export function TodayView({
  todayKey,
  selectedDateKey,
  onSelectDate,
  state,
  externalData,
  onChangeViewMode,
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
}: TodayViewProps) {
  const isToday = selectedDateKey === todayKey;
  const heading = getDayHeading(selectedDateKey, todayKey);
  const dayBlocks = getBlocksForDate(state.blocks, selectedDateKey);
  const dayTasks = getTasksForDate(state.tasks, selectedDateKey);
  const activeHabits: HabitItem[] = getActiveHabits(state.habits);
  const dayShift = getShiftForDate(externalData.shifts, selectedDateKey);
  const dayWorkouts = getWorkoutsForDate(externalData.workouts, selectedDateKey);
  const scheduledRoutine =
    externalData.scheduledRoutineByWeekday[getWeekdayIndexMonday0(selectedDateKey)];
  const largestGap = getLargestFreeWindow(dayBlocks, dayShift);
  const focusMinutesDay = getFocusMinutesForDate(
    state.focusSessions,
    selectedDateKey,
  );

  const doneTasksCount = dayTasks.filter((t) => t.status === 'done').length;
  const doneHabitsCount = activeHabits.filter((h) =>
    (state.checkins[h.id] ?? []).includes(selectedDateKey),
  ).length;

  const mode = state.settings.todayViewMode;

  return (
    <section aria-labelledby="today-view-title">
      <div className="view-header">
        <div>
          <h1 id="today-view-title" className="view-title">
            {heading.title}
          </h1>
          <p className="view-subtitle">{heading.subtitle}</p>
        </div>

        <div className="view-header-actions">
          <div className="day-nav" role="group" aria-label="Cambiar día">
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => onSelectDate(addDays(selectedDateKey, -1))}
              aria-label="Día anterior"
              title="Día anterior"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <input
              type="date"
              className="input day-date-input"
              value={selectedDateKey}
              onChange={(e) => {
                if (isValidDateKey(e.target.value)) {
                  onSelectDate(e.target.value);
                }
              }}
              aria-label="Elegir fecha"
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={isToday}
              onClick={() => onSelectDate(todayKey)}
            >
              Hoy
            </button>
            <button
              type="button"
              className="btn btn-sm btn-icon"
              onClick={() => onSelectDate(addDays(selectedDateKey, 1))}
              aria-label="Día siguiente"
              title="Día siguiente"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Modo de vista del día">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={mode === 'command'}
              onClick={() => onChangeViewMode('command')}
            >
              <Columns2 size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Centro de mando</span>
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={mode === 'timeline'}
              onClick={() => onChangeViewMode('timeline')}
            >
              <Clock size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Timeline horario</span>
            </button>
          </div>
        </div>
      </div>

      {/* Context strip */}
      <div className="context-strip">
        {dayShift ? (
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Turno Leson</span>
              <span className="badge badge-info">Solo lectura</span>
            </div>
            <div className="kpi-val">
              {dayShift.startTime} – {dayShift.endTime}
            </div>
            <div className="kpi-sub">
              {dayShift.type}
              {largestGap
                ? ` · Mayor hueco: ${largestGap.startTime}–${largestGap.endTime}`
                : ''}
            </div>
          </div>
        ) : (
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Disponibilidad</span>
              <span className="badge badge-neutral">Agenda local</span>
            </div>
            <div className="kpi-val">
              {largestGap
                ? `${largestGap.startTime} – ${largestGap.endTime}`
                : 'Día planificado'}
            </div>
            <div className="kpi-sub">
              {largestGap
                ? `Mayor hueco libre (${formatMinutesCompact(largestGap.durationMin)})`
                : `${dayBlocks.length} bloques en agenda`}
            </div>
          </div>
        )}

        {(dayWorkouts.length > 0 || scheduledRoutine) && (
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Entreno Kova</span>
              <span
                className={`badge ${dayWorkouts.length > 0 ? 'badge-success' : 'badge-neutral'}`}
              >
                {dayWorkouts.length > 0 ? 'Hecho' : 'Previsto'}
              </span>
            </div>
            <div className="kpi-val">
              {dayWorkouts[0]?.routineName ?? scheduledRoutine}
            </div>
            <div className="kpi-sub">
              {dayWorkouts[0]?.elapsedSec
                ? `${Math.round(dayWorkouts[0].elapsedSec / 60)} min registrados`
                : 'Sincronizado en solo lectura'}
            </div>
          </div>
        )}

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{isToday ? 'Progreso hoy' : 'Progreso del día'}</span>
          </div>
          <div className="kpi-val">
            {doneTasksCount}/{dayTasks.length} tareas · {doneHabitsCount}/
            {activeHabits.length} hábitos
          </div>
          <div className="kpi-sub">
            {focusMinutesDay > 0
              ? `${formatMinutesCompact(focusMinutesDay)} de foco registrados`
              : isToday
                ? 'Sin minutos de foco registrados aún'
                : 'Sin minutos de foco registrados'}
          </div>
        </div>
      </div>

      {mode === 'command' ? (
        <TodayCommandLayout
          todayKey={todayKey}
          selectedDateKey={selectedDateKey}
          dayShift={dayShift}
          dayBlocks={dayBlocks}
          dayTasks={dayTasks}
          activeHabits={activeHabits}
          checkins={state.checkins}
          onQuickAddTask={onQuickAddTask}
          onOpenNewTask={onOpenNewTask}
          onEditTask={onEditTask}
          onToggleTask={onToggleTask}
          onToggleSubtask={onToggleSubtask}
          onScheduleTaskToday={onScheduleTaskToday}
          onMoveTaskToInbox={onMoveTaskToInbox}
          onDeleteTask={onDeleteTask}
          onOpenNewBlock={onOpenNewBlock}
          onEditBlock={onEditBlock}
          onToggleBlock={onToggleBlock}
          onDeleteBlock={onDeleteBlock}
          onOpenNewHabit={onOpenNewHabit}
          onToggleHabitCheckin={onToggleHabitCheckin}
          onFocus={onFocus}
        />
      ) : (
        <TodayTimelineLayout
          todayKey={todayKey}
          selectedDateKey={selectedDateKey}
          dayShift={dayShift}
          dayBlocks={dayBlocks}
          dayTasks={dayTasks}
          activeHabits={activeHabits}
          checkins={state.checkins}
          onOpenNewBlock={onOpenNewBlock}
          onEditBlock={onEditBlock}
          onToggleBlock={onToggleBlock}
          onDeleteBlock={onDeleteBlock}
          onOpenNewTask={onOpenNewTask}
          onEditTask={onEditTask}
          onToggleTask={onToggleTask}
          onToggleSubtask={onToggleSubtask}
          onScheduleTaskToday={onScheduleTaskToday}
          onMoveTaskToInbox={onMoveTaskToInbox}
          onDeleteTask={onDeleteTask}
          onToggleHabitCheckin={onToggleHabitCheckin}
          onFocus={onFocus}
        />
      )}
    </section>
  );
}
