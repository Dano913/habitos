import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { toDateKey } from '../domain/dates.ts';
import { ensureAutoCheckinsFromKova, getActiveHabits } from '../domain/habits.ts';
import type { AppState, ExternalData } from '../domain/types.ts';
import {
  hasNotifiedToday,
  markNotifiedToday,
  saveAppState,
} from './persistence.ts';

export function useAppEffects(
  state: AppState,
  setState: Dispatch<SetStateAction<AppState>>,
  externalData: ExternalData,
) {
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const theme = state.settings.theme;
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#f4f6f9' : '#05080c');
    }
  }, [state.settings.theme]);

  useEffect(() => {
    if (externalData.workouts.length === 0) return;
    setState((prev) => {
      const res = ensureAutoCheckinsFromKova(
        prev.habits,
        prev.checkins,
        externalData.workouts,
      );
      if (res.addedCount === 0) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        checkins: res.checkins,
      };
    });
  }, [externalData.workouts, setState]);

  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    const checkReminders = () => {
      if (Notification.permission !== 'granted') return;
      const now = new Date();
      const todayKey = toDateKey(now);
      const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const activeHabits = getActiveHabits(state.habits);

      for (const habit of activeHabits) {
        if (!habit.reminderTime || habit.reminderTime !== currentHHMM) continue;
        const doneToday = (state.checkins[habit.id] ?? []).includes(todayKey);
        if (doneToday || hasNotifiedToday(habit.id, todayKey)) continue;

        markNotifiedToday(habit.id, todayKey);
        new Notification('Recordatorio de hábito', {
          body: habit.name,
        });
      }
    };

    const intervalId = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(intervalId);
  }, [state.habits, state.checkins]);
}
