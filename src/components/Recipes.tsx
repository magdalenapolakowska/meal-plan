import { useState } from 'react';
import type { Store } from '../lib/store';
import type { Recipe } from '../lib/types';
import { CookingView } from './CookingView';
import { RatingForm, Stars } from './Rating';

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
  const [favOnly, setFavOnly] = useState(false);
  const [cooking, setCooking] = useState(false);

  const shown = recipes
    .filter((r) => r.title.toLowerCase().includes(query.toLowerCase()) && (!favOnly || r.favorite))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.title.localeCompare(b.title, 'da'));
  const toggleFav = (r: Recipe) => act(() => store.setFavorite(r.id, !r.favorite));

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
        <div className="detail-title">
          <h2>{open.title}</h2>
          <Heart on={!!open.favorite} title={open.title} onToggle={() => toggleFav(open)} />
        </div>
        <p className="muted small">
          {open.servings} servings{open.totalTimeMinutes ? ` · ${open.totalTimeMinutes} min` : ''}
          {open.sourceUrl && (
            <> · <a href={open.sourceUrl} target="_blank" rel="noreferrer">{new URL(open.sourceUrl).hostname.replace(/^www\./, '')}</a></>
          )}
        </p>
        {open.imageUrl && <img className="hero" src={open.imageUrl} alt="" referrerPolicy="no-referrer" />}
        <section className="rating-box">
          <h3>Our rating</h3>
          <RatingForm
            key={`${open.id}:${open.rating ?? ''}:${open.ratingNote ?? ''}`}
            rating={open.rating}
            note={open.ratingNote}
            onSave={(r, n) => act(() => store.setRating(open.id, r, n))}
          />
        </section>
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
        {cooking && (
          <CookingView recipe={open} onClose={() => setCooking(false)} onRate={(r, n) => act(() => store.setRating(open.id, r, n))} />
        )}
        <button className="primary cook-start" onClick={() => setCooking(true)}>Start cooking</button>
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
      <ImportForm store={store} recipes={recipes} act={act} onImported={(d) => setDraft(d)} />
      <div className="row">
        <input type="search" placeholder="Search recipes" aria-label="Search recipes" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button onClick={() => setDraft({ ...EMPTY })}>Add by hand</button>
      </div>
      {recipes.some((r) => r.favorite) && (
        <div className="filters">
          <button className={`chip-toggle${favOnly ? ' on' : ''}`} aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
            ♥ Favourites
          </button>
        </div>
      )}
      {shown.length === 0 ? (
        <p className="muted">{recipes.length === 0 ? 'No recipes yet. Paste a link above to add your first.' : 'No recipes match.'}</p>
      ) : (
        <ul className="recipe-grid">
          {shown.map((r) => (
            <li key={r.id} className="recipe-cell">
              <Heart on={!!r.favorite} title={r.title} onToggle={() => toggleFav(r)} />
              <button className="recipe-card" onClick={() => setOpenId(r.id)}>
                {r.imageUrl ? <img src={r.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <div className="placeholder" aria-hidden>{r.title.trim()[0]?.toUpperCase()}</div>}
                <span className="title">{r.title}</span>
                {r.rating && <Stars value={r.rating} size="sm" />}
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

function Heart({ on, title, onToggle }: { on: boolean; title: string; onToggle: () => void }) {
  return (
    <button
      className={`heart${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${title} from favourites` : `Add ${title} to favourites`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {on ? '♥' : '♡'}
    </button>
  );
}

/** Pulls every http(s) link out of pasted text, one recipe per unique link. */
export function extractLinks(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"']+/g) ?? [];
  return [...new Set(found.map((u) => u.replace(/[),.;]+$/, '')))];
}

interface ImportResult { url: string; status: 'ok' | 'skipped' | 'failed'; message: string }

function ImportForm({ store, recipes, act, onImported }: { store: Store; recipes: Recipe[]; act: Props['act']; onImported: (d: Draft) => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [results, setResults] = useState<ImportResult[]>([]);
  const links = extractLinks(text);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (links.length === 0) return;
    setBusy(true);
    setError('');
    setResults([]);
    try {
      if (links.length === 1) {
        // One link: open it for checking before saving, as before.
        const r = await store.importRecipe(links[0]);
        onImported({ ...r, sourceUrl: r.sourceUrl ?? links[0] });
        setText('');
        return;
      }
      // Several links: import one at a time and save each straight away.
      const known = new Set(recipes.map((r) => r.sourceUrl).filter(Boolean));
      const out: ImportResult[] = [];
      for (const [i, url] of links.entries()) {
        setProgress(`Importing ${i + 1} of ${links.length}…`);
        if (known.has(url)) {
          out.push({ url, status: 'skipped', message: 'Already in your recipes' });
          continue;
        }
        try {
          const r = await store.importRecipe(url);
          await store.saveRecipe({ ...r, sourceUrl: r.sourceUrl ?? url });
          known.add(url);
          out.push({ url, status: 'ok', message: r.title });
        } catch (err) {
          out.push({ url, status: 'failed', message: err instanceof Error ? err.message : String(err) });
        }
        setResults([...out]);
      }
      setResults(out);
      setText(out.filter((r) => r.status === 'failed').map((r) => r.url).join('\n'));
      await act(async () => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  const added = results.filter((r) => r.status === 'ok').length;
  return (
    <form className="import" onSubmit={submit}>
      <label htmlFor="import-url">Add recipes from links</label>
      <textarea
        id="import-url"
        rows={links.length > 1 ? 5 : 2}
        placeholder={'Paste one or more links, one per line\nhttps://www.valdemarsro.dk/…'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="row">
        <button className="primary" disabled={busy || links.length === 0}>
          {busy ? progress || 'Fetching…' : links.length > 1 ? `Import ${links.length} recipes` : 'Import'}
        </button>
        {links.length > 1 && !busy && <span className="muted small">They're saved straight away. You can edit any of them later.</span>}
      </div>
      <p className="muted small">Works with sites that publish recipe data, like Valdemarsro, Arla and dk-kogebogen. One link opens the recipe so you can check it before saving.</p>
      {error && <p className="error">{error}</p>}
      {results.length > 0 && (
        <div className="import-results">
          <p className="small"><strong>{added} added</strong>{results.length > added ? `, ${results.length - added} not added` : ''}</p>
          <ul>
            {results.filter((r) => r.status !== 'ok').map((r) => (
              <li key={r.url} className="small"><span className={r.status === 'failed' ? 'error' : 'muted'}>{r.message}</span> <span className="muted">{r.url}</span></li>
            ))}
          </ul>
          {results.some((r) => r.status === 'failed') && <p className="muted small">The links that failed are left in the box so you can try again.</p>}
        </div>
      )}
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
