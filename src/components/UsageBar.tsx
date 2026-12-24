import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { getUsage, startConnectIps, type Usage } from '../api';

export const PLANS = [
  { plan: 'starter', label: 'Starter', price: 'NPR 3,000' },
  { plan: 'pro', label: 'Pro', price: 'NPR 6,000' },
] as const;

export const RETURNED: Record<string, string> = {
  success: 'Payment received. Your plan is active.',
  failed: 'The payment did not go through. Nothing was charged by Sanchar.',
  pending: 'We could not confirm the payment yet. If money left your account, contact us.',
};

/** Hands the payer to connectIPS: a real form POST, as NCHL's login page expects. */
export const goPay = async (plan: 'starter' | 'pro') => {
  const { url, fields } = await startConnectIps(plan);
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = url;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
};

// Colour lives in the number, bar and pill, not the card: the clean theme repaints every matchbox card's background.
const TONES = {
  ok: { bar: 'bg-emerald-600', text: 'text-emerald-800', pill: 'bg-emerald-100 text-emerald-800 border-emerald-700' },
  low: { bar: 'bg-amber-500', text: 'text-amber-800', pill: 'bg-amber-100 text-amber-900 border-amber-700' },
  full: { bar: 'bg-[#B8251B]', text: 'text-[#B8251B]', pill: 'bg-red-100 text-[#B8251B] border-[#B8251B]' },
};

/** Today's AI replies against the tenant's daily limit; paid tenants just see the count. Refreshes every minute. */
export const UsageBar: React.FC = () => {
  const [u, setU] = useState<Usage | null>(null);
  const [paying, setPaying] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    // Back from connectIPS: /?payment=success|failed|pending. Show it once, then tidy the address bar.
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get('payment');
    if (outcome) {
      setNote(RETURNED[outcome] ?? null);
      url.searchParams.delete('payment');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  }, []);
  useEffect(() => {
    const load = () => getUsage().then(setU).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);
  if (!u) return null;

  const limit = u.daily_limit;
  const share = limit === null ? 0 : u.used_today / Math.max(1, limit);
  const state = limit === null ? 'ok' : share >= 1 ? 'full' : share >= 0.8 ? 'low' : 'ok';
  const tone = TONES[state];
  const left = limit === null ? null : Math.max(0, limit - u.used_today);

  return (
    <section aria-label="AI replies today" className="matchbox-border p-3 bg-white">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/70">
          <Bot size={14} aria-hidden /> AI replies today
        </span>
        <span className={`border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${u.paid ? 'bg-emerald-700 text-white border-emerald-900' : 'bg-amber-100 text-amber-900 border-amber-700'}`}>
          {u.paid ? 'Paid' : 'Trial'}
        </span>
      </div>

      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`serif-heading text-3xl leading-none tabular-nums ${tone.text}`}>{u.used_today}</span>
        <span className="font-mono text-sm font-bold text-[#1A1A1A]/50 tabular-nums">
          {limit !== null ? `/ ${limit}` : 'replies'}
        </span>
        {left !== null && (
          <span className={`ml-auto border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${tone.pill}`}>
            {state === 'full' ? 'Limit reached' : `${left} left`}
          </span>
        )}
      </div>

      {limit !== null && (
        <div
          role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(u.used_today, limit)}
          className="mt-2 h-2.5 overflow-hidden rounded-full border-2 border-[#1A1A1A] bg-[#F0E4D4]"
        >
          <div className={`h-full ${tone.bar} transition-[width] duration-500`} style={{ width: `${Math.min(100, share * 100)}%` }} />
        </div>
      )}

      <p className="mt-2 font-mono text-[10px] leading-snug text-[#1A1A1A]/70">
        {limit === null
          ? 'No daily limit on your plan.'
          : state === 'full'
            ? <b className="text-[#B8251B]">Bot paused until midnight. Please reply to customers yourself.</b>
            : 'Resets at midnight.'}
      </p>

      {note && (
        <p role="status" className="mt-2 border border-[#1A1A1A] bg-[#F0E4D4] px-2 py-1 font-mono text-[10px] font-bold leading-snug">{note}</p>
      )}

      {!u.paid && (
        <div className="mt-2">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#1A1A1A]/70">Upgrade · pay with connectIPS</p>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {PLANS.map((p) => (
              <button
                key={p.plan}
                type="button"
                disabled={paying !== null}
                onClick={() => {
                  setPaying(p.plan);
                  setNote(null);
                  goPay(p.plan).catch((e: Error) => { setNote(e.message); setPaying(null); });
                }}
                className="border-2 border-[#1A1A1A] bg-[#1A2B4C] px-2 py-1.5 text-left text-white cursor-pointer hover:bg-black disabled:opacity-60 disabled:cursor-wait"
              >
                <span className="block font-mono text-[10px] font-bold uppercase">{paying === p.plan ? 'Opening…' : p.label}</span>
                <span className="block font-mono text-[11px] font-bold whitespace-nowrap">{p.price}</span>
                <span className="block font-mono text-[9px] opacity-80">per month</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {limit !== null && (u.contact_phone || u.contact_email) && (
        <div className="mt-2 font-mono text-[10px] leading-snug text-[#1A1A1A]/70">
          <p>Questions or another way to pay? Contact us:</p>
          <p className="mt-0.5 flex flex-wrap gap-x-2">
            {u.contact_phone && <a href={`tel:${u.contact_phone}`} className="whitespace-nowrap font-bold text-[#1A2B4C] underline">{u.contact_phone}</a>}
            {u.contact_email && <a href={`mailto:${u.contact_email}`} className="whitespace-nowrap font-bold text-[#1A2B4C] underline">{u.contact_email}</a>}
          </p>
        </div>
      )}
    </section>
  );
};
