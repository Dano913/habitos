import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildFocusSessionFromTimer,
  computeRemainingSec,
  getPresetDurationsSec,
  pauseTimer,
  resetTimer,
  setTimerTarget,
  startTimer,
  type ActiveTimerState,
  type FocusTarget,
} from '../domain/focus.ts';
import type { AppSettings, FocusMode, FocusSession } from '../domain/types.ts';
import { loadActiveTimer, saveActiveTimer } from './persistence.ts';

function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context restrictions
  }
}

interface UseFocusTimerOptions {
  settings: Pick<
    AppSettings,
    'pomodoroWorkMin' | 'pomodoroBreakMin' | 'soundEnabled'
  >;
  onSessionComplete: (session: FocusSession) => void;
}

/**
 * Isolated focus timer hook.
 * Only components calling this hook (FocusBar) re-render every second while running,
 * keeping the main views free of per-second re-renders.
 */
export function useFocusTimer({
  settings,
  onSessionComplete,
}: UseFocusTimerOptions) {
  const [timer, setTimer] = useState<ActiveTimerState>(() =>
    loadActiveTimer(settings),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [customMin, setCustomMin] = useState<number>(15);
  const completedRef = useRef<boolean>(false);

  // Persist timer state so reloads preserve exact remaining time via startedAt
  useEffect(() => {
    saveActiveTimer(timer);
  }, [timer]);

  // Isolated 1-second tick ONLY while running
  useEffect(() => {
    if (!timer.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.running]);

  const remainingSec = computeRemainingSec(timer, nowMs);

  // Handle natural completion when countdown hits 0
  useEffect(() => {
    if (!timer.running || remainingSec > 0) {
      completedRef.current = false;
      return;
    }
    if (completedRef.current) return;
    completedRef.current = true;

    const finishTime = Date.now();
    if (settings.soundEnabled) {
      playCompletionChime();
    }
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification(
        timer.phase === 'work' ? 'Bloque de foco completado' : 'Descanso terminado',
        { body: timer.label },
      );
    }

    if (timer.phase === 'work') {
      const session = buildFocusSessionFromTimer(timer, finishTime, true);
      if (session) onSessionComplete(session);
      const { breakSec } = getPresetDurationsSec(timer.mode, settings, customMin);
      setTimer((prev) => ({
        ...resetTimer(prev, breakSec),
        phase: 'break',
      }));
    } else {
      const { workSec } = getPresetDurationsSec(timer.mode, settings, customMin);
      setTimer((prev) => ({
        ...resetTimer(prev, workSec),
        phase: 'work',
      }));
    }
  }, [
    timer,
    remainingSec,
    settings,
    customMin,
    onSessionComplete,
  ]);

  const toggleRun = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setTimer((prev) => (prev.running ? pauseTimer(prev, now) : startTimer(prev, now)));
  }, []);

  const reset = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const { workSec, breakSec } = getPresetDurationsSec(
      timer.mode,
      settings,
      customMin,
    );
    setTimer((prev) =>
      resetTimer(prev, prev.phase === 'work' ? workSec : breakSec),
    );
  }, [timer.mode, settings, customMin]);

  const selectMode = useCallback(
    (mode: FocusMode, customMinutesOverride?: number) => {
      const nextCustom = customMinutesOverride ?? customMin;
      if (customMinutesOverride !== undefined) {
        setCustomMin(nextCustom);
      }
      const { workSec } = getPresetDurationsSec(mode, settings, nextCustom);
      setTimer((prev) => ({
        ...resetTimer(prev, workSec),
        mode,
        phase: 'work',
      }));
    },
    [settings, customMin],
  );

  const togglePhase = useCallback(() => {
    const { workSec, breakSec } = getPresetDurationsSec(
      timer.mode,
      settings,
      customMin,
    );
    setTimer((prev) => {
      const nextPhase = prev.phase === 'work' ? 'break' : 'work';
      return {
        ...resetTimer(prev, nextPhase === 'work' ? workSec : breakSec),
        phase: nextPhase,
      };
    });
  }, [timer.mode, settings, customMin]);

  const loadTarget = useCallback((target: FocusTarget, autoStart: boolean = false) => {
    const now = Date.now();
    setNowMs(now);
    setTimer((prev) => {
      const targeted = setTimerTarget(prev, target);
      return autoStart && !targeted.running ? startTimer(targeted, now) : targeted;
    });
  }, []);

  const clearTarget = useCallback(() => {
    setTimer((prev) =>
      setTimerTarget(prev, {
        context: 'estudio',
        label: 'Sesión de foco libre',
      }),
    );
  }, []);

  const finishEarly = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const session = buildFocusSessionFromTimer(timer, now, false);
    if (session) {
      onSessionComplete(session);
    }
    const { workSec } = getPresetDurationsSec(timer.mode, settings, customMin);
    setTimer((prev) => ({
      ...resetTimer(prev, workSec),
      phase: 'work',
    }));
  }, [timer, onSessionComplete, settings, customMin]);

  return {
    timer,
    remainingSec,
    customMin,
    toggleRun,
    reset,
    selectMode,
    togglePhase,
    loadTarget,
    clearTarget,
    finishEarly,
  };
}
