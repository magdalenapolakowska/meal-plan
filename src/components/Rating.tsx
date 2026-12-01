import { useState } from 'react';

export function Stars({ value, onChange, size = 'md' }: { value?: number; onChange?: (n: number | null) => void; size?: 'sm' | 'md' | 'lg' }) {
  const v = value ?? 0;
  if (!onChange) {
    return (
      <span className={`stars ${size}`} aria-label={v ? `${v} of 5 stars` : 'Not rated'}>
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= v ? 'on' : ''}>★</span>)}
      </span>
    );
  }
  return (
    <span className={`stars ${size} editable`} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === v}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= v ? 'on' : ''}
          // Tapping the current rating again clears it.
          onClick={() => onChange(n === v ? null : n)}
        >
          ★
        </button>
      ))}
    </span>
  );
}

/** Stars plus a note for next time. Saves with the button. */
export function RatingForm({
  rating, note, onSave, onCancel, saveLabel = 'Save',
}: { rating?: number; note?: string; onSave: (r: number | null, note: string) => void | Promise<void>; onCancel?: () => void; saveLabel?: string }) {
  const [r, setR] = useState<number | null>(rating ?? null);
  const [n, setN] = useState(note ?? '');
  const [busy, setBusy] = useState(false);
  const changed = r !== (rating ?? null) || n !== (note ?? '');
  return (
    <form
      className="rating-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await onSave(r, n);
        setBusy(false);
      }}
    >
      <Stars value={r ?? undefined} onChange={setR} size="lg" />
      <textarea rows={2} placeholder="Note for next time, e.g. more chili" aria-label="Note for next time" value={n} onChange={(e) => setN(e.target.value)} />
      <div className="row">
        <button className="primary" disabled={busy || (!changed && !onCancel)}>{busy ? 'Saving…' : saveLabel}</button>
        {onCancel && <button type="button" className="link" onClick={onCancel}>Skip</button>}
      </div>
    </form>
  );
}
