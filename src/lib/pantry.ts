import { ingredientKey } from './ingredients';

/**
 * True when a shopping-list item is covered by something always at home.
 * Every word of the pantry item must appear in the ingredient, as a whole word or with a short
 * Danish ending ("løg" matches "løget", "olivenolie" matches "olivenolie til stegning"), while
 * "salt" does not match "saltede peanuts" and "peber" does not match "peberfrugt".
 */
export function isAtHome(ingredientName: string, pantry: string[]): boolean {
  const words = ingredientKey(ingredientName).split(' ').filter(Boolean);
  if (!words.length) return false;
  return pantry.some((p) => {
    const need = ingredientKey(p).split(' ').filter(Boolean);
    return need.length > 0 && need.every((w) => words.some((x) => x === w || (x.startsWith(w) && x.length - w.length <= 2 && w.length >= 3)));
  });
}
