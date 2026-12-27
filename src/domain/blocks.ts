import {
  getDurationMinutes,
  isValidDateKey,
  isValidTime,
  minutesToTime,
  parseTimeToMinutes,
} from './dates.ts';
import type { ContextId, ExternalShift, TimeBlock } from './types.ts';

export interface CreateBlockInput {
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  context?: ContextId;
  taskId?: string;
  habitId?: string;
}

export interface UpdateBlockPatch {
  date?: string;
  startTime?: string;
  endTime?: string;
  title?: string;
  context?: ContextId;
  taskId?: string | undefined;
  habitId?: string | undefined;
  done?: boolean;
}

export type TimelineSlot =
  | {
      kind: 'block';
      id: string;
      startTime: string;
      endTime: string;
      durationMin: number;
      block: TimeBlock;
      overlapsShift: boolean;
    }
  | {
      kind: 'shift';
      id: string;
      startTime: string;
      endTime: string;
      durationMin: number;
      shift: ExternalShift;
    }
  | {
      kind: 'gap';
      id: string;
      startTime: string;
      endTime: string;
      durationMin: number;
    };

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function validateTimeRange(
  startTime: string,
  endTime: string,
): { valid: boolean; error?: string } {
  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    return { valid: false, error: 'Usa el formato de hora HH:MM' };
  }
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null || end <= start) {
    return { valid: false, error: 'La hora de fin debe ser posterior a la de inicio' };
  }
  return { valid: true };
}

export function createTimeBlock(
  input: CreateBlockInput,
  now: number = Date.now(),
  id: string = generateId('blk'),
): TimeBlock {
  const title = input.title.trim();
  if (!title) {
    throw new Error('El título del bloque es obligatorio');
  }
  if (!isValidDateKey(input.date)) {
    throw new Error(`Fecha inválida: ${input.date}`);
  }
  const range = validateTimeRange(input.startTime, input.endTime);
  if (!range.valid) {
    throw new Error(range.error);
  }

  return {
    id,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    title,
    context: input.context ?? 'estudio',
    taskId: input.taskId || undefined,
    habitId: input.habitId || undefined,
    done: false,
    updatedAt: now,
  };
}

export function updateTimeBlock(
  block: TimeBlock,
  patch: UpdateBlockPatch,
  now: number = Date.now(),
): TimeBlock {
  const nextTitle = patch.title !== undefined ? patch.title.trim() : block.title;
  if (!nextTitle) {
    throw new Error('El título del bloque no puede estar vacío');
  }
  const nextDate = patch.date ?? block.date;
  if (!isValidDateKey(nextDate)) {
    throw new Error(`Fecha inválida: ${nextDate}`);
  }
  const nextStart = patch.startTime ?? block.startTime;
  const nextEnd = patch.endTime ?? block.endTime;
  const range = validateTimeRange(nextStart, nextEnd);
  if (!range.valid) {
    throw new Error(range.error);
  }

  return {
    ...block,
    date: nextDate,
    startTime: nextStart,
    endTime: nextEnd,
    title: nextTitle,
    context: patch.context ?? block.context,
    taskId: 'taskId' in patch ? patch.taskId || undefined : block.taskId,
    habitId: 'habitId' in patch ? patch.habitId || undefined : block.habitId,
    done: patch.done !== undefined ? patch.done : block.done,
    updatedAt: now,
  };
}

export function toggleBlockDone(block: TimeBlock, now: number = Date.now()): TimeBlock {
  return {
    ...block,
    done: !block.done,
    updatedAt: now,
  };
}

export function softDeleteTimeBlock(
  block: TimeBlock,
  now: number = Date.now(),
): TimeBlock {
  return {
    ...block,
    deletedAt: now,
    updatedAt: now,
  };
}

export function getLiveBlocks(blocks: TimeBlock[]): TimeBlock[] {
  return blocks.filter((b) => !b.deletedAt);
}

export function getBlocksForDate(blocks: TimeBlock[], dateKey: string): TimeBlock[] {
  return getLiveBlocks(blocks)
    .filter((b) => b.date === dateKey)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime));
}

