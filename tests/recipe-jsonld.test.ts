import { describe, expect, it } from 'vitest';
import { parseDuration, recipeFromHtml } from '../supabase/functions/_shared/recipe-jsonld';

const page = (ld: unknown) =>
  `<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body></body></html>`;

describe('recipeFromHtml', () => {
  it('reads a plain Recipe', () => {
    const r = recipeFromHtml(page({
      '@context': 'https://schema.org', '@type': 'Recipe', name: 'Frikadeller',
      image: ['https://example.dk/a.jpg'], recipeYield: '4 personer',
      recipeIngredient: ['500 g hakket svinekød', '1 &aelig;g'],
      recipeInstructions: [{ '@type': 'HowToStep', text: 'Rør farsen.' }, { '@type': 'HowToStep', text: 'Steg dem.' }],
      totalTime: 'PT45M',
    }));
    expect(r).toEqual({
      title: 'Frikadeller', imageUrl: 'https://example.dk/a.jpg', servings: 4,
      ingredients: ['500 g hakket svinekød', '1 æg'], instructions: ['Rør farsen.', 'Steg dem.'], totalTimeMinutes: 45,
    });
  });

  it('finds a Recipe inside @graph with sections and string yield arrays', () => {
    const r = recipeFromHtml(page({
      '@graph': [
        { '@type': 'WebPage', name: 'x' },
        {
          '@type': ['Recipe'], name: 'Risalamande', recipeYield: ['6', '6 portioner'],
          recipeIngredient: ['1 l mælk'],
          recipeInstructions: [{ '@type': 'HowToSection', name: 'Grød', itemListElement: [{ '@type': 'HowToStep', text: 'Kog grøden.' }] }],
          prepTime: 'PT20M', cookTime: 'PT1H',
        },
      ],
    }));
    expect(r?.title).toBe('Risalamande');
    expect(r?.servings).toBe(6);
    expect(r?.instructions).toEqual(['Kog grøden.']);
    expect(r?.totalTimeMinutes).toBe(80);
  });

  it('returns null without a Recipe', () => {
    expect(recipeFromHtml('<html></html>')).toBeNull();
    expect(recipeFromHtml(page({ '@type': 'Article' }))).toBeNull();
  });

  it('parses durations', () => {
    expect(parseDuration('PT1H30M')).toBe(90);
    expect(parseDuration('P1DT2H')).toBe(1560);
    expect(parseDuration('nope')).toBeUndefined();
  });
});
