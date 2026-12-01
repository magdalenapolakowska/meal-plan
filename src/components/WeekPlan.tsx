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
                    {r?.imageUrl && <img src={r.imageUrl} alt="" loading="lazy" />}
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

function AddMeal({ recipes, onAdd }: { recipes: Recipe[]; onAdd: (id: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <select
      className="add-meal"
      aria-label="Add a meal"
      value={value}
      onChange={(e) => {
        if (e.target.value) onAdd(e.target.value);
        setValue('');
      }}
    >
      <option value="">+ Add meal</option>
      {recipes.map((r) => (
        <option key={r.id} value={r.id}>{r.title}</option>
      ))}
    </select>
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
