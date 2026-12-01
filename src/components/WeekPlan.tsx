import { useState } from 'react';
import type { Store } from '../lib/store';
import type { PlannedMeal, Recipe } from '../lib/types';
import { toIsoDate, weekDays } from '../lib/dates';

interface Props {
  monday: Date;
  meals: PlannedMeal[];
  recipes: Recipe[];
  recipeMap: Map<string, Recipe>;
  store: Store;
  act: (fn: () => Promise<unknown>) => Promise<void>;
  onOpenRecipes: () => void;
}

const DEFAULT_SERVINGS = 2;

export function WeekPlan({ monday, meals, recipes, recipeMap, store, act, onOpenRecipes }: Props) {
  const today = toIsoDate(new Date());
  const sorted = [...recipes].sort((a, b) => a.title.localeCompare(b.title, 'da'));

  return (
    <div className="days">
      {weekDays(monday).map((d) => {
        const date = toIsoDate(d);
        const dayMeals = meals.filter((m) => m.date === date);
        return (
          <section key={date} className={`day${date === today ? ' today' : ''}`} aria-label={d.toDateString()}>
            <h2>
              {d.toLocaleDateString('en-GB', { weekday: 'long' })}
              <span className="muted small"> {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </h2>
            {dayMeals.map((m) => {
              const r = recipeMap.get(m.recipeId);
              return (
                <div key={m.id} className="meal">
                  <div className="meal-title">
                    <Thumb recipe={r} />
                    <span>{r?.title ?? 'Deleted recipe'}</span>
                  </div>
                  <div className="meal-actions">
                    <Servings value={m.servings} onChange={(n) => act(() => store.updateMeal(m.id, { servings: n }))} />
                    <button className="icon" aria-label="Remove meal" onClick={() => act(() => store.deleteMeal(m.id))}>×</button>
                  </div>
                </div>
              );
            })}
            {recipes.length === 0 ? (
              dayMeals.length === 0 && <button className="link small" onClick={onOpenRecipes}>Add a recipe first</button>
            ) : (
              <AddMeal recipes={sorted} onAdd={(recipeId) => act(() => store.addMeal({ date, recipeId, servings: DEFAULT_SERVINGS }))} />
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Small square picture for a recipe: its photo, or its first letter on a tint. */
export function Thumb({ recipe, size = 48 }: { recipe?: Recipe; size?: number }) {
  const style = { width: size, height: size };
  if (recipe?.imageUrl) return <img className="thumb" style={style} src={recipe.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />;
  return <span className="thumb thumb-letter" style={style} aria-hidden>{recipe?.title.trim()[0]?.toUpperCase() ?? '?'}</span>;
}

/**
 * "+ Add meal" opens a list of recipes; picking one adds it to the day.
 * A day can hold any number of meals, and the button stays for the next one.
 */
function AddMeal({ recipes, onAdd }: { recipes: Recipe[]; onAdd: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const shown = recipes.filter((r) => r.title.toLowerCase().includes(query.toLowerCase()));
  if (!open) {
    return (
      <button className="add-meal" onClick={() => setOpen(true)}>+ Add meal</button>
    );
  }
  return (
    <div className="picker">
      {recipes.length > 6 && (
        <input type="search" placeholder="Search recipes" aria-label="Search recipes" value={query} autoFocus onChange={(e) => setQuery(e.target.value)} />
      )}
      <ul>
        {shown.map((r) => (
          <li key={r.id}>
            <button
              className="pick"
              onClick={() => {
                onAdd(r.id);
                setOpen(false);
                setQuery('');
              }}
            >
              <Thumb recipe={r} size={40} />
              <span>{r.title}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="muted small">No recipes match.</li>}
      </ul>
      <button className="link small" onClick={() => { setOpen(false); setQuery(''); }}>Cancel</button>
    </div>
  );
}

export function Servings({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="servings" aria-label={`${value} servings`}>
      <button aria-label="Fewer servings" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
      <span>{value} <span className="muted small">pers.</span></span>
      <button aria-label="More servings" onClick={() => onChange(value + 1)}>+</button>
    </span>
  );
}
