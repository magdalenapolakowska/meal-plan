import { formatQuantity, ingredientKey, parseIngredient, type UnitFamily } from './ingredients';
import type { PlannedMeal, Recipe } from './types';

export interface ShoppingLine {
  key: string;
  name: string;
  /** Human-readable amount, e.g. "400 g" or "2 dåse + 1 stk". Empty when unknown. */
  amount: string;
  /** Recipes that need this item. */
  recipes: string[];
}

interface Bucket {
  name: string;
  recipes: Set<string>;
  base: Partial<Record<'mass' | 'volume', number>>;
  counts: Map<string, number>;
  unmeasured: boolean;
}

/**
 * Adds up the ingredients for the planned meals, scaled to each meal's servings.
 * Mass and volume are summed in base units; count units (stk, dåse, fed...) are kept per unit.
 */
export function buildShoppingList(meals: PlannedMeal[], recipes: Map<string, Recipe>): ShoppingLine[] {
  const buckets = new Map<string, Bucket>();

  for (const meal of meals) {
    const recipe = recipes.get(meal.recipeId);
    if (!recipe || meal.leftoverOf) continue;
    const scale = recipe.servings > 0 ? meal.servings / recipe.servings : 1;
    for (const line of recipe.ingredients) {
      const p = parseIngredient(line);
      const key = ingredientKey(p.name);
      if (!key) continue;
      let b = buckets.get(key);
      if (!b) {
        b = { name: p.name, recipes: new Set(), base: {}, counts: new Map(), unmeasured: false };
        buckets.set(key, b);
      }
      b.recipes.add(recipe.title);
      if (p.quantity == null) {
        b.unmeasured = true;
        continue;
      }
      const q = p.quantity * scale;
      if (!p.unit) {
        b.counts.set('stk', (b.counts.get('stk') ?? 0) + q);
      } else if (p.unit.family === 'count') {
        b.counts.set(p.unit.key, (b.counts.get(p.unit.key) ?? 0) + q);
      } else {
        const fam = p.unit.family as Exclude<UnitFamily, 'count'>;
        b.base[fam] = (b.base[fam] ?? 0) + q * p.unit.toBase;
      }
    }
  }

  return [...buckets.entries()]
    .map(([key, b]) => ({ key, name: b.name, amount: formatAmount(b), recipes: [...b.recipes] }))
    .sort((a, b) => a.name.localeCompare(b.name, 'da'));
}

function formatAmount(b: Bucket): string {
  const parts: string[] = [];
  if (b.base.mass != null) {
    parts.push(b.base.mass >= 1000 ? `${formatQuantity(b.base.mass / 1000)} kg` : `${formatQuantity(Math.round(b.base.mass))} g`);
  }
  if (b.base.volume != null) {
    const ml = b.base.volume;
    if (ml >= 1000) parts.push(`${formatQuantity(ml / 1000)} l`);
    else if (ml >= 100) parts.push(`${formatQuantity(ml / 100)} dl`);
    else if (ml >= 15 && Number.isInteger(ml / 7.5)) parts.push(`${formatQuantity(ml / 15)} spsk`);
    else if (Number.isInteger(ml / 1.25) && ml < 60) parts.push(`${formatQuantity(ml / 5)} tsk`);
    else parts.push(`${formatQuantity(Math.round(ml))} ml`);
  }
  for (const [unit, n] of b.counts) {
    // Round count units up: you can't buy 1,5 onions.
    const qty = unit === 'stk' || unit === 'dåse' || unit === 'pakke' ? Math.ceil(n - 1e-9) : n;
    parts.push(`${formatQuantity(qty)} ${unit}`);
  }
  if (parts.length === 0 && b.unmeasured) return '';
  return parts.join(' + ');
}
