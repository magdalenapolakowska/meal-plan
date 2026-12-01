import { useEffect, useRef, useState } from 'react';
import type { Recipe } from '../lib/types';
import { RatingForm } from './Rating';

/** Full-screen, big-text recipe for the kitchen. Keeps the screen awake while open. */
export function CookingView({
  recipe, servings, onClose, onRate,
}: { recipe: Recipe; servings?: number; onClose: () => void; onRate?: (rating: number | null, note: string) => Promise<void> }) {
  const [rating, setRating] = useState(false);
  const [doneIngredients, setDoneIngredients] = useState<Set<number>>(new Set());
  const [step, setStep] = useState(0);
  const [awake, setAwake] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    type Sentinel = { release: () => Promise<void>; addEventListener: (t: 'release', f: () => void) => void };
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
    let sentinel: Sentinel | null = null;
    let closed = false;
    const lock = async () => {
      if (!wl || document.visibilityState !== 'visible') return;
      try {
        sentinel = await wl.request('screen');
        if (closed) return void sentinel.release();
        setAwake(true);
        sentinel.addEventListener('release', () => setAwake(false));
      } catch {
        setAwake(false);
      }
    };
    void lock();
    // The browser drops the lock when the app is hidden; take it again on return.
    const onVisible = () => void lock();
    document.addEventListener('visibilitychange', onVisible);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      void sentinel?.release();
    };
  }, []);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.querySelector('.cook-steps li.current')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [step]);

  const toggle = (i: number) =>
    setDoneIngredients((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  const steps = recipe.instructions;

  return (
    <div className="cooking" role="dialog" aria-modal="true" aria-label={`Cooking ${recipe.title}`}>
      <header className="cooking-bar">
        <span className="muted small">{awake ? 'Screen stays on' : ''}</span>
        <button className="link" onClick={() => (onRate && !rating ? setRating(true) : onClose())}>{rating ? 'Close' : 'Done'}</button>
      </header>
      {rating && onRate ? (
        <div className="cooking-body rate-step">
          <h1>How was it?</h1>
          <p className="muted">{recipe.title}</p>
          <RatingForm
            rating={recipe.rating}
            note={recipe.ratingNote}
            onSave={async (r, n) => {
              await onRate(r, n);
              onClose();
            }}
            onCancel={onClose}
          />
        </div>
      ) : (
      <div className="cooking-body">
        <h1>{recipe.title}</h1>
        {servings && servings !== recipe.servings && (
          <p className="muted">The recipe is for {recipe.servings}; you are cooking for {servings}.</p>
        )}

        <h2>Ingredients</h2>
        <ul className="cook-ingredients">
          {recipe.ingredients.map((i, n) => (
            <li key={n}>
              <button className={doneIngredients.has(n) ? 'done' : ''} aria-pressed={doneIngredients.has(n)} onClick={() => toggle(n)}>
                {i}
              </button>
            </li>
          ))}
        </ul>

        {steps.length > 0 && (
          <>
            <h2>Steps</h2>
            <ol className="cook-steps">
              {steps.map((s, n) => (
                <li key={n} className={n === step ? 'current' : n < step ? 'past' : ''}>
                  <button onClick={() => setStep(n)}>
                    <span className="num">{n + 1}</span>
                    <span>{s}</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      )}
      {!rating && steps.length > 1 && (
        <footer className="cooking-nav">
          <button disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
          <span className="muted">Step {step + 1} of {steps.length}</span>
          <button className="primary" disabled={step >= steps.length - 1} onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}>
            Next
          </button>
        </footer>
      )}
    </div>
  );
}
