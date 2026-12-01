import { newId, type Store } from './store';
import type { CheckedItem, ExtraItem, PantryItem, PlannedMeal, Recipe } from './types';
import { SAMPLE_RECIPES } from './sampleRecipes';

interface Data {
  recipes: Recipe[];
  meals: PlannedMeal[];
  extras: ExtraItem[];
  checked: CheckedItem[];
  pantry?: PantryItem[];
}

const KEY = 'meal-plan-demo-v1';

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Data;
  } catch {
    /* storage unavailable */
  }
  return { recipes: SAMPLE_RECIPES, meals: [], extras: [], checked: [] };
}

/** Demo mode: data stays in this browser only. Used until Supabase is configured. */
export function createLocalStore(): Store {
  let data = load();
  const listeners = new Set<() => void>();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  };
  const ok = async () => {};

  return {
    mode: 'demo',
    listRecipes: async () => [...data.recipes],
    saveRecipe: async (r) => {
      const existing = r.id ? data.recipes.find((x) => x.id === r.id) : undefined;
      const recipe: Recipe = { ...r, id: r.id ?? newId(), createdAt: existing?.createdAt ?? new Date().toISOString() };
      data = { ...data, recipes: existing ? data.recipes.map((x) => (x.id === recipe.id ? recipe : x)) : [...data.recipes, recipe] };
      save();
      return recipe;
    },
    deleteRecipe: async (id) => {
      data = { ...data, recipes: data.recipes.filter((r) => r.id !== id), meals: data.meals.filter((m) => m.recipeId !== id) };
      save();
    },
    setRating: async (id, rating, note) => {
      data = {
        ...data,
        recipes: data.recipes.map((r) => (r.id === id ? { ...r, rating: rating ?? undefined, ratingNote: note.trim() || undefined } : r)),
      };
      save();
    },
    setFavorite: async (id, favorite) => {
      data = { ...data, recipes: data.recipes.map((r) => (r.id === id ? { ...r, favorite } : r)) };
      save();
    },
    listMeals: async (from, to) => data.meals.filter((m) => m.date >= from && m.date <= to),
    addMeal: async (m) => {
      data = { ...data, meals: [...data.meals, { ...m, id: newId() }] };
      save();
    },
    updateMeal: async (id, patch) => {
      data = { ...data, meals: data.meals.map((m) => (m.id === id ? { ...m, ...patch } : m)) };
      save();
    },
    deleteMeal: async (id) => {
      data = { ...data, meals: data.meals.filter((m) => m.id !== id && m.leftoverOf !== id) };
      save();
    },
    listExtras: async (week) => data.extras.filter((e) => e.week === week),
    addExtra: async (week, text) => {
      data = { ...data, extras: [...data.extras, { id: newId(), week, text }] };
      save();
    },
    deleteExtra: async (id) => {
      data = { ...data, extras: data.extras.filter((e) => e.id !== id) };
      save();
    },
    listPantry: async () => data.pantry ?? [],
    addPantry: async (text) => {
      data = { ...data, pantry: [...(data.pantry ?? []), { id: newId(), text }] };
      save();
    },
    deletePantry: async (id) => {
      data = { ...data, pantry: (data.pantry ?? []).filter((p) => p.id !== id) };
      save();
    },
    listChecked: async (week) => data.checked.filter((c) => c.week === week),
    setChecked: async (week, key, checked) => {
      const rest = data.checked.filter((c) => !(c.week === week && c.key === key));
      data = { ...data, checked: checked ? [...rest, { week, key }] : rest };
      save();
      await ok();
    },
    importRecipe: async () => {
      throw new Error('Importing from a link needs the shared backend (Supabase). In demo mode, add the recipe by hand.');
    },
    subscribe: (fn) => {
      listeners.add(fn);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          data = load();
          fn();
        }
      };
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(fn);
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}
