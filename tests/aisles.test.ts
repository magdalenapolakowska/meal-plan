import { describe, expect, it } from 'vitest';
import { aisleFor } from '../src/lib/aisles';

const a = (n: string) => aisleFor(n).id;

describe('aisleFor', () => {
  it('sorts common Danish ingredients', () => {
    expect(a('løg')).toBe('produce');
    expect(a('rødløg')).toBe('produce');
    expect(a('hakket oksekød')).toBe('meat');
    expect(a('kyllingebryst')).toBe('meat');
    expect(a('piskefløde')).toBe('dairy');
    expect(a('revet parmesan')).toBe('dairy');
    expect(a('hakkede tomater')).toBe('pantry');
    expect(a('tomater')).toBe('produce');
    expect(a('danskvand')).toBe('other');
    expect(a('kidneybønner')).toBe('pantry');
    expect(a('ris')).toBe('pantry');
    expect(a('spidskommen')).toBe('spices');
    expect(a('olivenolie')).toBe('spices');
    expect(a('peberfrugt')).toBe('produce');
    expect(a('frosne ærter')).toBe('frozen');
    expect(a('toiletpapir')).toBe('other');
  });
});
