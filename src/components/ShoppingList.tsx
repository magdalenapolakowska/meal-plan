import { useMemo, useState } from 'react';
import type { Store } from '../lib/store';
import type { Recipe } from '../lib/types';
import { buildShoppingList } from '../lib/shopping';
import { ingredientKey } from '../lib/ingredients';
import { nemligSearchUrl } from '../lib/nemlig';
import type { WeekData } from './Planner';

interface Props {
  weekKey: string;
  week: WeekData;
  recipeMap: Map<string, Recipe>;
  store: Store;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}

interface Row {
  key: string;
  name: string;
  amount: string;
  detail?: string;
  extraId?: string;
}

export function ShoppingList({ weekKey, week, recipeMap, store, act }: Props) {
  const [extra, setExtra] = useState('');
  const [copied, setCopied] = useState(false);

  const rows: Row[] = useMemo(() => {
    const fromRecipes = buildShoppingList(week.meals, recipeMap).map((l) => ({
      key: l.key, name: l.name, amount: l.amount, detail: l.recipes.join(', '),
    }));
    const extras = week.extras.map((e) => ({ key: `extra:${e.id}`, name: e.text, amount: '', extraId: e.id }));
    return [...fromRecipes, ...extras];
  }, [week, recipeMap]);

  const checked = new Set(week.checked.map((c) => c.key));
  const todo = rows.filter((r) => !checked.has(r.key));
  const done = rows.filter((r) => checked.has(r.key));

  async function copy() {
    const text = todo.map((r) => `${r.amount ? r.amount + ' ' : ''}${r.name}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  const item = (r: Row) => (
    <li key={r.key} className={checked.has(r.key) ? 'done' : ''}>
      <label className="check">
        <input type="checkbox" checked={checked.has(r.key)} onChange={(e) => act(() => store.setChecked(weekKey, r.key, e.target.checked))} />
        <span>
          {r.amount && <strong className="amount">{r.amount}</strong>} {r.name}
          {r.detail && <span className="muted small block">{r.detail}</span>}
        </span>
      </label>
      <span className="item-actions">
        <a className="nemlig" href={nemligSearchUrl(r.name)} target="_blank" rel="noreferrer" aria-label={`Find ${r.name} on nemlig.com`}>
          nemlig ↗
        </a>
        {r.extraId && <button className="icon" aria-label="Remove item" onClick={() => act(() => store.deleteExtra(r.extraId!))}>×</button>}
      </span>
    </li>
  );

  return (
    <div className="stack shopping">
      {rows.length === 0 ? (
        <p className="muted">Nothing to buy yet. Plan some meals for this week and the ingredients show up here.</p>
      ) : (
        <>
          <p className="muted small">
            Tick what you already have at home. Each “nemlig” link opens a search on nemlig.com, where you add the product to your basket.
          </p>
          <ul className="list">{todo.map(item)}</ul>
          {done.length > 0 && (
            <details>
              <summary className="muted">{done.length} ticked off</summary>
              <ul className="list">{done.map(item)}</ul>
            </details>
          )}
        </>
      )}
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const t = extra.trim();
          if (t && !rows.some((r) => ingredientKey(r.name) === ingredientKey(t))) void act(() => store.addExtra(weekKey, t));
          setExtra('');
        }}
      >
        <input placeholder="Add something else, e.g. toiletpapir" aria-label="Add an item" value={extra} onChange={(e) => setExtra(e.target.value)} />
        <button>Add</button>
      </form>
      {todo.length > 0 && <button onClick={copy}>{copied ? 'Copied' : 'Copy list'}</button>}
    </div>
  );
}
