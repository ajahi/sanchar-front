'use client';

import { useState } from 'react';
import { saveOwnerPhone } from '../api';
import { Dialog } from './Dialog';
import { message } from './lib';
import { Field } from './ui';

const VALID = /^\+?[0-9][0-9 -]{6,19}$/; // same rule as the backend

/** Asks an owner or admin for the mobile number the shop never gave (every Instagram sign-up). */
export function PhoneDialog({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!VALID.test(phone.trim())) return setError('Enter a mobile number, for example 98XXXXXXXX or +971 50 123 4567.');
    setBusy(true);
    setError('');
    try { await saveOwnerPhone(phone.trim()); onDone(); } catch (err) { setError(message(err)); setBusy(false); }
  }
  return (
    <Dialog title="Your mobile number" onClose={onDone}>
      <form onSubmit={save} className="space-y-4">
        <p className="text-muted">Add a mobile number to finish setting up your account. We only use it to help you get started, and to call you back if something needs fixing.</p>
        <Field label="Mobile number"><input type="tel" autoComplete="tel" required autoFocus className="input" placeholder="98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={onDone}>Later</button><button className="btn btn-primary disabled:opacity-50" disabled={busy}>{busy ? 'Saving…' : 'Save number'}</button></div>
      </form>
    </Dialog>
  );
}
