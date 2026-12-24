'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MessagesSquare, ShoppingCart, UserRound } from 'lucide-react';
import { getDashboard, getUsage, listConversations, listLeads, type Dashboard as Figures } from '@/src/api';
import { goPay, PLANS, RETURNED } from '@/src/components/UsageBar';
import { ChannelLogo } from '@/src/new/ChannelLogo';
import { listLabel } from '@/src/new/dates';
import { CHANNEL, CHANNELS, comeBackHere, handleOf, message, orderState, takeQuery, useLoad } from '@/src/new/lib';
import { useSession } from '@/src/new/Shell';
import { Cards } from '@/src/new/Skeletons';
import { Avatar, Page, PageHeader, Pill, Problem, Tabs } from '@/src/new/ui';

const RANGES = [{ label: '7 days', days: 7 }, { label: '2 weeks', days: 14 }, { label: '1 month', days: 30 }];
const TILE = 'size-8 shrink-0 rounded-lg';
const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

const day = (at: string | number) => new Date(at).toLocaleDateString('en', { timeZone: 'Asia/Kathmandu' });
/** ponytail: goes by the last change, all the API gives; a day-accurate count needs its created date. */
const ordersToday = () => Promise.all([listLeads('new'), listLeads('confirmed')])
  .then((all) => all.flat().filter((l) => orderState(l.order, l.status) === 'Confirmed' && day(l.updated_at) === day(Date.now())).length);

function Segment({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="eyebrow !font-sans">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

/** One "label: number" line. The number pops when it changes. */
function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="flex items-center gap-3 py-1.5 text-sm">
      {icon}
      <span className="text-muted">{label}</span>
      <b key={value} className="ml-auto animate-pop font-display text-lg tabular-nums">{value.toLocaleString('en-IN')}</b>
    </div>
  );
}

/** Today's AI replies against the daily limit, and the way to a paid plan. */
function Plan({ note, setNote }: { note: string; setNote: (note: string) => void }) {
  const { canManage } = useSession();
  const { data: u, error, load } = useLoad(getUsage);
  const [paying, setPaying] = useState('');
  useEffect(() => { const t = setInterval(load, 60_000); return () => clearInterval(t); }, []);
  if (!u) return <Segment title="AI replies today"><p className="my-auto text-sm text-muted">{error || 'Loading…'}</p></Segment>;
  const limit = u.daily_limit;
  const left = limit === null ? 0 : Math.max(0, limit - u.used_today);
  return (
    <Segment title="AI replies today" aside={<Pill tone={u.paid ? 'good' : 'warn'}>{u.paid ? 'Paid' : 'Trial'}</Pill>}>
      {limit === null ? <>
        <b className="font-display text-4xl tabular-nums">{u.used_today}</b>
        <p className="text-xs text-muted">No daily limit on your plan.</p>
      </> : <>
        <p className="font-display"><b className={`text-4xl tabular-nums ${left ? '' : 'text-bad'}`}>{left}</b><span className="text-lg text-muted">/{limit} left</span></p>
        <div role="progressbar" aria-label="AI replies left today" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={left} className="my-2 h-2.5 overflow-hidden rounded-full border bg-inset">
          <div className="grad h-full rounded-full" style={{ width: `${(left / Math.max(1, limit)) * 100}%` }} />
        </div>
        <p className={`text-xs ${left ? 'text-muted' : 'font-semibold text-bad'}`}>{left ? 'Resets at midnight.' : 'The bot is paused until midnight. Please reply yourself.'}</p>
      </>}
      {!u.paid && canManage && (
        <div className="mt-3 border-t pt-3">
          <p className="text-xs text-muted">Upgrade with connectIPS</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PLANS.map((p) => (
              <button key={p.plan} disabled={!!paying} className="rounded-xl border bg-surface px-3 py-2 text-left text-xs transition hover:border-accent/50 hover:bg-tint disabled:opacity-50"
                onClick={() => { setPaying(p.plan); setNote(''); comeBackHere(); goPay(p.plan).catch((e) => { setNote(message(e)); setPaying(''); }); }}>
                <b className="block text-sm">{paying === p.plan ? 'Opening…' : p.label}</b>{p.price} / month
              </button>
            ))}
          </div>
        </div>
      )}
      {note && <p role="status" className="mt-2 text-xs font-semibold">{note}</p>}
      {limit !== null && (u.contact_phone || u.contact_email) && (
        <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-muted">Questions?
          {u.contact_phone && <a className="font-semibold underline" href={`tel:${u.contact_phone}`}>{u.contact_phone}</a>}
          {u.contact_email && <a className="font-semibold underline" href={`mailto:${u.contact_email}`}>{u.contact_email}</a>}
        </p>
      )}
    </Segment>
  );
}

