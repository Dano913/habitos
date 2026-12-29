import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatMinutesCompact,
  formatSecondsTimer,
  getDayHeading,
  getDurationMinutes,
  getLastNDays,
  getWeekDates,
  getWeekStartMonday,
  getWeekdayIndexMonday0,
  isValidDateKey,
  isValidTime,
  minutesToTime,
  parseTimeToMinutes,
} from '../dates.ts';

describe('dates domain helpers', () => {
  it('validates real calendar date keys and rejects impossible dates', () => {
    expect(isValidDateKey('2026-12-27')).toBe(true);
    expect(isValidDateKey('2024-02-29')).toBe(true); // leap year
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('27-12-2026')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('computes Monday week starts and 7-day ranges accurately', () => {
    // 2026-12-27 is Sunday -> Monday is 2026-12-21
    expect(getWeekdayIndexMonday0('2026-12-21')).toBe(0);
    expect(getWeekdayIndexMonday0('2026-12-27')).toBe(6);
    expect(getWeekStartMonday('2026-12-27')).toBe('2026-12-21');
    expect(getWeekDates('2026-12-27')).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
    expect(getLastNDays('2026-12-27', 3)).toEqual([
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ]);
  });

  it('validates and converts HH:MM time strings', () => {
    expect(isValidTime('09:30')).toBe(true);
    expect(isValidTime('23:59')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('9:30')).toBe(false);

    expect(parseTimeToMinutes('09:30')).toBe(570);
    expect(minutesToTime(570)).toBe('09:30');
    expect(getDurationMinutes('09:30', '11:00')).toBe(90);
    expect(getDurationMinutes('11:00', '09:30')).toBe(0);
    expect(formatMinutesCompact(45)).toBe('45 min');
    expect(formatMinutesCompact(90)).toBe('1h 30m');
    expect(formatMinutesCompact(120)).toBe('2h');
    expect(formatSecondsTimer(1500)).toBe('25:00');
    expect(formatSecondsTimer(3665)).toBe('1:01:05');
  });

  it('computes day differences and relative day headings', () => {
    expect(diffDays('2026-12-29', '2026-12-29')).toBe(0);
    expect(diffDays('2026-12-29', '2026-12-30')).toBe(1);
    expect(diffDays('2026-12-29', '2026-12-28')).toBe(-1);
    expect(diffDays('2026-12-29', '2027-01-01')).toBe(3);

    expect(getDayHeading('2026-12-29', '2026-12-29')).toEqual({
      title: 'Hoy',
      subtitle: 'Martes, 29 dic',
    });
    expect(getDayHeading('2026-12-30', '2026-12-29')).toEqual({
      title: 'Mañana',
      subtitle: 'Miércoles, 30 dic',
    });
    expect(getDayHeading('2026-12-28', '2026-12-29')).toEqual({
      title: 'Ayer',
      subtitle: 'Lunes, 28 dic',
    });
    expect(getDayHeading('2027-01-01', '2026-12-29')).toEqual({
      title: 'Viernes, 1 ene',
      subtitle: 'En 3 días',
    });
    expect(getDayHeading('2026-12-25', '2026-12-29')).toEqual({
      title: 'Viernes, 25 dic',
      subtitle: 'Hace 4 días',
    });
  });
});
