import { describe, expect, it } from 'vitest';
import {
  getShiftForDate,
  getWorkoutsForDate,
  normalizeExternalData,
  parseKovaPayload,
  parseLesonPayload,
} from '../externalAdapters.ts';

describe('defensive read-only adapters for Leson and Kova', () => {
  it('parses valid Leson shifts and skips malformed entries without throwing', () => {
    const shifts = parseLesonPayload({
      shifts: [
        { date: '2026-12-27', startTime: '14:00', endTime: '22:00', type: 'Tarde', location: 'Centro' },
        { date: '2026-12-28', start: '06:00', end: '14:00', label: 'Mañana' },
        { date: 'bad-date', startTime: '06:00', endTime: '14:00' },
        { date: '2026-12-29', startTime: '99:99', endTime: '14:00' },
        null,
      ],
    });

    expect(shifts).toHaveLength(2);
    expect(getShiftForDate(shifts, '2026-12-27')).toEqual({
      date: '2026-12-27',
      startTime: '14:00',
      endTime: '22:00',
      type: 'Tarde',
      location: 'Centro',
    });
    expect(getShiftForDate(shifts, '2026-12-28')?.type).toBe('Mañana');

    // Graceful degradation on null/malformed payloads
    expect(parseLesonPayload(null)).toEqual([]);
    expect(parseLesonPayload({ unexpected: true })).toEqual([]);
  });

  it('parses Kova sessions & schedule defensively and resolves routine IDs', () => {
    const kova = parseKovaPayload({
      routines: [
        { id: 'r1', name: 'Torso A' },
        { id: 'r2', name: 'Pierna B' },
      ],
      schedule: {
        lun: 'r1',
        '2': { routineId: 'r2' },
        invalid: 'x',
      },
      sessions: [
        { id: 's1', date: '2026-12-27', routineId: 'r1', elapsedSec: 3120 },
        { date: '2026-12-25', name: 'Fullbody', durationMin: 45 },
        { date: 'bad-date', routineName: 'Ignorar' },
        42,
      ],
    });

    expect(kova.workouts).toHaveLength(2);
    expect(getWorkoutsForDate(kova.workouts, '2026-12-27')).toEqual([
      { id: 's1', date: '2026-12-27', routineName: 'Torso A', elapsedSec: 3120 },
    ]);
    expect(getWorkoutsForDate(kova.workouts, '2026-12-25')[0]?.elapsedSec).toBe(2700);
    expect(kova.scheduledRoutineByWeekday[0]).toBe('Torso A');
    expect(kova.scheduledRoutineByWeekday[2]).toBe('Pierna B');

    // Graceful degradation
    expect(parseKovaPayload(undefined)).toEqual({
      workouts: [],
      scheduledRoutineByWeekday: {},
    });
    expect(normalizeExternalData('corrupted')).toEqual({
      shifts: [],
      workouts: [],
      scheduledRoutineByWeekday: {},
    });
  });
});
