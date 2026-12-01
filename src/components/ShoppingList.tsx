import { useMemo, useState } from 'react';
import type { Store } from '../lib/store';
import type { Recipe } from '../lib/types';
import { buildShoppingList } from '../lib/shopping';
import { ingredientKey } from '../lib/ingredients';
import { nemligSearchUrl } from '../lib/nemlig';
import { isAtHome } from '../lib/pantry';
import { AISLES, OTHER, aisleFor } from '../lib/aisles';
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
  const [staple, setStaple] = useState('');
  const [copied, setCopied] = useState(false);

  const checked = new Set(week.checked.map((c) => c.key));

  const { rows, atHome } = useMemo(() => {
    const staples = week.pantry.map((p) => p.text);
    const buyAnyway = new Set(week.checked.filter((c) => c.key.startsWith('buy:')).map((c) => c.key.slice(4)));
    const fromRecipes: Row[] = buildShoppingList(week.meals, recipeMap).map((l) => ({
      key: l.key, name: l.name, amount: l.amount, detail: l.recipes.join(', '),
    }));
    const home = fromRecipes.filter((r) => !buyAnyway.has(r.key) && isAtHome(r.name, staples));
    const homeKeys = new Set(home.map((r) => r.key));
    const extras: Row[] = week.extras.map((e) => ({ key: `extra:${e.id}`, name: e.text, amount: '', extraId: e.id }));
    return { rows: [...fromRecipes.filter((r) => !homeKeys.has(r.key)), ...extras], atHome: home };
  }, [week, recipeMap]);

  const todo = rows.filter((r) => !checked.has(r.key));
  const groups = [...AISLES, OTHER]
    .map((a) => ({ aisle: a, rows: todo.filter((r) => aisleFor(r.name).id === a.id) }))
    .filter((g) => g.rows.length > 0);
  const done = rows.filter((r) => checked.has(r.key));

  async function copy() {
    const text = groups
      .map((g) => [g.aisle.label, ...g.rows.map((r) => `- ${r.amount ? r.amount + ' ' : ''}${r.name}`)].join('\n'))
      .join('\n\n');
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
        {!r.extraId && (
          <button
            className="icon home"
            title="We always have this"
            aria-label={`Always at home: ${r.name}`}
            onClick={() => act(() => store.addPantry(r.name))}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <a className="nemlig" href={nemligSearchUrl(r.name)} target="_blank" rel="noreferrer" aria-label={`Find ${r.name} on nemlig.com`}>
          nemlig ↗
        </a>
        {r.extraId && <button className="icon" aria-label="Remove item" onClick={() => act(() => store.deleteExtra(r.extraId!))}>×</button>}
      </span>
    </li>
  );

  return (
    <div className="stack shopping">
      {rows.length === 0 && atHome.length === 0 ? (
        <p className="muted">Nothing to buy yet. Plan some meals for this week and the ingredients show up here.</p>
      ) : (
        <>
          <p className="muted small">
            Tick things off as you shop. Tap the house if you always have something at home. Each “nemlig” link opens a search on nemlig.com, where you add the product to your basket.
          </p>
          {groups.map((g) => (
            <section key={g.aisle.id} className="aisle">
              <h3>{g.aisle.label}</h3>
              <ul className="list">{g.rows.map(item)}</ul>
            </section>
          ))}
          {atHome.length > 0 && (
            <details>
              <summary className="muted">{atHome.length} already at home</summary>
              <ul className="list">
                {atHome.map((r) => (
                  <li key={r.key} className="done">
                    <span>
                      {r.amount && <strong className="amount">{r.amount}</strong>} {r.name}
                      {r.detail && <span className="muted small block">{r.detail}</span>}
                    </span>
                    <button className="link small" onClick={() => act(() => store.setChecked(weekKey, `buy:${r.key}`, true))}>
                      Buy this week
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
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

      <section className="pantry">
        <h2>Always at home</h2>
        <p className="muted small">Things you always have, like salt or olive oil. They stay off the shopping list.</p>
        {week.pantry.length > 0 && (
          <ul className="chips">
            {week.pantry.map((p) => (
              <li key={p.id} className="chip">
                {p.text}
                <button className="icon" aria-label={`Remove ${p.text}`} onClick={() => act(() => store.deletePantry(p.id))}>×</button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const t = staple.trim();
            if (t && !week.pantry.some((p) => ingredientKey(p.text) === ingredientKey(t))) void act(() => store.addPantry(t));
            setStaple('');
          }}
        >
          <input placeholder="e.g. salt, peber, olivenolie" aria-label="Add something you always have" value={staple} onChange={(e) => setStaple(e.target.value)} />
          <button>Add</button>
        </form>
      </section>
    </div>
  );
}
