import { useState } from 'react';
import type { Store } from '../lib/store';
import type { Recipe } from '../lib/types';

interface Props {
  recipes: Recipe[];
  store: Store;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}

type Draft = Omit<Recipe, 'id' | 'createdAt'> & { id?: string };
const EMPTY: Draft = { title: '', servings: 4, ingredients: [], instructions: [] };

export function Recipes({ recipes, store, act }: Props) {
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const shown = recipes
    .filter((r) => r.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title, 'da'));

  if (draft) {
    return (
      <RecipeForm
        draft={draft}
        onCancel={() => setDraft(null)}
        onSave={async (d) => {
          await act(() => store.saveRecipe(d));
          setDraft(null);
        }}
      />
    );
  }

  const open = openId ? recipes.find((r) => r.id === openId) : undefined;
  if (open) {
    return (
      <article className="recipe-detail">
        <button className="link" onClick={() => setOpenId(null)}>‹ All recipes</button>
        <h2>{open.title}</h2>
        <p className="muted small">
          {open.servings} servings{open.totalTimeMinutes ? ` · ${open.totalTimeMinutes} min` : ''}
          {open.sourceUrl && (
            <> · <a href={open.sourceUrl} target="_blank" rel="noreferrer">{new URL(open.sourceUrl).hostname.replace(/^www\./, '')}</a></>
          )}
        </p>
        {open.imageUrl && <img className="hero" src={open.imageUrl} alt="" referrerPolicy="no-referrer" />}
        <div className="detail-cols">
          <section>
            <h3>Ingredients</h3>
            <ul>{open.ingredients.map((i, n) => <li key={n}>{i}</li>)}</ul>
          </section>
          <section>
            <h3>Steps</h3>
            <ol>{open.instructions.map((s, n) => <li key={n}>{s}</li>)}</ol>
          </section>
        </div>
        <div className="row">
          <button onClick={() => setDraft({ ...open })}>Edit</button>
          <button
            className="danger"
            onClick={() => {
              if (confirm(`Delete "${open.title}"? It will also be removed from planned weeks.`)) {
                void act(() => store.deleteRecipe(open.id));
                setOpenId(null);
              }
            }}
          >
            Delete
          </button>
        </div>
      </article>
    );
  }

  return (
    <div className="stack">
      <ImportForm store={store} onImported={(d) => setDraft(d)} />
      <div className="row">
        <input type="search" placeholder="Search recipes" aria-label="Search recipes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button onClick={() => setDraft({ ...EMPTY })}>Add by hand</button>
      </div>
      {shown.length === 0 ? (
        <p className="muted">{recipes.length === 0 ? 'No recipes yet. Paste a link above to add your first.' : 'No recipes match.'}</p>
      ) : (
        <ul className="recipe-grid">
          {shown.map((r) => (
            <li key={r.id}>
              <button className="recipe-card" onClick={() => setOpenId(r.id)}>
                {r.imageUrl ? <img src={r.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <div className="placeholder" aria-hidden>{r.title.trim()[0]?.toUpperCase()}</div>}
                <span className="title">{r.title}</span>
                <span className="muted small">
                  {r.servings} pers.{r.totalTimeMinutes ? ` · ${r.totalTimeMinutes} min` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ImportForm({ store, onImported }: { store: Store; onImported: (d: Draft) => void }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await store.importRecipe(url.trim());
      onImported({ ...r, sourceUrl: r.sourceUrl ?? url.trim() });
      setUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="import" onSubmit={submit}>
      <label htmlFor="import-url">Add a recipe from a link</label>
      <div className="row">
        <input
          id="import-url"
          type="url"
          required
          placeholder="https://www.valdemarsro.dk/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button className="primary" disabled={busy}>{busy ? 'Fetching…' : 'Import'}</button>
      </div>
      <p className="muted small">Works with sites that publish recipe data, like Valdemarsro, Arla and dk-kogebogen. You can check and edit before saving.</p>
      {error && <p className="error">{error}</p>}
    </form>
  );
}

function RecipeForm({ draft, onSave, onCancel }: { draft: Draft; onSave: (d: Draft) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(draft.title);
  const [servings, setServings] = useState(draft.servings);
  const [ingredients, setIngredients] = useState(draft.ingredients.join('\n'));
  const [instructions, setInstructions] = useState(draft.instructions.join('\n'));
  const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

  return (
    <form
      className="stack recipe-form"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({ ...draft, title: title.trim(), servings, ingredients: lines(ingredients), instructions: lines(instructions) });
      }}
    >
      <h2>{draft.id ? 'Edit recipe' : 'New recipe'}</h2>
      {draft.sourceUrl && <p className="muted small">From {draft.sourceUrl}</p>}
      <label>Title<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label>Servings the ingredients are for<input type="number" min={1} value={servings} onChange={(e) => setServings(Math.max(1, Number(e.target.value) || 1))} /></label>
      <label>Ingredients, one per line<textarea rows={8} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'400 g hakket oksekød\n1 løg\n2 dl fløde'} /></label>
      <label>Steps, one per line<textarea rows={6} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></label>
      <div className="row">
        <button className="primary">Save recipe</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
