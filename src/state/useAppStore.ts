import { useCallback, useRef, useState } from 'react';
import {
  createTimeBlock,
  softDeleteTimeBlock,
  toggleBlockDone,
  updateTimeBlock,
  type CreateBlockInput,
  type UpdateBlockPatch,
} from '../domain/blocks.ts';
import {
  archiveHabit,
  createHabit,
  ensureAutoCheckinsFromKova,
  softDeleteHabit,
  toggleHabitCheckin,
  updateHabit,
  type CreateHabitInput,
  type UpdateHabitPatch,
} from '../domain/habits.ts';
import { parseImportedState, serializeAppState } from '../domain/storage.ts';
import {
  addSubtask,
  assignTaskToDate,
  createTask,
  moveTaskToInbox,
  removeSubtask,
  softDeleteTask,
  toggleSubtask,
  toggleTaskDone,
  updateTask,
  type CreateTaskInput,
  type UpdateTaskPatch,
} from '../domain/tasks.ts';
import type {
  AppSettings,
  AppState,
  ExternalData,
  FocusSession,
} from '../domain/types.ts';
import { loadAppState, loadExternalData, saveExternalData } from './persistence.ts';
import { useAppEffects } from './useAppEffects.ts';

export function useAppStore() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [externalData, setExternalData] = useState<ExternalData>(() =>
    loadExternalData(),
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  useAppEffects(state, setState, externalData);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 3200);
  }, []);

  const mutateState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      return next === prev ? prev : { ...next, updatedAt: Date.now() };
    });
  }, []);

  const addTask = useCallback(
    (input: CreateTaskInput) => {
      const created = createTask(input);
      mutateState((prev) => ({ ...prev, tasks: [created, ...prev.tasks] }));
      notify('Tarea añadida');
      return created;
    },
    [mutateState, notify],
  );

  const editTask = useCallback(
    (taskId: string, patch: UpdateTaskPatch) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? updateTask(t, patch) : t)),
      }));
      notify('Tarea actualizada');
    },
    [mutateState, notify],
  );

  const toggleTask = useCallback(
    (taskId: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? toggleTaskDone(t) : t)),
      }));
    },
    [mutateState],
  );

  const scheduleTask = useCallback(
    (taskId: string, dateKey: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? assignTaskToDate(t, dateKey) : t,
        ),
      }));
      notify('Tarea planificada');
    },
    [mutateState, notify],
  );

  const unscheduleTask = useCallback(
    (taskId: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? moveTaskToInbox(t) : t)),
      }));
      notify('Movida a bandeja');
    },
    [mutateState, notify],
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? softDeleteTask(t) : t)),
      }));
      notify('Tarea eliminada');
    },
    [mutateState, notify],
  );

  const appendSubtask = useCallback(
    (taskId: string, title: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? addSubtask(t, title) : t)),
      }));
    },
    [mutateState],
  );

  const flipSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? toggleSubtask(t, subtaskId) : t,
        ),
      }));
    },
    [mutateState],
  );

  const deleteSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      mutateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? removeSubtask(t, subtaskId) : t,
        ),
      }));
    },
    [mutateState],
  );

  const addHabit = useCallback(
    (input: CreateHabitInput) => {
      const created = createHabit(input);
      mutateState((prev) => {
        const nextHabits = [...prev.habits, created];
        const auto = ensureAutoCheckinsFromKova(
          nextHabits,
          prev.checkins,
          externalData.workouts,
        );
        return { ...prev, habits: nextHabits, checkins: auto.checkins };
      });
      notify('Hábito creado');
    },
    [mutateState, notify, externalData.workouts],
  );

  const editHabit = useCallback(
    (habitId: string, patch: UpdateHabitPatch) => {
      mutateState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === habitId ? updateHabit(h, patch) : h)),
      }));
      notify('Hábito actualizado');
    },
    [mutateState, notify],
  );

  const setHabitArchived = useCallback(
    (habitId: string, archived: boolean) => {
      mutateState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) =>
          h.id === habitId ? archiveHabit(h, archived) : h,
        ),
      }));
      notify(archived ? 'Hábito archivado' : 'Hábito restaurado');
    },
    [mutateState, notify],
  );

  const deleteHabit = useCallback(
    (habitId: string) => {
      mutateState((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => (h.id === habitId ? softDeleteHabit(h) : h)),
      }));
      notify('Hábito eliminado');
    },
    [mutateState, notify],
  );

  const toggleCheckin = useCallback(
    (habitId: string, dateKey: string) => {
      mutateState((prev) => ({
        ...prev,
        checkins: toggleHabitCheckin(prev.checkins, habitId, dateKey),
      }));
    },
    [mutateState],
  );

  const addBlock = useCallback(
    (input: CreateBlockInput) => {
      const created = createTimeBlock(input);
      mutateState((prev) => ({ ...prev, blocks: [...prev.blocks, created] }));
      notify('Bloque añadido');
    },
    [mutateState, notify],
  );

  const editBlock = useCallback(
    (blockId: string, patch: UpdateBlockPatch) => {
      mutateState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === blockId ? updateTimeBlock(b, patch) : b)),
      }));
      notify('Bloque actualizado');
    },
    [mutateState, notify],
  );

  const flipBlockDone = useCallback(
    (blockId: string) => {
      mutateState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === blockId ? toggleBlockDone(b) : b)),
      }));
    },
    [mutateState],
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      mutateState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === blockId ? softDeleteTimeBlock(b) : b)),
      }));
      notify('Bloque eliminado');
    },
    [mutateState, notify],
  );

  const recordFocusSession = useCallback(
    (session: FocusSession) => {
      mutateState((prev) => ({
        ...prev,
        focusSessions: [session, ...prev.focusSessions],
      }));
      notify(`Foco registrado (${Math.round(session.durationSec / 60)} min)`);
    },
    [mutateState, notify],
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      mutateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [mutateState],
  );

  const exportStateJson = useCallback(() => serializeAppState(state), [state]);

  const importStateJson = useCallback(
    (jsonText: string): { ok: true } | { ok: false; error: string } => {
      const parsed = parseImportedState(jsonText);
      if (!parsed.ok) return parsed;
      setState(parsed.state);
      notify('Copia de seguridad importada');
      return { ok: true };
    },
    [notify],
  );

  const replaceState = useCallback((next: AppState) => {
    setState(next);
  }, []);

  const replaceExternalData = useCallback((next: ExternalData) => {
    setExternalData(next);
    saveExternalData(next);
  }, []);

  return {
    state,
    externalData,
    toast,
    notify,
    replaceState,
    replaceExternalData,
    addTask,
    editTask,
    toggleTask,
    scheduleTask,
    unscheduleTask,
    deleteTask,
    appendSubtask,
    flipSubtask,
    deleteSubtask,
    addHabit,
    editHabit,
    setHabitArchived,
    deleteHabit,
    toggleCheckin,
    addBlock,
    editBlock,
    flipBlockDone,
    deleteBlock,
    recordFocusSession,
    updateSettings,
    exportStateJson,
    importStateJson,
  };
}

export type AppStore = ReturnType<typeof useAppStore>;
