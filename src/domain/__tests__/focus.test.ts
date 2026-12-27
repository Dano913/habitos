import { describe, expect, it } from 'vitest';
import {
  buildFocusSessionFromTimer,
  computeRemainingSec,
  createIdleTimerState,
  getFocusMinutesForDate,
  getFocusMinutesForDates,
  pauseTimer,
  resetTimer,
  setTimerTarget,
  startTimer,
} from '../focus.ts';

describe('focus timer domain', () => {
  const settings = { pomodoroWorkMin: 25, pomodoroBreakMin: 5 };

  it('tracks remaining seconds accurately across reloads using startedAt', () => {
    let timer = createIdleTimerState(settings, 'pomodoro');
    expect(timer.targetDurationSec).toBe(1500);

    const t0 = 1_700_000_000_000;
    timer = startTimer(timer, t0);
    // Simulate reload 10 minutes later
    expect(computeRemainingSec(timer, t0 + 600_000)).toBe(900);

    // Pause at 10 minutes elapsed
    timer = pauseTimer(timer, t0 + 600_000);
    expect(timer.running).toBe(false);
    expect(timer.elapsedBeforeStartSec).toBe(600);
    // Remaining does not change while paused
    expect(computeRemainingSec(timer, t0 + 900_000)).toBe(900);

    // Resume and finish
    timer = startTimer(timer, t0 + 900_000);
    expect(computeRemainingSec(timer, t0 + 1_800_000)).toBe(0);

    timer = resetTimer(timer);
    expect(computeRemainingSec(timer, t0 + 1_900_000)).toBe(1500);
  });

  it('builds a FocusSession and aggregates daily/weekly focus minutes', () => {
    const t0 = Date.UTC(2026, 11, 27, 10, 0, 0);
    let timer = createIdleTimerState(settings, 'pomodoro');
    timer = setTimerTarget(timer, {
      taskId: 't1',
      context: 'estudio',
      label: 'Repasar APIs REST',
    });
    timer = startTimer(timer, t0);

    const session = buildFocusSessionFromTimer(timer, t0 + 1500_000, true, 'fs1');
    expect(session).not.toBeNull();
    expect(session?.durationSec).toBe(1500);
    expect(session?.taskId).toBe('t1');
    expect(session?.completed).toBe(true);

    const sessions = session ? [session] : [];
    expect(getFocusMinutesForDate(sessions, session!.date)).toBe(25);
    expect(getFocusMinutesForDates(sessions, [session!.date, '2026-12-28'])).toBe(25);
  });
});
