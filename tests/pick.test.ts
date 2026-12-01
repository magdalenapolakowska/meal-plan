import { describe, expect, it } from 'vitest';
import { pickDinner } from '../src/lib/pick';
import type { Recipe } from '../src/lib/types';

const r = (id: string, favorite = false): Recipe => ({ id, title: id, servings: 4, ingredients: [], instructions: [], favorite, createdAt: '' });

describe('pickDinner', () => {
  it('skips recipes already planned this week', () => {
    expect(pickDinner([r('a'), r('b')], new Set(['a']), () => 0)?.id).toBe('b');
  });
  it('falls back to planned ones when nothing else is left', () => {
    expect(pickDinner([r('a')], new Set(['a']), () => 0.5)?.id).toBe('a');
  });
  it('weights favourites three times', () => {
    const list = [r('a'), r('fav', true)];
    // total weight 4: [0,1) is a, [1,4) is fav
    expect(pickDinner(list, new Set(), () => 0.2)?.id).toBe('a');
    expect(pickDinner(list, new Set(), () => 0.3)?.id).toBe('fav');
  });
  it('handles an empty list', () => {
    expect(pickDinner([], new Set())).toBeUndefined();
  });
});
