import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export function SignIn({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'verifying'>('idle');
  const [error, setError] = useState('');
  const address = email.trim().toLowerCase();

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setState('sending');
    const { error } = await client.auth.signInWithOtp({
      email: address,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) {
      setError(
        /rate limit/i.test(error.message)
          ? 'Too many emails were sent in a short time. Wait a bit, or use the code from the last email.'
          : error.message,
      );
      setState('idle');
    } else setState('sent');
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setState('verifying');
    const { error } = await client.auth.verifyOtp({ email: address, token: code.replace(/\D/g, ''), type: 'email' });
    if (error) {
      setError(/expired|invalid/i.test(error.message) ? 'That code didn’t work. Check it, or send a new email.' : error.message);
      setState('sent');
    }
    // On success the auth listener in App switches to the planner.
  }

  return (
    <main className="signin">
      <h1>Meal plan</h1>
      {state === 'sent' || state === 'verifying' ? (
        <form onSubmit={verify} className="stack">
          <p>
            We emailed <strong>{address}</strong>. Tap the link in it, or type the code from the email here.
          </p>
          <label htmlFor="code">Code from the email</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,12}"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button className="primary" disabled={state === 'verifying'}>
            {state === 'verifying' ? 'Signing in…' : 'Sign in'}
          </button>
          {error && <p className="error">{error}</p>}
          <button type="button" className="link" onClick={() => { setCode(''); setError(''); setState('idle'); }}>
            Use another email or send again
          </button>
        </form>
      ) : (
        <form onSubmit={send} className="stack">
          <label htmlFor="email">Your email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="primary" disabled={state === 'sending'}>
            {state === 'sending' ? 'Sending…' : 'Email me a sign-in code'}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </main>
  );
}
