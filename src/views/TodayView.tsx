import { Clock, Columns2 } from 'lucide-react';
import { getBlocksForDate, getLargestFreeWindow } from '../domain/blocks.ts';
import {
  formatLongDate,
  formatMinutesCompact,
  getWeekdayIndexMonday0,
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
  state: AppState;
  externalData: ExternalData;
  onChangeViewMode: (mode: TodayViewMode) => void;
  onQuickAddTaskToday: (title: string) => void;
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onToggleTask: (taskId: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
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
  state,
  externalData,
  onChangeViewMode,
  onQuickAddTaskToday,
  onOpenNewTask,
  onEditTask,
  onToggleTask,
  onToggleSubtask,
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
  const todayBlocks = getBlocksForDate(state.blocks, todayKey);
  const todayTasks = getTasksForDate(state.tasks, todayKey);
  const activeHabits: HabitItem[] = getActiveHabits(state.habits);
  const todayShift = getShiftForDate(externalData.shifts, todayKey);
  const todayWorkouts = getWorkoutsForDate(externalData.workouts, todayKey);
  const scheduledRoutine =
    externalData.scheduledRoutineByWeekday[getWeekdayIndexMonday0(todayKey)];
  const largestGap = getLargestFreeWindow(todayBlocks, todayShift);
  const focusMinutesToday = getFocusMinutesForDate(state.focusSessions, todayKey);

  const doneTasksCount = todayTasks.filter((t) => t.status === 'done').length;
  const doneHabitsCount = activeHabits.filter((h) =>
    (state.checkins[h.id] ?? []).includes(todayKey),
  ).length;

  const mode = state.settings.todayViewMode;

  return (
    <section aria-labelledby="today-view-title">
      <div className="view-header">
        <div>
          <h1 id="today-view-title" className="view-title">
            Hoy
          </h1>
          <p className="view-subtitle">{formatLongDate(todayKey)}</p>
        </div>

        <div className="segmented" role="group" aria-label="Modo de vista Hoy">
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

      {/* Context strip */}
      <div className="context-strip">
        {todayShift ? (
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Turno Leson</span>
              <span className="badge badge-info">Solo lectura</span>
            </div>
            <div className="kpi-val">
              {todayShift.startTime} – {todayShift.endTime}
            </div>
            <div className="kpi-sub">
              {todayShift.type}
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
                : `${todayBlocks.length} bloques en agenda`}
            </div>
          </div>
        )}

        {(todayWorkouts.length > 0 || scheduledRoutine) && (
          <div className="kpi-card">
            <div className="kpi-label">
              <span>Entreno Kova</span>
              <span
                className={`badge ${todayWorkouts.length > 0 ? 'badge-success' : 'badge-neutral'}`}
              >
                {todayWorkouts.length > 0 ? 'Hecho' : 'Previsto'}
              </span>
            </div>
            <div className="kpi-val">
              {todayWorkouts[0]?.routineName ?? scheduledRoutine}
            </div>
            <div className="kpi-sub">
              {todayWorkouts[0]?.elapsedSec
                ? `${Math.round(todayWorkouts[0].elapsedSec / 60)} min registrados hoy`
                : 'Sincronizado en solo lectura'}
            </div>
          </div>
        )}

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Progreso hoy</span>
          </div>
          <div className="kpi-val">
            {doneTasksCount}/{todayTasks.length} tareas · {doneHabitsCount}/
            {activeHabits.length} hábitos
          </div>
          <div className="kpi-sub">
            {focusMinutesToday > 0
              ? `${formatMinutesCompact(focusMinutesToday)} de foco registrados`
              : 'Sin minutos de foco registrados aún'}
          </div>
        </div>
      </div>

      {mode === 'command' ? (
        <TodayCommandLayout
          todayKey={todayKey}
          todayShift={todayShift}
          todayBlocks={todayBlocks}
          todayTasks={todayTasks}
          activeHabits={activeHabits}
          checkins={state.checkins}
          onQuickAddTaskToday={onQuickAddTaskToday}
          onOpenNewTask={onOpenNewTask}
          onEditTask={onEditTask}
          onToggleTask={onToggleTask}
          onToggleSubtask={onToggleSubtask}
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
          todayShift={todayShift}
          todayBlocks={todayBlocks}
          todayTasks={todayTasks}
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
          onMoveTaskToInbox={onMoveTaskToInbox}
          onDeleteTask={onDeleteTask}
          onToggleHabitCheckin={onToggleHabitCheckin}
          onFocus={onFocus}
        />
      )}
    </section>
  );
}
