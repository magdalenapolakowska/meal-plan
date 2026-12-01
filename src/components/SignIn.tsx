import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Mode = 'password' | 'link';

export function SignIn({ client }: { client: SupabaseClient }) {
  const [mode, setMode] = useState<Mode>('link');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState('');
  const address = email.trim().toLowerCase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setState('busy');
    if (mode === 'password') {
      const { error } = await client.auth.signInWithPassword({ email: address, password });
      if (error) {
        setError(
          /invalid login/i.test(error.message)
            ? 'Wrong email or password. No password yet? Sign in with a link once and set one in the account menu.'
            : error.message,
        );
      }
      setState('idle'); // On success the auth listener in App switches to the planner.
      return;
    }
    const { error } = await client.auth.signInWithOtp({
      email: address,
      // Never create an account here: only people already invited in Supabase can sign in.
      options: { emailRedirectTo: window.location.origin + window.location.pathname, shouldCreateUser: false },
    });
    if (error) {
      setError(
        /rate limit/i.test(error.message)
          ? 'Too many emails in a short time. Wait a while and try again.'
          : /signups? not allowed|not found|otp_disabled/i.test(error.message)
            ? 'This email has no access to this meal planner.'
            : error.message,
      );
      setState('idle');
    } else setState('sent');
  }

  function switchTo(m: Mode) {
    setMode(m);
    setError('');
    setState('idle');
  }

  return (
    <main className="signin">
      <h1>Meal plan</h1>
      {state === 'sent' ? (
        <div className="stack">
          <p>
            Check your inbox. We sent a sign-in link to <strong>{address}</strong>. The link signs you in in the
            browser it opens in.
          </p>
          <button type="button" className="link" onClick={() => switchTo('password')}>Sign in with a password instead</button>
        </div>
      ) : (
        <form onSubmit={submit} className="stack">
          <label htmlFor="email">Your email</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode === 'password' && (
            <>
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          )}
          <button className="primary" disabled={state === 'busy'}>
            {state === 'busy' ? 'One moment…' : mode === 'password' ? 'Sign in' : 'Email me a sign-in link'}
          </button>
          {error && <p className="error">{error}</p>}
          <button type="button" className="link" onClick={() => switchTo(mode === 'password' ? 'link' : 'password')}>
            {mode === 'password' ? 'Email me a sign-in link instead' : 'Sign in with a password'}
          </button>
        </form>
      )}
    </main>
  );
}

/** Lets a signed-in person set or change their password, so other browsers can sign in without email. */
export function SetPassword({ client, onDone }: { client: SupabaseClient; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    const { error } = await client.auth.updateUser({ password });
    setBusy(false);
    if (error) setMessage(error.message);
    else {
      setSaved(true);
      setMessage('Saved. You can now sign in with your email and this password in any browser.');
    }
  }

  return (
    <form onSubmit={submit} className="stack password-form">
      <label htmlFor="new-password">New password (at least 6 characters)</label>
      <input
        id="new-password"
        type="password"
        minLength={6}
        required
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <div className="row">
        {!saved && <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>}
        <button type="button" className="link" onClick={onDone}>{saved ? 'Close' : 'Cancel'}</button>
      </div>
      {message && <p className={saved ? 'muted small' : 'error'}>{message}</p>}
    </form>
  );
}
