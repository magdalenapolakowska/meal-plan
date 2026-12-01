import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export function SignIn({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('sending');
    const { error } = await client.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) {
      setError(error.message);
      setState('error');
    } else setState('sent');
  }

  return (
    <main className="signin">
      <h1>Meal plan</h1>
      {state === 'sent' ? (
        <p>Check your inbox. We sent a sign-in link to <strong>{email}</strong>.</p>
      ) : (
        <form onSubmit={submit} className="stack">
          <label htmlFor="email">Your email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="primary" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
          </button>
          {state === 'error' && <p className="error">{error}</p>}
        </form>
      )}
    </main>
  );
}
