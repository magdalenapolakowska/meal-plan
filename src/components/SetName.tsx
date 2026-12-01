import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Saves the signed-in person's display name in their own auth profile (no table access needed). */
export function SetName({ client, current, onDone }: { client: SupabaseClient; current?: string; onDone: () => void }) {
  const [name, setName] = useState(current ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await client.auth.updateUser({ data: { display_name: name.trim() } });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  }

  return (
    <form onSubmit={submit} className="stack">
      <label htmlFor="display-name">Name</label>
      <input id="display-name" required maxLength={40} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="link" onClick={onDone}>Cancel</button>
      </div>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