export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  const b2 = parseTimeToMinutes(endB);
  if (a1 === null || a2 === null || b1 === null || b2 === null) return false;
  if (a2 <= a1 || b2 <= b1) return false;
  return a1 < b2 && b1 < a2;
}

export function hasShiftOverlap(
  block: Pick<TimeBlock, 'startTime' | 'endTime'>,
  shift?: ExternalShift | null,
): boolean {
  if (!shift) return false;
  // Support overnight shifts (e.g. 22:00 - 06:00) by checking until 23:59 on start day
  const shiftStart = parseTimeToMinutes(shift.startTime);
  const shiftEnd = parseTimeToMinutes(shift.endTime);
  if (shiftStart === null || shiftEnd === null) return false;

  const effectiveEnd = shiftEnd <= shiftStart ? '23:59' : shift.endTime;
  return rangesOverlap(block.startTime, block.endTime, shift.startTime, effectiveEnd);
}

export function computeTimelineSlots(
  blocks: TimeBlock[],
  shift?: ExternalShift | null,
  options?: { dayStart?: string; dayEnd?: string; minGapMin?: number },
): TimelineSlot[] {
  const dayStartMin = parseTimeToMinutes(options?.dayStart ?? '08:00') ?? 8 * 60;
  const dayEndMin = parseTimeToMinutes(options?.dayEnd ?? '22:30') ?? 22 * 60 + 30;
  const minGapMin = options?.minGapMin ?? 30;

  type RawEvent = {
    startMin: number;
    endMin: number;
    slot: Exclude<TimelineSlot, { kind: 'gap' }>;
  };

  const events: RawEvent[] = [];

  for (const blk of blocks) {
    const s = parseTimeToMinutes(blk.startTime);
    const e = parseTimeToMinutes(blk.endTime);
    if (s === null || e === null || e <= s) continue;
    events.push({
      startMin: s,
      endMin: e,
      slot: {
        kind: 'block',
        id: blk.id,
        startTime: blk.startTime,
        endTime: blk.endTime,
        durationMin: e - s,
        block: blk,
        overlapsShift: hasShiftOverlap(blk, shift),
      },
    });
  }

  if (shift) {
    const s = parseTimeToMinutes(shift.startTime);
    const rawE = parseTimeToMinutes(shift.endTime);
    if (s !== null && rawE !== null) {
      const e = rawE <= s ? 23 * 60 + 59 : rawE;
      events.push({
        startMin: s,
        endMin: e,
        slot: {
          kind: 'shift',
          id: `shift_${shift.date}_${shift.startTime}`,
          startTime: shift.startTime,
          endTime: shift.endTime,
          durationMin: rawE <= s ? 24 * 60 - s + rawE : rawE - s,
          shift,
        },
      });
    }
  }

  events.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  const result: TimelineSlot[] = [];
  let cursor = dayStartMin;

  for (const ev of events) {
    if (ev.startMin - cursor >= minGapMin) {
      result.push({
        kind: 'gap',
        id: `gap_${cursor}_${ev.startMin}`,
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(ev.startMin),
        durationMin: ev.startMin - cursor,
      });
    }
    result.push(ev.slot);
    if (ev.endMin > cursor) {
      cursor = ev.endMin;
    }
  }

  if (dayEndMin - cursor >= minGapMin) {
    result.push({
      kind: 'gap',
      id: `gap_${cursor}_${dayEndMin}`,
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(dayEndMin),
      durationMin: dayEndMin - cursor,
    });
  }

  return result;
}

export function getLargestFreeWindow(
  blocks: TimeBlock[],
  shift?: ExternalShift | null,
): { startTime: string; endTime: string; durationMin: number } | null {
  const slots = computeTimelineSlots(blocks, shift);
  let best: { startTime: string; endTime: string; durationMin: number } | null = null;
  for (const slot of slots) {
    if (slot.kind === 'gap' && (!best || slot.durationMin > best.durationMin)) {
      best = {
        startTime: slot.startTime,
        endTime: slot.endTime,
        durationMin: slot.durationMin,
      };
    }
  }
  return best;
}

export function getTotalPlannedMinutes(blocks: TimeBlock[]): number {
  return blocks.reduce((acc, b) => acc + getDurationMinutes(b.startTime, b.endTime), 0);
}
