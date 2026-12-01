import { describe, expect, it } from 'vitest';
import { parseIngredient, parseNumber } from '../src/lib/ingredients';

describe('parseNumber', () => {
  it.each([
    ['2', 2], ['1,5', 1.5], ['1.5', 1.5], ['½', 0.5], ['1½', 1.5], ['1 1/2', 1.5], ['3/4', 0.75], ['x', null],
  ])('%s -> %s', (input, expected) => expect(parseNumber(input)).toBe(expected));
});

describe('parseIngredient', () => {
  it('parses grams', () => {
    const p = parseIngredient('400 g hakket oksekød');
    expect(p).toMatchObject({ quantity: 400, name: 'hakket oksekød' });
    expect(p.unit?.key).toBe('g');
  });
  it('parses volume and spoons', () => {
    expect(parseIngredient('2 dl mælk').unit?.key).toBe('dl');
    expect(parseIngredient('½ tsk salt')).toMatchObject({ quantity: 0.5, name: 'salt' });
    expect(parseIngredient('1 spsk olivenolie').unit?.toBase).toBe(15);
  });
  it('takes the upper bound of a range', () => {
    expect(parseIngredient('2-3 fed hvidløg')).toMatchObject({ quantity: 3, name: 'hvidløg' });
  });
  it('keeps notes in brackets and after commas', () => {
    expect(parseIngredient('1 dåse hakkede tomater (400 g)')).toMatchObject({
      quantity: 1, name: 'hakkede tomater', note: '400 g',
    });
    expect(parseIngredient('2 løg, finthakket')).toMatchObject({ quantity: 2, unit: null, name: 'løg', note: 'finthakket' });
  });
  it('handles lines without quantity', () => {
    expect(parseIngredient('salt og peber')).toMatchObject({ quantity: null, unit: null, name: 'salt og peber' });
  });
  it('does not treat a unit-like name as a unit when nothing follows', () => {
    expect(parseIngredient('2 fed')).toMatchObject({ quantity: 2, unit: null, name: 'fed' });
  });
});
