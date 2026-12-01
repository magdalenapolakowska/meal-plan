import { useState } from 'react';
import type { Store } from '../lib/store';
import type { PlannedMeal, Recipe } from '../lib/types';
import { addDays, toIsoDate, weekDays } from '../lib/dates';
import { pickDinner } from '../lib/pick';
import { CookingView } from './CookingView';

interface Props {
  monday: Date;
  meals: PlannedMeal[];
  recipes: Recipe[];
  recipeMap: Map<string, Recipe>;
  store: Store;
  act: (fn: () => Promise<unknown>) => Promise<void>;
  onOpenRecipes: () => void;
  /** Copies last week's meals into this week. */
  onCopyPrevious: () => Promise<void>;
}

const DEFAULT_SERVINGS = 2;
const LEFTOVER_SERVINGS = 2;

export function WeekPlan({ monday, meals, recipes, recipeMap, store, act, onOpenRecipes, onCopyPrevious }: Props) {
  const today = toIsoDate(new Date());
  const sorted = [...recipes].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.title.localeCompare(b.title, 'da'));
  const planned = new Set(meals.map((m) => m.recipeId));
  const days = weekDays(monday);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [cooking, setCooking] = useState<PlannedMeal | null>(null);
  const cookingRecipe = cooking ? recipeMap.get(cooking.recipeId) : undefined;

  const byId = new Map(meals.map((m) => [m.id, m]));

  const addLeftovers = (m: PlannedMeal, date: string) =>
    act(async () => {
      await store.addMeal({ date, recipeId: m.recipeId, servings: LEFTOVER_SERVINGS, leftoverOf: m.id });
      await store.updateMeal(m.id, { servings: m.servings + LEFTOVER_SERVINGS });
    });

  /** Changing or removing leftovers also changes how much is cooked for the original meal. */
  const setServings = (m: PlannedMeal, n: number) =>
    act(async () => {
      const source = m.leftoverOf ? byId.get(m.leftoverOf) : undefined;
      await store.updateMeal(m.id, { servings: n });
      if (source) await store.updateMeal(source.id, { servings: Math.max(1, source.servings + n - m.servings) });
    });

  const remove = (m: PlannedMeal) =>
    act(async () => {
      const source = m.leftoverOf ? byId.get(m.leftoverOf) : undefined;
      await store.deleteMeal(m.id);
      if (source) await store.updateMeal(source.id, { servings: Math.max(1, source.servings - m.servings) });
      // Leftovers of a removed meal go with it.
      for (const l of meals.filter((x) => x.leftoverOf === m.id)) await store.deleteMeal(l.id);
    });

  const move = (id: string, date: string) => {
    const m = meals.find((x) => x.id === id);
    if (m && m.date !== date) void act(() => store.updateMeal(id, { date }));
  };

  return (
    <>
    {cooking && cookingRecipe && <CookingView
        recipe={cookingRecipe}
        servings={cooking.servings}
        onClose={() => setCooking(null)}
        onRate={(r, n) => act(() => store.setRating(cookingRecipe.id, r, n))}
      />}
    {meals.length === 0 && recipes.length > 0 && (
      <div className="copy-week">
        <button
          disabled={copying}
          onClick={async () => {
            setCopying(true);
            await onCopyPrevious();
            setCopying(false);
          }}
        >
          {copying ? 'Copying…' : 'Copy last week’s meals'}
        </button>
      </div>
    )}
    <div className="days">
      {days.map((d) => {
        const date = toIsoDate(d);
        const dayMeals = meals.filter((m) => m.date === date);
        return (
          <section
            key={date}
            className={`day${date === today ? ' today' : ''}${over === date ? ' drop' : ''}`}
            aria-label={d.toDateString()}
            onDragOver={(e) => {
              if (!dragging) return;
              e.preventDefault();
              setOver(date);
            }}
            onDragLeave={() => setOver((o) => (o === date ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragging) move(dragging, date);
              setDragging(null);
              setOver(null);
            }}
          >
            <h2>
              {d.toLocaleDateString('en-GB', { weekday: 'long' })}
              <span className="muted small"> {d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            </h2>
            {dayMeals.map((m) => {
              const r = recipeMap.get(m.recipeId);
              return (
                <div
                  key={m.id}
                  className={`meal${dragging === m.id ? ' dragging' : ''}`}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', m.id);
                    setDragging(m.id);
                  }}
                  onDragEnd={() => { setDragging(null); setOver(null); }}
                >
                  <div className="meal-title">
                    <Thumb recipe={r} />
                    <span>
                      {m.leftoverOf && <span className="tag">Leftovers</span>}
                      {r?.title ?? 'Deleted recipe'}
                    </span>
                    {r && !m.leftoverOf && (
                      <button className="cook-btn" onClick={() => setCooking(m)} aria-label={`Cook ${r.title}`}>Cook</button>
                    )}
                  </div>
                  <div className="meal-actions">
                    <Servings value={m.servings} onChange={(n) => setServings(m, n)} />
                    {!m.leftoverOf && (
                      <label className="leftovers" title="Cook extra and eat it another day">
                        <span aria-hidden>+ Leftovers</span>
                        <select aria-label="Cook extra for leftovers on" value="" onChange={(e) => e.target.value && addLeftovers(m, e.target.value)}>
                          <option value="">Leftovers for…</option>
                          {[1, 2, 3].map((n) => {
                            const x = addDays(new Date(`${date}T12:00:00`), n);
                            return (
                              <option key={n} value={toIsoDate(x)}>
                                {x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    )}
                    <label className="move" title="Move to another day">
                      <span aria-hidden>⇅</span>
                      <select aria-label="Move to another day" value={date} onChange={(e) => move(m.id, e.target.value)}>
                        {days.map((x) => (
                          <option key={toIsoDate(x)} value={toIsoDate(x)}>
                            {x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="icon" aria-label="Remove meal" onClick={() => remove(m)}>×</button>
                  </div>
                </div>
              );
            })}
            {recipes.length === 0 ? (
              dayMeals.length === 0 && <button className="link small" onClick={onOpenRecipes}>Add a recipe first</button>
            ) : (
              <AddMeal recipes={sorted} planned={planned} onAdd={(recipeId) => act(() => store.addMeal({ date, recipeId, servings: DEFAULT_SERVINGS }))} />
            )}
          </section>
        );
      })}
    </div>
    </>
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
function AddMeal({ recipes, planned, onAdd }: { recipes: Recipe[]; planned: Set<string>; onAdd: (id: string) => void }) {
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
      {!query && recipes.length > 1 && (
        <button
          className="pick surprise"
          onClick={() => {
            const r = pickDinner(recipes, planned);
            if (r) onAdd(r.id);
            setOpen(false);
          }}
        >
          <span className="thumb thumb-letter" style={{ width: 40, height: 40 }} aria-hidden>?</span>
          <span>Surprise me</span>
        </button>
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
              {r.favorite && <span className="fav-dot" aria-label="Favourite">♥</span>}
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
