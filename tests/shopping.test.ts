import { describe, expect, it } from 'vitest';
import { buildShoppingList } from '../src/lib/shopping';
import type { PlannedMeal, Recipe } from '../src/lib/types';

const recipe = (id: string, title: string, servings: number, ingredients: string[]): Recipe => ({
  id, title, servings, ingredients, instructions: [], createdAt: '2026-12-01',
});

describe('buildShoppingList', () => {
  const recipes = new Map<string, Recipe>([
    ['a', recipe('a', 'Lasagne', 4, ['500 g hakket oksekød', '2 løg', '3 dl mælk', 'salt og peber'])],
    ['b', recipe('b', 'Chili', 4, ['0,5 kg hakket oksekød', '1 løg, hakket', '1 dåse hakkede tomater (400 g)', '2 spsk olie'])],
  ]);

  it('adds up across recipes and converts units', () => {
    const meals: PlannedMeal[] = [
      { id: '1', date: '2026-12-07', recipeId: 'a', servings: 4 },
      { id: '2', date: '2026-12-08', recipeId: 'b', servings: 4 },
    ];
    const list = buildShoppingList(meals, recipes);
    const by = Object.fromEntries(list.map((l) => [l.key, l]));
    expect(by['hakket oksekød'].amount).toBe('1 kg');
    expect(by['hakket oksekød'].recipes).toEqual(['Lasagne', 'Chili']);
    expect(by['løg'].amount).toBe('3 stk');
    expect(by['mælk'].amount).toBe('3 dl');
    expect(by['hakkede tomater'].amount).toBe('1 dåse');
    expect(by['olie'].amount).toBe('2 spsk');
    expect(by['salt og peber'].amount).toBe('');
  });

  it('scales to planned servings and rounds pieces up', () => {
    const list = buildShoppingList([{ id: '1', date: '2026-12-07', recipeId: 'a', servings: 2 }], recipes);
    const by = Object.fromEntries(list.map((l) => [l.key, l]));
    expect(by['hakket oksekød'].amount).toBe('250 g');
    expect(by['løg'].amount).toBe('1 stk');
    expect(by['mælk'].amount).toBe('1,5 dl');
  });

  it('shows small volumes in spoons', () => {
    const r = new Map([['c', recipe('c', 'Curry', 4, ['1 tsk chili', '1 spsk karry', '3 spsk olie'])]]);
    const by = Object.fromEntries(buildShoppingList([{ id: '1', date: '2026-12-07', recipeId: 'c', servings: 2 }], r).map((l) => [l.key, l]));
    expect(by['chili'].amount).toBe('0,5 tsk');
    expect(by['karry'].amount).toBe('1,5 tsk');
    expect(by['olie'].amount).toBe('1,5 spsk');
  });

  it('ignores meals whose recipe was deleted', () => {
    expect(buildShoppingList([{ id: '1', date: '2026-12-07', recipeId: 'zzz', servings: 2 }], recipes)).toEqual([]);
  });
});

describe('leftovers', () => {
  it('adds nothing to the shopping list for leftover meals', () => {
    const map = new Map([['r', recipe('r', 'Suppe', 2, ['2 porrer'])]]);
    const lines = buildShoppingList(
      [
        { id: 'a', date: '2026-12-07', recipeId: 'r', servings: 4 },
        { id: 'b', date: '2026-12-08', recipeId: 'r', servings: 2, leftoverOf: 'a' },
      ],
      map,
    );
    expect(lines.map((l) => l.amount)).toEqual(['4 stk']);
  });
});
