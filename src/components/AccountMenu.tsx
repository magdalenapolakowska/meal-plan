import { useEffect, useRef, useState } from 'react';

/** Round initial button that opens a small menu: the signed-in email, password settings and sign out. */
export function AccountMenu({
  email, onSignOut, passwordForm,
}: { email?: string; onSignOut?: () => void; passwordForm?: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (dialog && !d.open) d.showModal?.();
    if (!dialog && d.open) d.close();
  }, [dialog]);

  const initial = (email?.[0] ?? '?').toUpperCase();

  return (
    <div className="account-menu" ref={wrap}>
      <button className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label="Account settings" onClick={() => setOpen((v) => !v)}>
        {initial}
      </button>
      {open && (
        <div className="menu" role="menu">
          {email && <div className="menu-email muted small">{email}</div>}
          {passwordForm && (
            <button role="menuitem" onClick={() => { setOpen(false); setDialog(true); }}>Change password</button>
          )}
          {onSignOut && <button role="menuitem" onClick={() => { setOpen(false); onSignOut(); }}>Sign out</button>}
        </div>
      )}
      <dialog ref={dlg} className="sheet" onClose={() => setDialog(false)} onClick={(e) => { if (e.target === dlg.current) setDialog(false); }}>
        {dialog && (
          <>
            <h2>Password</h2>
            <p className="muted small">Use it with your email to sign in on any browser or device.</p>
            {passwordForm?.(() => setDialog(false))}
          </>
        )}
      </dialog>
    </div>
  );
}
