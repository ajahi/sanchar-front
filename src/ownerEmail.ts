import { useEffect, useState } from 'react';
import { addOwnerEmail, getMe } from './api';
import { message } from './new/lib';

export const WHY = 'You signed up with Instagram, so we have no email for you. Add one to log in without Instagram and to invite staff. It is the same account: both ways open it.';

/** The state behind "Add your email", for the old and the new dashboard's form. onAdded runs once the link was opened. */
export function useOwnerEmail(onAdded: () => void) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(''); // what to tell them once the link is on its way

  // The link opens in another tab: look again when they come back to this one.
  useEffect(() => {
    if (!sent) return;
    const look = () => { getMe().then((me) => { if (!me.needs_email) onAdded(); }).catch(() => undefined); };
    window.addEventListener('focus', look);
    return () => window.removeEventListener('focus', look);
  }, [sent, onAdded]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { replaces_staff } = await addOwnerEmail({ email: email.trim(), password });
      setSent(`We sent a link to ${email.trim()}. Open it to finish.${replaces_staff ? ' This email is a staff login in your shop now: opening the link replaces it with your owner login.' : ''}`);
    } catch (err) { setError(message(err)); }
    setBusy(false);
  }
  return { email, setEmail, password, setPassword, busy, error, sent, again: () => setSent(''), save };
}
