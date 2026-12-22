import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysYMD,
  addHabit,
  calculateBestStreak,
  calculateStreak,
  deleteHabit,
  emptyState,
  getDueReminders,
  getStats,
  getWorkoutSummary,
  isReminderDue,
  isValidYMD,
  lastNDays,
  mergeStates,
  normalizeState,
  toggleCheckin,
  updateHabit,
} from '../src/logic.js';

const NOW = Date.parse('2026-12-22T10:00:00Z');

test('helpers de fecha validan, suman días y generan últimos N días', () => {
  assert.equal(isValidYMD('2026-12-22'), true);
  assert.equal(isValidYMD('2026-02-30'), false);
  assert.equal(addDaysYMD('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysYMD('2026-03-01', -1), '2026-02-28');
  assert.deepEqual(lastNDays('2026-12-22', 3), ['2026-12-20', '2026-12-21', '2026-12-22']);
});

test('normalizeState limpia hábitos y checkins inválidos', () => {
  const s = normalizeState({
    updatedAt: 9,
    habits: [
      { id: 'h1', name: 'Leer', emoji: '📚', color: '#112233', createdAt: 5 },
      { id: 'h1', name: 'Duplicado' },
      { id: 'h2', name: '' },
    ],
    checkins: { h1: ['2026-12-22', 'mal', '2026-12-21', '2026-12-22'], h2: ['2026-12-22'] },
  });
  assert.equal(s.habits.length, 1);
  assert.equal(s.habits[0].name, 'Leer');
  assert.deepEqual(s.checkins.h1, ['2026-12-21', '2026-12-22']);
  assert.deepEqual(s.checkins.h2, undefined);
});

test('addHabit valida y crea; updateHabit y deleteHabit funcionan', () => {
  assert.throws(() => addHabit(emptyState(), { name: '  ' }), /obligatorio/);
  let s = addHabit(emptyState(), { name: 'Correr', emoji: '🏃', color: '#ff0000' }, { nowMs: NOW, id: 'h1' });
  assert.equal(s.habits.length, 1);
  assert.equal(s.checkins.h1.length, 0);
  s = updateHabit(s, 'h1', { name: 'Correr 5k', color: 'mal' }, NOW + 1);
  assert.equal(s.habits[0].name, 'Correr 5k');
  assert.equal(s.habits[0].color, '#34d399');
  s = toggleCheckin(s, 'h1', '2026-12-22', NOW + 2);
  s = deleteHabit(s, 'h1', NOW + 3);
  assert.equal(s.habits.length, 0);
  assert.equal(s.checkins.h1, undefined);
  assert.throws(() => updateHabit(s, 'h1', { name: 'X' }), /no encontrado/);
});

test('toggleCheckin añade y quita fechas válidas sin duplicados', () => {
  let s = addHabit(emptyState(), { name: 'Agua' }, { nowMs: NOW, id: 'h1' });
  s = toggleCheckin(s, 'h1', '2026-12-22', NOW);
  s = toggleCheckin(s, 'h1', '2026-12-21', NOW);
  assert.deepEqual(s.checkins.h1, ['2026-12-21', '2026-12-22']);
  s = toggleCheckin(s, 'h1', '2026-12-22', NOW);
  assert.deepEqual(s.checkins.h1, ['2026-12-21']);
  assert.throws(() => toggleCheckin(s, 'h1', 'fecha'), /Fecha no válida/);
  assert.throws(() => toggleCheckin(s, 'nope', '2026-12-22'), /no encontrado/);
});

test('calculateStreak cuenta racha desde hoy o ayer y corta con huecos', () => {
  assert.equal(calculateStreak([], '2026-12-22'), 0);
  assert.equal(calculateStreak(['2026-12-22'], '2026-12-22'), 1);
  assert.equal(calculateStreak(['2026-12-20', '2026-12-21', '2026-12-22'], '2026-12-22'), 3);
  assert.equal(calculateStreak(['2026-12-19', '2026-12-20', '2026-12-21'], '2026-12-22'), 3);
  assert.equal(calculateStreak(['2026-12-20', '2026-12-22'], '2026-12-22'), 1);
  assert.equal(calculateStreak(['2026-12-19', '2026-12-20'], '2026-12-22'), 0);
});

test('calculateBestStreak encuentra la mejor racha histórica', () => {
  assert.equal(calculateBestStreak([]), 0);
  assert.equal(calculateBestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']), 3);
  assert.equal(calculateBestStreak(['2026-12-31', '2027-01-01']), 2);
});

test('getStats resume hábitos, hechos hoy y rachas', () => {
  let s = addHabit(emptyState(), { name: 'Leer' }, { nowMs: NOW, id: 'h1' });
  s = addHabit(s, { name: 'Correr' }, { nowMs: NOW, id: 'h2' });
  s = toggleCheckin(s, 'h1', '2026-12-21', NOW);
  s = toggleCheckin(s, 'h1', '2026-12-22', NOW);
  const stats = getStats(s, '2026-12-22');
  assert.equal(stats.totalHabits, 2);
  assert.equal(stats.doneToday, 1);
  assert.equal(stats.bestStreak, 2);
  const h1 = stats.habitStats.find((h) => h.id === 'h1');
  assert.equal(h1.streak, 2);
  assert.equal(h1.checkedToday, true);
});

test('mergeStates une hábitos y checkins locales/remotos', () => {
  let a = addHabit(emptyState(), { name: 'Leer' }, { nowMs: NOW, id: 'h1' });
  a = toggleCheckin(a, 'h1', '2026-12-21', NOW);
  let b = addHabit(emptyState(), { name: 'Leer bis' }, { nowMs: NOW + 5, id: 'h1' });
  b = addHabit(b, { name: 'Correr' }, { nowMs: NOW, id: 'h2' });
  b = toggleCheckin(b, 'h1', '2026-12-22', NOW + 6);
  const merged = mergeStates(a, b);
  assert.equal(merged.habits.length, 2);
  assert.equal(merged.habits.find((h) => h.id === 'h1').name, 'Leer bis');
  assert.deepEqual(merged.checkins.h1, ['2026-12-21', '2026-12-22']);
  assert.deepEqual(merged.checkins.h2, []);
});

test('normalizeHabit valida reminderTime y addHabit lo conserva', () => {
  let s = addHabit(emptyState(), { name: 'Leer', reminderTime: '20:30' }, { nowMs: NOW, id: 'h1' });
  assert.equal(s.habits[0].reminderTime, '20:30');
  s = updateHabit(s, 'h1', { reminderTime: '99:99' }, NOW + 1);
  assert.equal(s.habits[0].reminderTime, '');
  s = updateHabit(s, 'h1', { reminderTime: '07:05' }, NOW + 2);
  assert.equal(s.habits[0].reminderTime, '07:05');
});

test('isReminderDue y getDueReminders respetan hora, checkin y notificadas', () => {
  assert.equal(isReminderDue('20:00', '19:59'), false);
  assert.equal(isReminderDue('20:00', '20:00'), true);
  assert.equal(isReminderDue('20:00', '21:30'), true);
  assert.equal(isReminderDue('', '20:00'), false);
  assert.equal(isReminderDue('20:00', 'mal'), false);

  let s = addHabit(emptyState(), { name: 'Leer', reminderTime: '20:00' }, { nowMs: NOW, id: 'h1' });
  s = addHabit(s, { name: 'Correr', reminderTime: '07:00' }, { nowMs: NOW, id: 'h2' });
  s = toggleCheckin(s, 'h1', '2026-12-22', NOW);
  assert.deepEqual(getDueReminders(s, '2026-12-22', '06:30'), []);
  assert.deepEqual(getDueReminders(s, '2026-12-22', '20:15'), ['h2']);
  assert.deepEqual(getDueReminders(s, '2026-12-22', '20:15', ['h2:2026-12-22']), []);
});

test('getWorkoutSummary resume sesiones de Kova', () => {
  assert.deepEqual(getWorkoutSummary(null), { count: 0, lastDate: '', totalElapsedSec: 0 });
  const summary = getWorkoutSummary({
    sessions: [
      { date: '2026-12-20', elapsedSec: 1800 },
      { date: '2026-12-22', elapsedSec: 2400 },
      { date: 'mal', elapsedSec: 'x' },
    ],
  });
  assert.equal(summary.count, 3);
  assert.equal(summary.lastDate, '2026-12-22');
  assert.equal(summary.totalElapsedSec, 4200);
});
