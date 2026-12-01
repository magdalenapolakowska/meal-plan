import { describe, expect, it } from 'vitest';
import { isAtHome } from '../src/lib/pantry';

describe('isAtHome', () => {
  const pantry = ['Salt', 'peber', 'olivenolie', 'løg', 'hvidløg', 'smør'];
  it('matches staples in recipe wording', () => {
    expect(isAtHome('salt', pantry)).toBe(true);
    expect(isAtHome('Olivenolie til stegning', pantry)).toBe(true);
    expect(isAtHome('løget', pantry)).toBe(true);
    expect(isAtHome('friskkværnet peber', pantry)).toBe(true);
    expect(isAtHome('Hvidløg', pantry)).toBe(true);
  });
  it('leaves other things on the list', () => {
    expect(isAtHome('saltede peanuts', pantry)).toBe(false);
    expect(isAtHome('peberfrugt', pantry)).toBe(false);
    expect(isAtHome('rødløg', pantry)).toBe(false);
    expect(isAtHome('hakket oksekød', pantry)).toBe(false);
  });
  it('needs every word of a multi-word staple', () => {
    expect(isAtHome('hakkede tomater', ['hakkede tomater'])).toBe(true);
    expect(isAtHome('tomater', ['hakkede tomater'])).toBe(false);
  });
});
