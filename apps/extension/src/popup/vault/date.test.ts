import { describe, expect, it } from 'vitest';
import { addDays, addMonths, monthDays, weekday } from './date';

describe('days of the calendar', () => {
  it('moves by days and by months, across years', () => {
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(addMonths('2025-12-15', 1)).toBe('2026-01-15');
  });

  it('stays in a month that is shorter', () => {
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
  });

  it('lists the days of a month', () => {
    expect(monthDays('2026-02-10')).toHaveLength(28);
    expect(monthDays('2026-12-27').at(-1)).toBe('2026-12-31');
    expect(weekday('2026-12-27')).toBe(0);
  });
});
