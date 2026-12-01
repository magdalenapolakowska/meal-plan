import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/backend';
import { createLocalStore } from './lib/localStore';
import { createSupabaseStore } from './lib/supabaseStore';
import type { Store } from './lib/store';
import { SetPassword, SignIn } from './components/SignIn';
import { Planner } from './components/Planner';
import { SetName } from './components/SetName';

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

  const meta = session?.user.user_metadata as { display_name?: string } | undefined;
  const name = meta?.display_name?.trim() || undefined;

  if (supabase && session === undefined) return <div className="center muted">Loading…</div>;
  if (supabase && !session) return <SignIn client={supabase} />;
  return (
    <Planner
      store={store!}
      userEmail={session?.user.email}
      userName={name}
      onSignOut={supabase ? () => void supabase!.auth.signOut() : undefined}
      accountDialogs={
        supabase
          ? [
              {
                label: 'Change name',
                title: 'Your name',
                hint: 'Shown in the greeting at the top.',
                render: (close) => <SetName client={supabase!} current={name} onDone={close} />,
              },
              {
                label: 'Change password',
                title: 'Password',
                hint: 'Use it with your email to sign in on any browser or device.',
                render: (close) => <SetPassword client={supabase!} onDone={close} />,
              },
            ]
          : undefined
      }
    />
  );
}
