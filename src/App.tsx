import { useCallback, useMemo, useState } from 'react';
import { AppHeader, type NavTabId } from './components/AppHeader.tsx';
import { BlockFormModal } from './components/BlockFormModal.tsx';
import { FocusBar, type FocusTargetRequest } from './components/FocusBar.tsx';
import { HabitFormModal } from './components/HabitFormModal.tsx';
import { SettingsDrawer } from './components/SettingsDrawer.tsx';
import { TaskFormModal } from './components/TaskFormModal.tsx';
import { toDateKey } from './domain/dates.ts';
import { getShiftForDate } from './domain/externalAdapters.ts';
import { getFocusMinutesForDate, type FocusTarget } from './domain/focus.ts';
import { getActiveHabits } from './domain/habits.ts';
import { getLiveTasks } from './domain/tasks.ts';
import type { HabitItem, TaskItem, TimeBlock } from './domain/types.ts';
import { useAppStore } from './state/useAppStore.ts';
import { useSyncController } from './state/useSyncController.ts';
import { HabitsView } from './views/HabitsView.tsx';
import { TasksView } from './views/TasksView.tsx';
import { TodayView } from './views/TodayView.tsx';
import { WeekView } from './views/WeekView.tsx';

type BlockModalState =
  | { open: false }
  | {
      open: true;
      block?: TimeBlock | null;
      date: string;
      startTime?: string;
      endTime?: string;
    };

