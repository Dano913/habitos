import { isValidDateKey, isValidTime, toDateKey } from './dates.ts';
import type {
  ExternalData,
  ExternalShift,
  ExternalWorkoutSession,
} from './types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return null;
}

function extractDateKey(obj: Record<string, unknown>): string | null {
  const direct = readString(obj, ['date', 'day', 'dateKey']);
  if (direct) {
    const prefix = direct.slice(0, 10);
    if (isValidDateKey(prefix)) return prefix;
  }

  const ts = obj.startedAt ?? obj.timestamp ?? obj.completedAt;
  if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
    return toDateKey(new Date(ts));
  }
  if (typeof ts === 'string' && ts.trim()) {
    const prefix = ts.trim().slice(0, 10);
    if (isValidDateKey(prefix)) return prefix;
  }
  return null;
}

/**
 * Defensive read-only adapter for Leson (`shifts:ro`).
 * Tolerates partial, renamed or malformed payloads without throwing.
 */
export function parseLesonPayload(raw: unknown): ExternalShift[] {
  if (!raw) return [];

  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.shifts)
      ? raw.shifts
      : [];

  const byDate = new Map<string, ExternalShift>();

  for (const item of list) {
    if (!isRecord(item)) continue;
    const date = extractDateKey(item);
    const startTime = readString(item, ['startTime', 'start', 'horaInicio']);
    const endTime = readString(item, ['endTime', 'end', 'horaFin']);

    if (!date || !startTime || !endTime) continue;
    if (!isValidTime(startTime) || !isValidTime(endTime)) continue;

    const type =
      readString(item, ['type', 'shiftType', 'label', 'name']) ?? 'Turno';
    const location = readString(item, ['location', 'site', 'centro']) ?? undefined;

    byDate.set(date, {
      date,
      startTime,
      endTime,
      type,
      location,
    });
  }

  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function parseWeekdayKey(key: string): number | null {
  const lower = key.trim().toLowerCase();
  const map: Record<string, number> = {
    '0': 0,
    '1': 1,
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    mon: 0,
    lun: 0,
    lunes: 0,
    tue: 1,
    mar: 1,
    martes: 1,
    wed: 2,
    mie: 2,
    mié: 2,
    miercoles: 2,
    miércoles: 2,
    thu: 3,
    jue: 3,
    jueves: 3,
    fri: 4,
    vie: 4,
    viernes: 4,
    sat: 5,
    sab: 5,
    sáb: 5,
    sabado: 5,
    sábado: 5,
    sun: 6,
    dom: 6,
    domingo: 6,
  };
  return lower in map ? (map[lower] ?? null) : null;
}

/**
 * Defensive read-only adapter for Kova (`ironlog:ro`).
 * Tolerates partial, renamed or malformed payloads without throwing.
 */
export function parseKovaPayload(raw: unknown): {
  workouts: ExternalWorkoutSession[];
  scheduledRoutineByWeekday: Record<number, string>;
} {
  const empty = { workouts: [], scheduledRoutineByWeekday: {} };
  if (!isRecord(raw) && !Array.isArray(raw)) return empty;

  const rawSessions = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.sessions)
      ? raw.sessions
      : Array.isArray(raw.workouts)
        ? raw.workouts
        : [];

  const routineNameById = new Map<string, string>();
  if (isRecord(raw) && Array.isArray(raw.routines)) {
    for (const r of raw.routines) {
      if (!isRecord(r)) continue;
      const id = readString(r, ['id']);
      const name = readString(r, ['name', 'title']);
      if (id && name) routineNameById.set(id, name);
    }
  }

  const seenIds = new Set<string>();
  const workouts: ExternalWorkoutSession[] = [];

  for (let i = 0; i < rawSessions.length; i += 1) {
    const item = rawSessions[i];
    if (!isRecord(item)) continue;
    const date = extractDateKey(item);
    if (!date) continue;

    const routineId = readString(item, ['routineId']);
    const routineName =
      readString(item, ['routineName', 'name', 'title']) ??
      (routineId ? routineNameById.get(routineId) : undefined) ??
      'Entreno';

    const elapsedSecRaw = item.elapsedSec ?? item.durationSec;
    const durationMinRaw = item.durationMin;
    let elapsedSec: number | undefined;
    if (typeof elapsedSecRaw === 'number' && Number.isFinite(elapsedSecRaw) && elapsedSecRaw > 0) {
      elapsedSec = Math.round(elapsedSecRaw);
    } else if (
      typeof durationMinRaw === 'number' &&
      Number.isFinite(durationMinRaw) &&
      durationMinRaw > 0
    ) {
      elapsedSec = Math.round(durationMinRaw * 60);
    }

    const id = readString(item, ['id']) ?? `kova_${date}_${i}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    workouts.push({ id, date, routineName, elapsedSec });
  }

  workouts.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

  const scheduledRoutineByWeekday: Record<number, string> = {};
  if (isRecord(raw) && isRecord(raw.schedule)) {
    for (const [key, val] of Object.entries(raw.schedule)) {
      const idx = parseWeekdayKey(key);
      if (idx === null) continue;
      if (typeof val === 'string' && val.trim()) {
        const resolved = routineNameById.get(val.trim()) ?? val.trim();
        scheduledRoutineByWeekday[idx] = resolved;
      } else if (isRecord(val)) {
        const name =
          readString(val, ['routineName', 'name', 'title']) ??
          (readString(val, ['routineId'])
            ? routineNameById.get(readString(val, ['routineId']) ?? '')
            : undefined);
        if (name) scheduledRoutineByWeekday[idx] = name;
      }
    }
  }

  return { workouts, scheduledRoutineByWeekday };
}

export function createEmptyExternalData(): ExternalData {
  return {
    shifts: [],
    workouts: [],
    scheduledRoutineByWeekday: {},
  };
}

export function normalizeExternalData(raw: unknown): ExternalData {
  if (!isRecord(raw)) return createEmptyExternalData();
  const shifts = parseLesonPayload(raw.shifts);
  const kova = parseKovaPayload({
    sessions: raw.workouts ?? raw.sessions,
    schedule: raw.scheduledRoutineByWeekday ?? raw.schedule,
    routines: raw.routines,
  });
  return {
    shifts,
    workouts: kova.workouts,
    scheduledRoutineByWeekday: kova.scheduledRoutineByWeekday,
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : undefined,
  };
}

export function getShiftForDate(
  shifts: ExternalShift[],
  dateKey: string,
): ExternalShift | null {
  return shifts.find((s) => s.date === dateKey) ?? null;
}

export function getWorkoutsForDate(
  workouts: ExternalWorkoutSession[],
  dateKey: string,
): ExternalWorkoutSession[] {
  return workouts.filter((w) => w.date === dateKey);
}
