import { describe, expect, it } from 'vitest';
import { recipeFromHtml } from '../supabase/functions/_shared/recipe-jsonld';

describe('recipeFromHtml microdata fallback', () => {
  it('reads a WordPress-style microdata recipe', () => {
    const html = `<html><head><meta property="og:title" content="Porresuppe"></head><body>
      <article itemscope itemtype="http://schema.org/Recipe">
        <span itemprop="totalTime" style="display:none">PT45M</span><span itemprop="prepTime" class="hidden">PT30M</span>
        <span itemprop="recipeYield" class="hidden">4</span>
        <h1 itemprop="name">Porresuppe med kartofler</h1>
        <img itemprop="image" data-src="https://img.example.dk/porre.jpg" src="data:image/gif;base64,R0">
        <div class="author" itemprop="author" itemscope itemtype="http://schema.org/Person"><span itemprop="name">Anne</span></div>
        <ul>
          <li itemprop="recipeIngredient">4 porrer</li>
          <li itemprop="ingredients">500 g kartofler <em>skrællede</em></li>
          <li itemprop="recipeIngredient">1 l grøntsagsbouillon</li>
        </ul>
        <div itemprop="recipeInstructions"><p>Skyl porrerne.</p><div class="tip"><p>Snit dem fint.</p></div><p>Kog i 20 min.</p></div>
      </article></body></html>`;
    expect(recipeFromHtml(html)).toEqual({
      title: 'Porresuppe med kartofler',
      imageUrl: 'https://img.example.dk/porre.jpg',
      servings: 4,
      ingredients: ['4 porrer', '500 g kartofler skrællede', '1 l grøntsagsbouillon'],
      instructions: ['Skyl porrerne.', 'Snit dem fint.', 'Kog i 20 min.'],
      totalTimeMinutes: 45,
    });
  });

  it('reads meta content values and HowToStep items', () => {
    const html = `<div itemscope itemtype="https://schema.org/Recipe">
      <meta itemprop="name" content="Boller i karry"><meta itemprop="recipeYield" content="4 personer">
      <meta itemprop="cookTime" content="PT1H"><link itemprop="image" href="https://x.dk/b.jpg">
      <span itemprop="recipeIngredient">600 g hakket svinekød</span>
      <ol><li itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">Form bollerne.</span></li>
      <li itemprop="recipeInstructions" itemscope itemtype="https://schema.org/HowToStep"><span itemprop="text">Kog dem.</span></li></ol></div>`;
    const r = recipeFromHtml(html);
    expect(r?.title).toBe('Boller i karry');
    expect(r?.imageUrl).toBe('https://x.dk/b.jpg');
    expect(r?.totalTimeMinutes).toBe(60);
    expect(r?.ingredients).toEqual(['600 g hakket svinekød']);
    expect(r?.instructions).toEqual(['Form bollerne.', 'Kog dem.']);
  });

  it('ignores pages without a Recipe itemtype', () => {
    expect(recipeFromHtml('<div itemscope itemtype="https://schema.org/Article"><h1 itemprop="name">x</h1></div>')).toBeNull();
  });
});
