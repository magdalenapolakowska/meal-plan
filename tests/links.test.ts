import { describe, expect, it } from 'vitest';
import { extractLinks } from '../src/components/Recipes';

describe('extractLinks', () => {
  it('finds one link per line and drops duplicates', () => {
    const text = 'https://www.valdemarsro.dk/lasagne/\n\nhttps://www.valdemarsro.dk/boller-i-karry/\nhttps://www.valdemarsro.dk/lasagne/';
    expect(extractLinks(text)).toEqual(['https://www.valdemarsro.dk/lasagne/', 'https://www.valdemarsro.dk/boller-i-karry/']);
  });
  it('finds links inside other text and trims trailing punctuation', () => {
    expect(extractLinks('try this (https://www.arla.dk/opskrifter/pasta/), and https://x.dk/a.')).toEqual(['https://www.arla.dk/opskrifter/pasta/', 'https://x.dk/a']);
  });
  it('returns nothing for text without links', () => {
    expect(extractLinks('lasagne')).toEqual([]);
  });
});
