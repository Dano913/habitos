import { describe, expect, it } from 'vitest';
import {
  computeTimelineSlots,
  createTimeBlock,
  getBlocksForDate,
  getLargestFreeWindow,
  hasShiftOverlap,
  rangesOverlap,
  softDeleteTimeBlock,
  validateTimeRange,
} from '../blocks.ts';
import type { ExternalShift } from '../types.ts';

describe('time blocks domain', () => {
  it('validates HH:MM time ranges and rejects invalid or reversed intervals', () => {
    expect(validateTimeRange('09:30', '11:00').valid).toBe(true);
    expect(validateTimeRange('11:00', '11:00').valid).toBe(false);
    expect(validateTimeRange('12:00', '11:00').valid).toBe(false);
    expect(validateTimeRange('bad', '11:00').valid).toBe(false);

    expect(() =>
      createTimeBlock({
        date: '2026-12-27',
        startTime: '14:00',
        endTime: '13:00',
        title: 'Inválido',
      }),
    ).toThrow();
  });

  it('detects overlap between blocks and Leson shifts (including overnight shifts)', () => {
    expect(rangesOverlap('09:00', '11:00', '11:00', '12:00')).toBe(false);
    expect(rangesOverlap('09:00', '11:00', '10:30', '12:00')).toBe(true);

    const afternoonShift: ExternalShift = {
      date: '2026-12-27',
      startTime: '14:00',
      endTime: '22:00',
      type: 'Tarde',
    };
    expect(hasShiftOverlap({ startTime: '12:00', endTime: '14:00' }, afternoonShift)).toBe(false);
    expect(hasShiftOverlap({ startTime: '13:30', endTime: '14:30' }, afternoonShift)).toBe(true);

    const nightShift: ExternalShift = {
      date: '2026-12-27',
      startTime: '22:00',
      endTime: '06:00',
      type: 'Noche',
    };
    expect(hasShiftOverlap({ startTime: '22:30', endTime: '23:30' }, nightShift)).toBe(true);
    expect(hasShiftOverlap({ startTime: '18:00', endTime: '20:00' }, nightShift)).toBe(false);
  });

  it('builds chronological timeline slots with shift and free gaps', () => {
    const b1 = createTimeBlock(
      { date: '2026-12-27', startTime: '09:30', endTime: '11:00', title: 'Estudio DAW' },
      100,
      'b1',
    );
    const b2 = createTimeBlock(
      { date: '2026-12-27', startTime: '13:30', endTime: '14:30', title: 'Choca turno' },
      200,
      'b2',
    );
    const deleted = softDeleteTimeBlock(
      createTimeBlock({ date: '2026-12-27', startTime: '11:00', endTime: '12:00', title: 'Borrado' }, 300, 'b3'),
      400,
    );

    const shift: ExternalShift = {
      date: '2026-12-27',
      startTime: '14:00',
      endTime: '22:00',
      type: 'Tarde',
    };

    const dayBlocks = getBlocksForDate([b2, deleted, b1], '2026-12-27');
    expect(dayBlocks.map((b) => b.id)).toEqual(['b1', 'b2']);

    const slots = computeTimelineSlots(dayBlocks, shift, {
      dayStart: '08:00',
      dayEnd: '23:00',
      minGapMin: 30,
    });

    expect(slots.map((s) => s.kind)).toEqual(['gap', 'block', 'gap', 'block', 'shift', 'gap']);
    const overlapping = slots.find((s) => s.kind === 'block' && s.id === 'b2');
    expect(overlapping?.kind === 'block' && overlapping.overlapsShift).toBe(true);

    const largest = getLargestFreeWindow(dayBlocks, shift);
    expect(largest).toEqual({ startTime: '11:00', endTime: '13:30', durationMin: 150 });
  });
});
