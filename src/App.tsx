import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/backend';
import { createLocalStore } from './lib/localStore';
import { createSupabaseStore } from './lib/supabaseStore';
import type { Store } from './lib/store';
import { SetPassword, SignIn } from './components/SignIn';
import { Planner } from './components/Planner';

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const store: Store | null = useMemo(() => {
    if (!supabase) return createLocalStore();
    return session ? createSupabaseStore(supabase) : null;
  }, [session]);

  if (supabase && session === undefined) return <div className="center muted">Loading…</div>;
  if (supabase && !session) return <SignIn client={supabase} />;
  return (
    <Planner
      store={store!}
      userEmail={session?.user.email}
      onSignOut={supabase ? () => void supabase!.auth.signOut() : undefined}
      passwordForm={supabase ? (close) => <SetPassword client={supabase!} onDone={close} /> : undefined}
    />
  );
}
