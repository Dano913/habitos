const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const WEEKDAYS_MED = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const WEEKDAYS_LONG = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;
const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function toDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateKeyUTC(dateKey: string): Date {
  const match = DATE_KEY_RE.exec(dateKey);
  if (!match) {
    throw new Error(`Fecha inválida: ${dateKey}`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function addDays(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyUTC(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffDays(fromDateKey: string, toDateKeyValue: string): number {
  const fromMs = parseDateKeyUTC(fromDateKey).getTime();
  const toMs = parseDateKeyUTC(toDateKeyValue).getTime();
  return Math.round((toMs - fromMs) / 86_400_000);
}

export function getDayHeading(
  dateKey: string,
  todayKey: string,
): { title: string; subtitle: string } {
  const delta = diffDays(todayKey, dateKey);
  const longDate = formatLongDate(dateKey);
  if (delta === 0) return { title: 'Hoy', subtitle: longDate };
  if (delta === 1) return { title: 'Mañana', subtitle: longDate };
  if (delta === -1) return { title: 'Ayer', subtitle: longDate };
  const relative =
    delta > 1 ? `En ${delta} días` : `Hace ${Math.abs(delta)} días`;
  return { title: longDate, subtitle: relative };
}

export function getWeekdayIndexMonday0(dateKey: string): number {
  const day = parseDateKeyUTC(dateKey).getUTCDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1; // 0=Mon..6=Sun
}

export function getWeekStartMonday(dateKey: string): string {
  const offset = getWeekdayIndexMonday0(dateKey);
  return addDays(dateKey, -offset);
}

export function getWeekDates(weekStartMonday: string): string[] {
  const monday = getWeekStartMonday(weekStartMonday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getLastNDays(endDateKey: string, count: number): string[] {
  if (count <= 0) return [];
  return Array.from({ length: count }, (_, idx) => addDays(endDateKey, idx - (count - 1)));
}

export function getShortWeekdayLabel(dateKey: string): string {
  return WEEKDAYS_SHORT[getWeekdayIndexMonday0(dateKey)] ?? 'L';
}

export function getMediumWeekdayLabel(dateKey: string): string {
  return WEEKDAYS_MED[getWeekdayIndexMonday0(dateKey)] ?? 'Lun';
}

export function formatLongDate(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  const weekday = WEEKDAYS_LONG[getWeekdayIndexMonday0(dateKey)] ?? '';
  const month = MONTHS_SHORT[dt.getUTCMonth()] ?? '';
  return `${weekday}, ${dt.getUTCDate()} ${month}`;
}

export function formatShortDayMonth(dateKey: string): string {
  const dt = parseDateKeyUTC(dateKey);
  const month = MONTHS_SHORT[dt.getUTCMonth()] ?? '';
  return `${dt.getUTCDate()} ${month}`;
}

export function formatWeekRange(weekStartMonday: string): string {
  const dates = getWeekDates(weekStartMonday);
  const first = dates[0];
  const last = dates[6];
  if (!first || !last) return '';
  return `${formatShortDayMonth(first)} – ${formatShortDayMonth(last)}`;
}

export function isValidTime(time: string): boolean {
  return TIME_RE.test(time);
}

export function parseTimeToMinutes(time: string): number | null {
  const match = TIME_RE.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function getDurationMinutes(startTime: string, endTime: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || end <= start) return 0;
  return end - start;
}

export function formatMinutesCompact(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe} min`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatSecondsTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${pad2(mins)}:${pad2(secs)}`;
  }
  return `${pad2(mins)}:${pad2(secs)}`;
}
