import { useEffect, useRef, useState } from 'react';

export interface AccountDialog {
  label: string;
  title: string;
  hint?: string;
  render: (close: () => void) => React.ReactNode;
}

/** Round initial button that opens a small menu: the signed-in person, settings dialogs and sign out. */
export function AccountMenu({
  email, name, onSignOut, dialogs = [],
}: { email?: string; name?: string; onSignOut?: () => void; dialogs?: AccountDialog[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<AccountDialog | null>(null);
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
    if (active && !d.open) d.showModal?.();
    if (!active && d.open) d.close();
  }, [active]);

  const initial = ((name || email)?.[0] ?? '?').toUpperCase();
  const close = () => setActive(null);

  return (
    <div className="account-menu" ref={wrap}>
      <button className="avatar" aria-haspopup="menu" aria-expanded={open} aria-label="Account settings" onClick={() => setOpen((v) => !v)}>
        {initial}
      </button>
      {open && (
        <div className="menu" role="menu">
          {(name || email) && (
            <div className="menu-email small">
              {name && <strong>{name}</strong>}
              {email && <span className="muted">{email}</span>}
            </div>
          )}
          {dialogs.map((d) => (
            <button key={d.label} role="menuitem" onClick={() => { setOpen(false); setActive(d); }}>{d.label}</button>
          ))}
          {onSignOut && <button role="menuitem" onClick={() => { setOpen(false); onSignOut(); }}>Sign out</button>}
        </div>
      )}
      <dialog ref={dlg} className="sheet" onClose={close} onClick={(e) => { if (e.target === dlg.current) close(); }}>
        {active && (
          <>
            <h2>{active.title}</h2>
            {active.hint && <p className="muted small">{active.hint}</p>}
            {active.render(close)}
          </>
        )}
      </dialog>
    </div>
  );
}
