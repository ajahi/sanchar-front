'use client';

import { useOwnerEmail, WHY } from '../ownerEmail';
import { Field } from './ui';

/** Shown to an owner who signed up with Instagram: after the phone question, and in Staff instead of the invite form. */
export function OwnerEmailForm({ onAdded, onLater }: { onAdded: () => void; onLater?: () => void }) {
  const f = useOwnerEmail(onAdded);
  if (f.sent) return (
    <div className="space-y-4">
      <p role="status" className="font-semibold">{f.sent}</p>
      <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={f.again}>Use another email</button>{onLater && <button type="button" className="btn btn-primary" onClick={onLater}>Close</button>}</div>
    </div>
  );
  return (
    <form onSubmit={f.save} className="space-y-4">
      <p className="text-muted">{WHY}</p>
      <Field label="Email"><input type="email" autoComplete="email" required className="input" value={f.email} onChange={(e) => f.setEmail(e.target.value)} /></Field>
      <Field label="New password" hint="At least 8 characters."><input type="password" autoComplete="new-password" required minLength={8} className="input" value={f.password} onChange={(e) => f.setPassword(e.target.value)} /></Field>
      {f.error && <p role="alert" className="font-semibold text-bad">{f.error}</p>}
      <div className="flex justify-end gap-2">{onLater && <button type="button" className="btn" onClick={onLater}>Later</button>}<button className="btn btn-primary disabled:opacity-50" disabled={f.busy}>{f.busy ? 'Sending…' : 'Send link'}</button></div>
    </form>
  );
}
