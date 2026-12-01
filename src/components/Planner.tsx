import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Store } from '../lib/store';
import type { CheckedItem, ExtraItem, PlannedMeal, Recipe } from '../lib/types';
import { addDays, isoWeek, mondayOf, toIsoDate, weekKey } from '../lib/dates';
import { WeekPlan } from './WeekPlan';
import { Recipes } from './Recipes';
import { ShoppingList } from './ShoppingList';

type Tab = 'plan' | 'recipes' | 'shopping';

export interface WeekData {
  meals: PlannedMeal[];
  extras: ExtraItem[];
  checked: CheckedItem[];
}

export function Planner({
  store, userEmail, onSignOut, passwordForm,
}: { store: Store; userEmail?: string; onSignOut?: () => void; passwordForm?: (close: () => void) => React.ReactNode }) {
  const [showPassword, setShowPassword] = useState(false);
  const [tab, setTab] = useState<Tab>('plan');
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [week, setWeek] = useState<WeekData>({ meals: [], extras: [], checked: [] });
  const [error, setError] = useState('');

  const wk = weekKey(monday);
  const from = toIsoDate(monday);
  const to = toIsoDate(addDays(monday, 6));

  const reload = useCallback(async () => {
    try {
      const [r, meals, extras, checked] = await Promise.all([
        store.listRecipes(), store.listMeals(from, to), store.listExtras(wk), store.listChecked(wk),
      ]);
      setRecipes(r);
      setWeek({ meals, extras, checked });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [store, from, to, wk]);

  useEffect(() => {
    void reload();
    const off = store.subscribe(() => void reload());
    const onFocus = () => void reload();
    window.addEventListener('focus', onFocus);
    return () => {
      off();
      window.removeEventListener('focus', onFocus);
    };
  }, [store, reload]);

  /** Runs a change, then refreshes. */
  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
      await reload();
    },
    [reload],
  );

  const recipeMap = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const { week: weekNo } = isoWeek(monday);
  const thisMonday = mondayOf(new Date());
  const offset = Math.round((monday.getTime() - thisMonday.getTime()) / (7 * 86400000));
  const weekLabel = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `Week ${weekNo}`;
  const range = `${monday.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${addDays(monday, 6).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;

  return (
    <div className="app">
      <header className="topbar">
        <h1>Meal plan</h1>
        <nav className="tabs" role="tablist">
          {(['plan', 'recipes', 'shopping'] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t === 'plan' ? 'Plan' : t === 'recipes' ? 'Recipes' : 'Shopping'}
            </button>
          ))}
        </nav>
        <div className="account">
          {store.mode === 'demo' ? (
            <span className="badge" title="Data is saved in this browser only until the shared backend is set up.">Demo mode</span>
          ) : (
            <>
              <span className="muted small">{userEmail}</span>
              {passwordForm && <button className="link" onClick={() => setShowPassword((v) => !v)}>Password</button>}
              <button className="link" onClick={onSignOut}>Sign out</button>
            </>
          )}
        </div>
      </header>
      {showPassword && passwordForm?.(() => setShowPassword(false))}

      {tab !== 'recipes' && (
        <div className="weeknav">
          <button aria-label="Previous week" onClick={() => setMonday(addDays(monday, -7))}>‹</button>
          <div className="weeklabel">
            <strong>{weekLabel}</strong>
            <span className="muted small">Week {weekNo} · {range}</span>
          </div>
          <button aria-label="Next week" onClick={() => setMonday(addDays(monday, 7))}>›</button>
          {offset !== 0 && <button className="link" onClick={() => setMonday(thisMonday)}>Today</button>}
        </div>
      )}

      {error && (
        <div className="error banner" role="alert">
          {error} <button className="link" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      <main>
        {tab === 'plan' && <WeekPlan monday={monday} meals={week.meals} recipes={recipes} recipeMap={recipeMap} store={store} act={act} onOpenRecipes={() => setTab('recipes')} />}
        {tab === 'recipes' && <Recipes recipes={recipes} store={store} act={act} />}
        {tab === 'shopping' && <ShoppingList weekKey={wk} week={week} recipeMap={recipeMap} store={store} act={act} />}
      </main>
    </div>
  );
}
