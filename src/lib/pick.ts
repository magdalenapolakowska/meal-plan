import type { Recipe } from './types';

/**
 * Picks a recipe for "Surprise me". Favourites are three times as likely, and recipes already
 * planned this week are skipped unless nothing else is left.
 */
export function pickDinner(recipes: Recipe[], plannedIds: Set<string>, rand: () => number = Math.random): Recipe | undefined {
  const fresh = recipes.filter((r) => !plannedIds.has(r.id));
  const pool = fresh.length ? fresh : recipes;
  if (!pool.length) return undefined;
  const weight = (r: Recipe) => (r.favorite ? 3 : 1);
  const total = pool.reduce((n, r) => n + weight(r), 0);
  let x = rand() * total;
  for (const r of pool) {
    x -= weight(r);
    if (x < 0) return r;
  }
  return pool[pool.length - 1];
}