export function App() {
  const store = useAppStore();
  const { state, externalData } = store;

  const sync = useSyncController({
    state,
    replaceState: store.replaceState,
    replaceExternalData: store.replaceExternalData,
    notify: store.notify,
  });

  const [activeTab, setActiveTab] = useState<NavTabId>('today');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toDateKey());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [taskModal, setTaskModal] = useState<{
    open: boolean;
    task?: TaskItem | null;
    defaultDueDate?: string;
  }>({ open: false });

  const [habitModal, setHabitModal] = useState<{
    open: boolean;
    habit?: HabitItem | null;
  }>({ open: false });

  const [blockModal, setBlockModal] = useState<BlockModalState>({ open: false });

  const [pendingFocus, setPendingFocus] = useState<FocusTargetRequest | null>(
    null,
  );

  const todayKey = toDateKey();
  const todayShift = useMemo(
    () => getShiftForDate(externalData.shifts, todayKey),
    [externalData.shifts, todayKey],
  );
  const todayFocusMinutes = useMemo(
    () => getFocusMinutesForDate(state.focusSessions, todayKey),
    [state.focusSessions, todayKey],
  );
  const openTasksForLink = useMemo(
    () => getLiveTasks(state.tasks).filter((t) => t.status !== 'done'),
    [state.tasks],
  );
  const activeHabitsForLink = useMemo(
    () => getActiveHabits(state.habits),
    [state.habits],
  );

  const requestFocus = useCallback((target: FocusTarget) => {
    setPendingFocus((prev) => ({ seq: (prev?.seq ?? 0) + 1, target }));
  }, []);

  const handleToggleTheme = useCallback(() => {
    store.updateSettings({
      theme: state.settings.theme === 'dark' ? 'light' : 'dark',
    });
  }, [store, state.settings.theme]);

  const handleScheduleToday = useCallback(
    (taskId: string) => {
      store.scheduleTask(taskId, todayKey);
    },
    [store, todayKey],
  );

  const handleHeaderSyncClick = useCallback(() => {
    if (sync.paired && sync.passphrase.trim()) {
      void sync.syncNow();
    } else {
      setSettingsOpen(true);
    }
  }, [sync]);

  return (
    <div className="app-shell">
      <AppHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        todayKey={todayKey}
        todayShift={todayShift}
        theme={state.settings.theme}
        syncStatus={sync.status}
        onSyncClick={handleHeaderSyncClick}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <FocusBar
        settings={state.settings}
        todayFocusMinutes={todayFocusMinutes}
        pendingTarget={pendingFocus}
        onSessionComplete={store.recordFocusSession}
      />

      <main className="app-main">
        {activeTab === 'today' && (
          <TodayView
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            state={state}
            externalData={externalData}
            onChangeViewMode={(mode) =>
              store.updateSettings({ todayViewMode: mode })
            }
            onQuickAddTask={(title) =>
              store.addTask({ title, dueDate: selectedDateKey })
            }
            onOpenNewTask={() =>
              setTaskModal({
                open: true,
                task: null,
                defaultDueDate: selectedDateKey,
              })
            }
            onEditTask={(task) => setTaskModal({ open: true, task })}
            onToggleTask={store.toggleTask}
            onToggleSubtask={store.flipSubtask}
            onScheduleTaskToday={handleScheduleToday}
            onMoveTaskToInbox={store.unscheduleTask}
            onDeleteTask={store.deleteTask}
            onOpenNewBlock={(startTime, endTime) =>
              setBlockModal({
                open: true,
                block: null,
                date: selectedDateKey,
                startTime,
                endTime,
              })
            }
            onEditBlock={(block) =>
              setBlockModal({ open: true, block, date: block.date })
            }
            onToggleBlock={store.flipBlockDone}
            onDeleteBlock={store.deleteBlock}
            onOpenNewHabit={() => setHabitModal({ open: true, habit: null })}
            onToggleHabitCheckin={store.toggleCheckin}
            onFocus={requestFocus}
          />
        )}

        {activeTab === 'tasks' && (
          <TasksView
            todayKey={todayKey}
            tasks={state.tasks}
            onQuickInboxAdd={(title) => store.addTask({ title })}
            onOpenNewTask={() => setTaskModal({ open: true, task: null })}
            onEditTask={(task) => setTaskModal({ open: true, task })}
            onToggleTask={store.toggleTask}
            onToggleSubtask={store.flipSubtask}
            onScheduleToday={handleScheduleToday}
            onMoveToInbox={store.unscheduleTask}
            onDeleteTask={store.deleteTask}
            onFocus={requestFocus}
          />
        )}

        {activeTab === 'habits' && (
          <HabitsView
            todayKey={todayKey}
            habits={state.habits}
            checkins={state.checkins}
            onOpenNewHabit={() => setHabitModal({ open: true, habit: null })}
            onEditHabit={(habit) => setHabitModal({ open: true, habit })}
            onToggleCheckin={store.toggleCheckin}
            onArchiveHabit={store.setHabitArchived}
            onDeleteHabit={store.deleteHabit}
            onFocus={requestFocus}
          />
        )}

        {activeTab === 'week' && (
          <WeekView
            todayKey={todayKey}
            state={state}
            externalData={externalData}
            onMoveTaskToDate={store.scheduleTask}
            onOpenNewBlockForDate={(dateKey) =>
              setBlockModal({ open: true, block: null, date: dateKey })
            }
          />
        )}
      </main>

      {taskModal.open && (
        <TaskFormModal
          initialTask={taskModal.task}
          defaultDueDate={taskModal.defaultDueDate}
          onClose={() => setTaskModal({ open: false })}
          onCreate={store.addTask}
          onUpdate={store.editTask}
        />
      )}

      {habitModal.open && (
        <HabitFormModal
          initialHabit={habitModal.habit}
          onClose={() => setHabitModal({ open: false })}
          onCreate={store.addHabit}
          onUpdate={store.editHabit}
        />
      )}

      {blockModal.open && (
        <BlockFormModal
          initialBlock={blockModal.block}
          defaultDate={blockModal.date}
          defaultStartTime={blockModal.startTime}
          defaultEndTime={blockModal.endTime}
          shiftForDate={getShiftForDate(externalData.shifts, blockModal.date)}
          tasks={openTasksForLink}
          habits={activeHabitsForLink}
          onClose={() => setBlockModal({ open: false })}
          onCreate={store.addBlock}
          onUpdate={store.editBlock}
        />
      )}

      {settingsOpen && (
        <SettingsDrawer
          settings={state.settings}
          sync={sync}
          onUpdateSettings={store.updateSettings}
          onExportJson={store.exportStateJson}
          onImportJson={store.importStateJson}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <div aria-live="polite" aria-atomic="true">
        {store.toast && <div className="toast-banner">{store.toast}</div>}
      </div>
    </div>
  );
}
