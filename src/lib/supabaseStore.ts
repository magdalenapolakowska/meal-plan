import type { SupabaseClient } from '@supabase/supabase-js';
import type { Store } from './store';
import type { CheckedItem, ExtraItem, PantryItem, Recipe } from './types';

interface RecipeRow {
  id: string;
  title: string;
  source_url: string | null;
  image_url: string | null;
  servings: number;
  ingredients: string[];
  instructions: string[];
  total_time_minutes: number | null;
  favorite?: boolean | null;
  rating?: number | null;
  rating_note?: string | null;
  created_at: string;
}

const toRecipe = (r: RecipeRow): Recipe => ({
  id: r.id,
  title: r.title,
  sourceUrl: r.source_url ?? undefined,
  imageUrl: r.image_url ?? undefined,
  servings: r.servings,
  ingredients: r.ingredients,
  instructions: r.instructions,
  totalTimeMinutes: r.total_time_minutes ?? undefined,
  favorite: r.favorite ?? false,
  rating: r.rating ?? undefined,
  ratingNote: r.rating_note ?? undefined,
  createdAt: r.created_at,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Shared mode: data lives in Supabase and syncs between your devices. */
export function createSupabaseStore(sb: SupabaseClient): Store {
  return {
    mode: 'shared',
    listRecipes: async () => (check(await sb.from('recipes').select('*').order('title')) as RecipeRow[]).map(toRecipe),
    saveRecipe: async (r) => {
      const row = {
        ...(r.id ? { id: r.id } : {}),
        title: r.title,
        source_url: r.sourceUrl ?? null,
        image_url: r.imageUrl ?? null,
        servings: r.servings,
        ingredients: r.ingredients,
        instructions: r.instructions,
        total_time_minutes: r.totalTimeMinutes ?? null,
      };
      return toRecipe(check(await sb.from('recipes').upsert(row).select().single()) as RecipeRow);
    },
    deleteRecipe: async (id) => void check(await sb.from('recipes').delete().eq('id', id)),
    setRating: async (id, rating, note) => {
      const res = await sb.from('recipes').update({ rating, rating_note: note.trim() || null }).eq('id', id);
      if (res.error && /rating/i.test(res.error.message)) {
        throw new Error('Ratings need a one-time database update. Ask Claude for the SQL snippet.');
      }
      check(res);
    },
    setFavorite: async (id, favorite) => {
      const res = await sb.from('recipes').update({ favorite }).eq('id', id);
      if (res.error && /favorite/i.test(res.error.message)) {
        throw new Error('Favourites need a one-time database update. Ask Claude for the SQL snippet.');
      }
      check(res);
    },
    listMeals: async (from, to) => {
      const query = (cols: string) => sb.from('planned_meals').select(cols).gte('date', from).lte('date', to).order('created_at');
      let res = await query('id,date,recipe_id,servings,leftover_of');
      // Before the leftovers column exists, read without it.
      if (res.error && /leftover_of/i.test(res.error.message)) res = await query('id,date,recipe_id,servings');
      return (check(res) as unknown as { id: string; date: string; recipe_id: string; servings: number; leftover_of?: string | null }[]).map((m) => ({
        id: m.id, date: m.date, recipeId: m.recipe_id, servings: m.servings, leftoverOf: m.leftover_of ?? undefined,
      }));
    },
    addMeal: async (m) => {
      const res = await sb.from('planned_meals').insert({
        date: m.date, recipe_id: m.recipeId, servings: m.servings, ...(m.leftoverOf ? { leftover_of: m.leftoverOf } : {}),
      });
      if (res.error && /leftover_of/i.test(res.error.message)) {
        throw new Error('Leftovers need a one-time database update. Ask Claude for the SQL snippet.');
      }
      check(res);
    },
    updateMeal: async (id, p) =>
      void check(await sb.from('planned_meals').update({
        ...(p.date ? { date: p.date } : {}),
        ...(p.recipeId ? { recipe_id: p.recipeId } : {}),
        ...(p.servings ? { servings: p.servings } : {}),
      }).eq('id', id)),
    deleteMeal: async (id) => void check(await sb.from('planned_meals').delete().eq('id', id)),
    listExtras: async (week) => (check(await sb.from('extra_items').select('id,week,text').eq('week', week).order('created_at')) ?? []) as ExtraItem[],
    addExtra: async (week, text) => void check(await sb.from('extra_items').insert({ week, text })),
    deleteExtra: async (id) => void check(await sb.from('extra_items').delete().eq('id', id)),
    listPantry: async () => {
      const res = await sb.from('pantry_items').select('id,text').order('text');
      // Until the pantry table exists, act as if it is empty instead of breaking the whole app.
      if (res.error && /pantry_items|does not exist|schema cache/i.test(res.error.message)) return [];
      return (check(res) ?? []) as PantryItem[];
    },
    addPantry: async (text) => void check(await sb.from('pantry_items').insert({ text })),
    deletePantry: async (id) => void check(await sb.from('pantry_items').delete().eq('id', id)),
    listChecked: async (week) => (check(await sb.from('checked_items').select('week,key').eq('week', week)) ?? []) as CheckedItem[],
    setChecked: async (week, key, checked) =>
      void check(checked
        ? await sb.from('checked_items').upsert({ week, key })
        : await sb.from('checked_items').delete().eq('week', week).eq('key', key)),
    importRecipe: async (url) => {
      const { data, error } = await sb.functions.invoke('import-recipe', { body: { url } });
      if (error) {
        let message = error.message;
        try {
          const body = await (error as { context?: Response }).context?.json();
          if (body?.error) message = body.error;
        } catch {
          /* keep generic message */
        }
        throw new Error(message);
      }
      return data.recipe;
    },
    subscribe: (fn) => {
      const channel = sb
        .channel('meal-plan')
        .on('postgres_changes', { event: '*', schema: 'public' }, () => fn())
        .subscribe();
      return () => void sb.removeChannel(channel);
    },
  };
}