export default function Dashboard() {
  const [range, setRange] = useState(RANGES[0].label);
  const [figures, setFigures] = useState<Figures | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { data: orders } = useLoad(ordersToday);
  const { data: chats } = useLoad(listConversations);
  const [note, setNote] = useState('');

  useEffect(() => { setNote((n) => RETURNED[takeQuery().get('payment') ?? ''] ?? n); }, []); // back from connectIPS
  useEffect(() => {
    let current = true; // a slow answer for the previous range must not win
    setError('');
    getDashboard(RANGES.find((r) => r.label === range)!.days).then((d) => current && setFigures(d)).catch((e) => current && setError(message(e)));
    return () => { current = false; };
  }, [range, attempt]);

  const waiting = chats?.filter((c) => c.status === 'NEEDS_HUMAN') ?? [];

  return (
    <Page>
      <PageHeader title="Dashboard" sub="Namaste 🙏 A quick look at how your channels are doing.">
        <Tabs tabs={RANGES} value={range} onChange={setRange} />
      </PageHeader>
      {error && <Problem text={error} onRetry={() => setAttempt(attempt + 1)} />}
      {!figures && !error && <Cards />}
      {figures && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Segment title="Messages received" aside={<span className="text-xs text-muted">{sum(figures.new_messages).toLocaleString('en-IN')} total</span>}>
            {CHANNELS.map((c) => <Row key={c} icon={<ChannelLogo channel={c} className={TILE} />} label={CHANNEL[c]} value={figures.new_messages[c]} />)}
          </Segment>
          <Segment title="Replies sent" aside={<span className="text-xs text-muted">{sum(figures.messages_handled).toLocaleString('en-IN')} total</span>}>
            {CHANNELS.map((c) => <Row key={c} icon={<ChannelLogo channel={c} className={TILE} />} label={CHANNEL[c]} value={figures.messages_handled[c]} />)}
          </Segment>
          <Segment title="Right now">
            <Row icon={<span className={`${TILE} grid place-items-center bg-[#cc3316] text-white`}><UserRound size={16} /></span>} label="Waiting for a person" value={chats ? waiting.length : '–'} />
            <Row icon={<span className={`${TILE} grid place-items-center bg-[#92500a] text-white`}><ShoppingCart size={16} /></span>} label="Orders today" value={orders ?? '–'} />
            <Row icon={<span className={`${TILE} grid place-items-center bg-[#11643d] text-white`}><MessagesSquare size={16} /></span>} label="Open conversations" value={chats?.length ?? '–'} />
          </Segment>
          <Plan note={note} setNote={setNote} />
        </div>
      )}

      {figures && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="card !rounded-3xl bg-radial-[at_100%_0%] from-[#ffb627]/20 to-transparent to-60% p-6">
            <h2 className="font-bold">Waiting for a person</h2>
            <ul className="mt-2 divide-y">
              {waiting.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link href={`/new/conversations?id=${c.id}`} className="flex items-center gap-3 py-3 text-sm transition duration-300 hover:opacity-75">
                    <Avatar name={c.customerName!} />
                    <span className="min-w-0 flex-1"><b className="block truncate">{c.customerName}</b><span className="block truncate text-muted">{c.leadOrder?.items ?? handleOf(c)}</span></span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-muted"><ChannelLogo channel={c.channel} className="size-5 rounded-full" />{c.lastMessageAt && listLabel(Date.parse(c.lastMessageAt!))}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {chats && !waiting.length && <p className="py-6 text-sm text-muted">Nobody is waiting. 🎉</p>}
          </section>
          <section className="card !rounded-3xl bg-radial-[at_0%_100%] from-[#d81b60]/10 to-transparent to-60% p-6">
            <h2 className="font-bold">Customers ask most</h2>
            <p className="text-sm text-muted">Last {range}</p>
            <ol className="mt-3 space-y-3 text-sm">
              {figures.top_queries.map((t) => <li key={t.text} className="flex justify-between gap-3"><span className="min-w-0 break-words text-muted">{t.text}</span><b className="tabular-nums">{t.count}</b></li>)}
            </ol>
            {!figures.top_queries.length && <p className="py-6 text-sm text-muted">No questions in this period yet.</p>}
          </section>
        </div>
      )}
    </Page>
  );
}
