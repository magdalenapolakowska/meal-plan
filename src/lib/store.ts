import type { ImportedRecipe } from '../../supabase/functions/_shared/recipe-jsonld';
import type { CheckedItem, ExtraItem, PantryItem, PlannedMeal, Recipe } from './types';

export type { ImportedRecipe };

/** Everything the app reads and writes. Implemented by Supabase (shared) and localStorage (demo). */
export interface Store {
  readonly mode: 'shared' | 'demo';
  listRecipes(): Promise<Recipe[]>;
  saveRecipe(r: Omit<Recipe, 'id' | 'createdAt'> & { id?: string }): Promise<Recipe>;
  deleteRecipe(id: string): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  setRating(id: string, rating: number | null, note: string): Promise<void>;
  listMeals(fromDate: string, toDate: string): Promise<PlannedMeal[]>;
  addMeal(m: Omit<PlannedMeal, 'id'>): Promise<void>;
  updateMeal(id: string, patch: Partial<Omit<PlannedMeal, 'id'>>): Promise<void>;
  deleteMeal(id: string): Promise<void>;
  listExtras(week: string): Promise<ExtraItem[]>;
  addExtra(week: string, text: string): Promise<void>;
  deleteExtra(id: string): Promise<void>;
  listPantry(): Promise<PantryItem[]>;
  addPantry(text: string): Promise<void>;
  deletePantry(id: string): Promise<void>;
  listChecked(week: string): Promise<CheckedItem[]>;
  setChecked(week: string, key: string, checked: boolean): Promise<void>;
  importRecipe(url: string): Promise<ImportedRecipe>;
  /** Calls back when another device changes data. Returns an unsubscribe function. */
  subscribe(onChange: () => void): () => void;
}

export function newId(): string {
  return crypto.randomUUID();
}
