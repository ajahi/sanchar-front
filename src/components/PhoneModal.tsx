'use client';

import { useState } from 'react';
import { Phone } from 'lucide-react';
import { saveOwnerPhone } from '../api';
import { Modal } from './Modal';

export const VALID = /^\+?[0-9][0-9 -]{6,19}$/; // same rule as the backend

/** Asks a shop owner with no number on file (Instagram sign-ups never give one) for a mobile number. */
export function PhoneModal({ open, onDone }: { open: boolean; onDone: (saved: boolean) => void }) {
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const value = phone.trim();
    if (!VALID.test(value)) return setError('Enter a mobile number, for example 98XXXXXXXX or +971 50 123 4567.');
    setSaving(true);
    setError(null);
    try {
      await saveOwnerPhone(value);
      onDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={() => onDone(false)} title="Your mobile number" icon={Phone} size="sm">
      <form
        className="flex flex-col gap-3 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <p className="text-sm leading-relaxed">
          Add a mobile number to finish setting up your account. We only use it to help you get started, and to call you
          back if Sanchar isn&apos;t the right fit or something needs fixing.
        </p>
        <label className="flex flex-col gap-1 text-xs font-bold uppercase font-mono">
          Mobile number
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            autoFocus
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="98XXXXXXXX"
            className="border-2 border-black bg-white px-3 py-2 text-base font-normal normal-case"
          />
        </label>
        {error && <p role="alert" className="text-sm font-semibold text-[#B8251B]">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => onDone(false)} className="px-3 py-2 text-sm font-bold underline cursor-pointer">
            Later
          </button>
          <button
            type="submit"
            disabled={saving}
            className="border-2 border-black bg-[#B8251B] px-4 py-2 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save number'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
