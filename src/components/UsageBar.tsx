import React, { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { getUsage, type Usage } from '../api';

// Colour lives in the number, bar and pill, not the card: the clean theme repaints every matchbox card's background.
const TONES = {
  ok: { bar: 'bg-emerald-600', text: 'text-emerald-800', pill: 'bg-emerald-100 text-emerald-800 border-emerald-700' },
  low: { bar: 'bg-amber-500', text: 'text-amber-800', pill: 'bg-amber-100 text-amber-900 border-amber-700' },
  full: { bar: 'bg-[#B8251B]', text: 'text-[#B8251B]', pill: 'bg-red-100 text-[#B8251B] border-[#B8251B]' },
};

/** Today's AI replies against the tenant's daily limit; paid tenants just see the count. Refreshes every minute. */
export const UsageBar: React.FC = () => {
  const [u, setU] = useState<Usage | null>(null);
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

      {limit !== null && (u.contact_phone || u.contact_email) && (
        <div className="mt-2 font-mono text-[10px] leading-snug text-[#1A1A1A]/70">
          <p>Need more? Send a request and payment screenshot to:</p>
          <p className="mt-0.5 flex flex-wrap gap-x-2">
            {u.contact_phone && <a href={`tel:${u.contact_phone}`} className="whitespace-nowrap font-bold text-[#1A2B4C] underline">{u.contact_phone}</a>}
            {u.contact_email && <a href={`mailto:${u.contact_email}`} className="whitespace-nowrap font-bold text-[#1A2B4C] underline">{u.contact_email}</a>}
          </p>
        </div>
      )}
    </section>
  );
};
