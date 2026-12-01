import { describe, expect, it } from 'vitest';
import { isoWeek, mondayOf, toIsoDate, weekKey } from '../src/lib/dates';

describe('dates', () => {
  it('finds the Monday of a week', () => {
    expect(toIsoDate(mondayOf(new Date(2026, 11, 1)))).toBe('2026-11-30'); // Tuesday 1 Dec 2026
    expect(toIsoDate(mondayOf(new Date(2026, 11, 6)))).toBe('2026-11-30'); // Sunday
  });
  it('computes ISO week numbers across year ends', () => {
    expect(isoWeek(new Date(2026, 11, 1))).toEqual({ year: 2026, week: 49 });
    expect(isoWeek(new Date(2027, 0, 1))).toEqual({ year: 2026, week: 53 });
    expect(weekKey(new Date(2027, 0, 4))).toBe('2027-W01');
  });
});
