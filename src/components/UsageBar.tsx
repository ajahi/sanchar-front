import React, { useEffect, useState } from 'react';
import { getUsage, type Usage } from '../api';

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
  const full = limit !== null && u.used_today >= limit;
  return (
    <div className={`matchbox-border p-3 ${full ? 'bg-red-100 border-[#B8251B]' : 'bg-white'}`}>
      <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase">
        <span>AI replies today: {u.used_today}{limit !== null ? ` / ${limit}` : ''}</span>
        <span className={`px-1 border border-black text-[9px] ${u.paid ? 'bg-emerald-700 text-white' : 'bg-amber-200'}`}>{u.paid ? 'PAID' : 'TRIAL'}</span>
      </div>
      {limit !== null && (
        <div className="mt-1.5 h-2 border border-black bg-[#F0E4D4]">
          <div className={`h-full ${full ? 'bg-[#B8251B]' : 'bg-emerald-700'}`} style={{ width: `${Math.min(100, (u.used_today / Math.max(1, limit)) * 100)}%` }} />
        </div>
      )}
      {limit !== null && (
        <p className="mt-1.5 text-[10px] font-mono leading-snug text-[#1A1A1A]/70 normal-case">
          {full ? 'Bot paused until midnight: reply yourself. ' : 'Resets at midnight. '}
          More? Send a request and payment screenshot to{u.contact_phone ? ` ${u.contact_phone}` : ' us'}{u.contact_email ? ` or ${u.contact_email}` : ''}.
        </p>
      )}
    </div>
  );
};
