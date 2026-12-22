// Lógica pura de Hábitos (sin DOM, testable en Node).

export const SCHEMA_VERSION = 1;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFAULT_COLOR = '#34d399';

export function emptyState() {
  return { schemaVersion: SCHEMA_VERSION, updatedAt: 0, habits: [], checkins: {} };
}

export function isValidYMD(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function todayYMD(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDaysYMD(ymd, delta) {
  if (!isValidYMD(ymd)) throw new Error('Fecha no válida.');
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + Number(delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function lastNDays(today, n = 7) {
  const count = Math.max(1, Math.min(31, Math.floor(Number(n) || 7)));
  const out = [];
  for (let i = count - 1; i >= 0; i--) out.push(addDaysYMD(today, -i));
  return out;
}

export function normalizeHabit(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? '').trim();
  const name = String(raw.name ?? '').trim().slice(0, 60);
  if (!id || !name) return null;
  const emoji = String(raw.emoji ?? '✅').trim().slice(0, 8) || '✅';
  const color = COLOR_RE.test(String(raw.color ?? '')) ? String(raw.color) : DEFAULT_COLOR;
  const reminderTime = TIME_RE.test(String(raw.reminderTime ?? '')) ? String(raw.reminderTime) : '';
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : 0;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : createdAt;
  return { id: id.slice(0, 120), name, emoji, color, reminderTime, createdAt, updatedAt };
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return emptyState();
  const habits = Array.isArray(raw.habits) ? raw.habits.map(normalizeHabit).filter(Boolean) : [];
  const seen = new Set();
  const uniqueHabits = [];
  for (const habit of habits) {
    if (seen.has(habit.id)) continue;
    seen.add(habit.id);
    uniqueHabits.push(habit);
  }
  const checkins = {};
  const rawCheckins = raw.checkins && typeof raw.checkins === 'object' ? raw.checkins : {};
  for (const habit of uniqueHabits) {
    const dates = Array.isArray(rawCheckins[habit.id]) ? rawCheckins[habit.id] : [];
    checkins[habit.id] = Array.from(new Set(dates.filter(isValidYMD))).sort();
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Number.isFinite(Number(raw.updatedAt)) ? Number(raw.updatedAt) : 0,
    habits: uniqueHabits,
    checkins,
  };
}

function makeId(nowMs, random) {
  return `habit_${nowMs.toString(36)}_${Math.floor(random * 1e6).toString(36)}`;
}

export function addHabit(state, input, opts = {}) {
  const nowMs = opts.nowMs ?? Date.now();
  const name = String(input?.name ?? '').trim();
  if (!name) throw new Error('El nombre del hábito es obligatorio.');
  if (name.length > 60) throw new Error('El nombre es demasiado largo (máx. 60).');
  const id = opts.id || makeId(nowMs, opts.random ?? Math.random());
  const habit = normalizeHabit({
    id,
    name,
    emoji: input.emoji,
    color: input.color,
    reminderTime: input.reminderTime,
    createdAt: nowMs,
    updatedAt: nowMs,
  });
  const base = normalizeState(state);
  if (base.habits.some((h) => h.id === id)) throw new Error('Hábito duplicado.');
  return {
    ...base,
    updatedAt: nowMs,
    habits: [...base.habits.filter((h) => h.id !== id), habit],
    checkins: { ...base.checkins, [id]: base.checkins[id] || [] },
  };
}

export function updateHabit(state, id, patch, nowMs = Date.now()) {
  const base = normalizeState(state);
  const current = base.habits.find((h) => h.id === id);
  if (!current) throw new Error('Hábito no encontrado.');
  const nextName = patch.name !== undefined ? String(patch.name).trim() : current.name;
  if (!nextName) throw new Error('El nombre del hábito es obligatorio.');
  const updated = normalizeHabit({
    ...current,
    ...patch,
    id,
    name: nextName,
    createdAt: current.createdAt,
    updatedAt: nowMs,
  });
  return {
    ...base,
    updatedAt: nowMs,
    habits: base.habits.map((h) => (h.id === id ? updated : h)),
  };
}

export function deleteHabit(state, id, nowMs = Date.now()) {
  const base = normalizeState(state);
  const checkins = { ...base.checkins };
  delete checkins[id];
  return {
    ...base,
    updatedAt: nowMs,
    habits: base.habits.filter((h) => h.id !== id),
    checkins,
  };
}

export function toggleCheckin(state, habitId, date, nowMs = Date.now()) {
  const base = normalizeState(state);
  if (!base.habits.some((h) => h.id === habitId)) throw new Error('Hábito no encontrado.');
  if (!isValidYMD(date)) throw new Error('Fecha no válida (YYYY-MM-DD).');
  const current = base.checkins[habitId] || [];
  const exists = current.includes(date);
  const next = exists ? current.filter((d) => d !== date) : [...current, date];
  next.sort();
  return {
    ...base,
    updatedAt: nowMs,
    checkins: { ...base.checkins, [habitId]: Array.from(new Set(next)) },
  };
}

export function isChecked(state, habitId, date) {
  const normal = normalizeState(state);
  return Boolean(normal.checkins[habitId]?.includes(date));
}

export function calculateStreak(dates, today) {
  const set = new Set((Array.isArray(dates) ? dates : []).filter(isValidYMD));
  if (!set.size || !isValidYMD(today)) return 0;
  let cursor = set.has(today) ? today : addDaysYMD(today, -1);
  if (!set.has(cursor)) return 0;
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = addDaysYMD(cursor, -1);
  }
  return count;
}

export function calculateBestStreak(dates) {
  const sorted = Array.from(new Set((Array.isArray(dates) ? dates : []).filter(isValidYMD))).sort();
  let best = 0;
  let current = 0;
  let prev = null;
  for (const date of sorted) {
    if (prev && addDaysYMD(prev, 1) === date) current++;
    else current = 1;
    if (current > best) best = current;
    prev = date;
  }
  return best;
}

export function getStats(state, today) {
  const base = normalizeState(state);
  const day = isValidYMD(today) ? today : todayYMD();
  const habitStats = base.habits.map((habit) => {
    const dates = base.checkins[habit.id] || [];
    return {
      ...habit,
      streak: calculateStreak(dates, day),
      best: calculateBestStreak(dates),
      checkedToday: dates.includes(day),
    };
  });
  return {
    totalHabits: habitStats.length,
    doneToday: habitStats.filter((h) => h.checkedToday).length,
    bestStreak: habitStats.reduce((max, h) => Math.max(max, h.best), 0),
    habitStats,
  };
}

export function mergeStates(local, remote) {
  const a = normalizeState(local);
  const b = normalizeState(remote);
  const map = new Map();
  for (const habit of a.habits) map.set(habit.id, habit);
  for (const habit of b.habits) {
    const existing = map.get(habit.id);
    if (!existing || (habit.updatedAt || 0) >= (existing.updatedAt || 0)) map.set(habit.id, habit);
  }
  const habits = Array.from(map.values());
  const checkins = {};
  for (const habit of habits) {
    const dates = new Set([...(a.checkins[habit.id] || []), ...(b.checkins[habit.id] || [])]);
    checkins[habit.id] = Array.from(dates).sort();
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0),
    habits,
    checkins,
  };
}

export function isReminderDue(reminderTime, nowHHMM) {
  if (!TIME_RE.test(String(reminderTime ?? ''))) return false;
  if (!TIME_RE.test(String(nowHHMM ?? ''))) return false;
  return nowHHMM >= reminderTime;
}

export function getDueReminders(state, today, nowHHMM, notifiedKeys = []) {
  const done = new Set(Array.isArray(notifiedKeys) ? notifiedKeys : []);
  const stats = getStats(state, today);
  return stats.habitStats
    .filter((habit) => {
      if (!habit.reminderTime || habit.checkedToday) return false;
      if (!isReminderDue(habit.reminderTime, nowHHMM)) return false;
      return !done.has(`${habit.id}:${today}`);
    })
    .map((habit) => habit.id);
}

export function getWorkoutSummary(gymState) {
  const sessions = Array.isArray(gymState?.sessions) ? gymState.sessions : [];
  const dates = sessions
    .map((s) => String(s?.date ?? '').slice(0, 10))
    .filter(isValidYMD)
    .sort();
  const totalElapsedSec = sessions.reduce((sum, s) => {
    const n = Number(s?.elapsedSec);
    return sum + (Number.isFinite(n) && n > 0 ? n : 0);
  }, 0);
  return { count: sessions.length, lastDate: dates.length ? dates[dates.length - 1] : '', totalElapsedSec };
}
