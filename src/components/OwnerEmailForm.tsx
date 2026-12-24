'use client';

import { Mail } from 'lucide-react';
import { useOwnerEmail, WHY } from '../ownerEmail';
import { Modal } from './Modal';

const input = 'border-2 border-black bg-white px-3 py-2 text-base font-normal normal-case';
const label = 'flex flex-col gap-1 text-xs font-bold uppercase font-mono';

/** Shown to an owner who signed up with Instagram: after the phone question, and in Staff instead of the invite form. */
export function OwnerEmailForm({ onAdded, onLater }: { onAdded: () => void; onLater?: () => void }) {
  const f = useOwnerEmail(onAdded);
  if (f.sent) return (
    <div className="flex flex-col gap-3 p-5">
      <p role="status" className="text-sm font-semibold leading-relaxed">{f.sent}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={f.again} className="px-3 py-2 text-sm font-bold underline cursor-pointer">Use another email</button>
        {onLater && <button type="button" onClick={onLater} className="border-2 border-black bg-[#B8251B] px-4 py-2 text-sm font-bold text-white cursor-pointer">Close</button>}
      </div>
    </div>
  );
  return (
    <form className="flex flex-col gap-3 p-5" onSubmit={f.save}>
      <p className="text-sm leading-relaxed">{WHY}</p>
      <label className={label}>
        Email
        <input type="email" autoComplete="email" required value={f.email} onChange={(e) => f.setEmail(e.target.value)} className={input} />
      </label>
      <label className={label}>
        New password (min 8)
        <input type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={(e) => f.setPassword(e.target.value)} className={input} />
      </label>
      {f.error && <p role="alert" className="text-sm font-semibold text-[#B8251B]">{f.error}</p>}
      <div className="flex justify-end gap-2">
        {onLater && <button type="button" onClick={onLater} className="px-3 py-2 text-sm font-bold underline cursor-pointer">Later</button>}
        <button type="submit" disabled={f.busy} className="border-2 border-black bg-[#B8251B] px-4 py-2 text-sm font-bold text-white cursor-pointer disabled:opacity-60">{f.busy ? 'Sending…' : 'Send link'}</button>
      </div>
    </form>
  );
}

export function OwnerEmailModal({ open, onAdded, onLater }: { open: boolean; onAdded: () => void; onLater: () => void }) {
  return <Modal open={open} onClose={onLater} title="Add your email" icon={Mail} size="sm"><OwnerEmailForm onAdded={onAdded} onLater={onLater} /></Modal>;
}
