'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CircleCheck, Inbox, MapPin, MessageSquare, Phone, Settings, XCircle } from 'lucide-react';
import { getKitchen, getKitchenCatalog, listLeads, setLeadStatus, type KitchenCatalog, type KitchenSettings, type Lead, type LeadStatus } from '@/src/api';
import { JsonPostBar, KitchenOrder, KitchenSettingsBar, SentBadge } from '@/src/components/KitchenPanel';
import { ChannelLogo } from '@/src/dashboard/ChannelLogo';
import { listLabel } from '@/src/dashboard/dates';
import { Dialog } from '@/src/dashboard/Dialog';
import { CHANNEL, message, orderState, useLoad, type OrderState } from '@/src/dashboard/lib';
import { useSession } from '@/src/dashboard/Shell';
import { Rows } from '@/src/dashboard/Skeletons';
import { Avatar, Empty, Page, PageHeader, Pill, Problem, SearchInput, Stat, Tabs } from '@/src/dashboard/ui';

const STATUSES: LeadStatus[] = ['new', 'confirmed', 'cancelled'];
const STATES: OrderState[] = ['Confirmed', 'Number shared', 'Cancelled'];
const TONE = { Confirmed: 'good', 'Number shared': 'warn', Cancelled: 'bad' } as const;
const stateOf = (l: Lead) => orderState(l.order, l.status);
const LISTED = 200; // the API lists at most this many of one status

/** The customer confirms the order with the bot, in the chat. Staff only step in to cancel one. */
export default function Orders() {
  const { canManage } = useSession();
  // One call per status, so a long history of confirmed orders never pushes new ones off the list.
  const { data: leads, setData: setLeads, error, load } = useLoad(() => Promise.all(STATUSES.map((s) => listLeads(s))).then((all) => all.flat().sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))));
  const [tab, setTab] = useState<string>('Confirmed');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState('');
  const [settings, setSettings] = useState(false);
  const [kitchen, setKitchen] = useState<KitchenSettings | null>(null);
  const [catalog, setCatalog] = useState<KitchenCatalog | null>(null);
  const [sending, setSending] = useState<Lead | null>(null); // its kitchen window is open

  useEffect(() => { getKitchen().then(setKitchen).catch(() => undefined); }, []);
  useEffect(() => { if (kitchen?.configured) getKitchenCatalog().then(setCatalog).catch(() => setCatalog(null)); }, [kitchen?.configured, kitchen?.synced_at]);

  const count = (s: OrderState) => {
    const n = leads?.filter((l) => stateOf(l) === s).length ?? 0;
    // The API lists orders before bare numbers, so a full list of new ones cuts off numbers first.
    const cut = n >= LISTED || (s === 'Number shared' && leads!.filter((l) => l.status === 'new').length >= LISTED);
    return cut ? `${n}+` : n;
  };
  const shown = (leads ?? []).filter((l) => (tab === 'All' || stateOf(l) === tab)
    && [l.order?.name, l.customer_name, l.phone, l.order?.items, l.order?.address].join(' ').toLowerCase().includes(q.trim().toLowerCase()));

  async function mark(lead: Lead, status: LeadStatus) {
    setBusy(lead.id);
    setFailed('');
    try {
      const saved = await setLeadStatus(lead.id, status);
      setLeads((all) => all!.map((l) => (l.id === saved.id ? saved : l)));
    } catch (e) { setFailed(message(e)); }
    setBusy('');
  }

  return (
    <Page>
      <PageHeader title="Orders" sub="The customer confirms the order with the bot, and it appears here.">
        {canManage && <button className="btn" onClick={() => setSettings(true)}><Settings size={15} />Order settings</button>}
      </PageHeader>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Confirmed" value={leads ? count('Confirmed') : '–'} note="by the customer, in the chat" icon={CircleCheck} />
        <Stat label="Number shared" value={leads ? count('Number shared') : '–'} note="no order yet" icon={Phone} />
        <Stat label="Cancelled" value={leads ? count('Cancelled') : '–'} icon={XCircle} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs tabs={[...STATES.map((s) => ({ label: s, count: leads ? count(s) : undefined })), { label: 'All' }]} value={tab} onChange={setTab} />
        <div className="w-full sm:w-80"><SearchInput placeholder="Customer, number, item..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      {failed && <Problem text={failed} />}
      {error ? <Problem text={error} onRetry={load} /> : !leads ? <Rows /> : (
        <ul className="card divide-y">
          {shown.map((l) => {
            const name = l.order?.name ?? l.customer_name ?? 'Customer';
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4 text-sm lg:px-5">
                <div className="flex w-full min-w-0 items-center gap-3 sm:w-60">
                  <span className="relative"><Avatar name={name} className="size-10 text-xs" /><ChannelLogo channel={l.channel} className="absolute -bottom-1 -right-1 size-5 rounded-full ring-2 ring-surface" /></span>
                  <div className="min-w-0">
                    <b className="block truncate" title={l.customer_name ?? undefined}>{name}<span className="sr-only"> on {CHANNEL[l.channel]}</span></b>
                    <a href={`tel:${l.phone}`} className="flex items-center gap-1 whitespace-nowrap text-xs text-muted hover:text-ink hover:underline"><Phone size={12} />{l.phone}</a>
                  </div>
                </div>
                <div className="w-full min-w-0 space-y-0.5 sm:w-auto sm:flex-1">
                  <p className={l.order ? 'whitespace-pre-line break-words font-medium' : 'text-muted'}>{l.order?.items ?? 'Shared a number, no order details yet.'}</p>
                  <p className="flex items-center gap-1 text-xs text-muted">{l.order && <><MapPin size={12} className="shrink-0" />{l.order.address} · </>}{listLabel(Date.parse(l.updated_at))}</p>
                  {l.kitchen && <div className="kitchen"><SentBadge sent={l.kitchen} /></div>}
                  {!l.kitchen && l.kitchen_error && <p className="text-xs text-bad">Did not reach the kitchen: {l.kitchen_error}</p>}
                </div>
                {tab === 'All' && <Pill tone={TONE[stateOf(l)]}>{stateOf(l)}</Pill>}
                <div className="flex flex-wrap gap-2">
                  {stateOf(l) === 'Confirmed' && <button className="btn disabled:opacity-50" disabled={busy === l.id} onClick={() => mark(l, 'cancelled')}>Cancel order</button>}
                  {l.status === 'cancelled' && <button className="btn disabled:opacity-50" disabled={busy === l.id} onClick={() => mark(l, l.order ? 'confirmed' : 'new')}>Restore</button>}
                  {l.order && l.status !== 'cancelled' && !l.kitchen && catalog && <button className="btn" onClick={() => setSending(l)}>Kitchen</button>}
                  {l.conversation_id && <Link href={`/conversations?id=${l.conversation_id}`} title="Open the conversation" aria-label={`Open the conversation with ${name}`} className="icon-btn"><MessageSquare size={17} /></Link>}
                </div>
              </li>
            );
          })}
          {!shown.length && <li><Empty icon={Inbox} title="Nothing here">{q ? 'Try another search.' : 'Orders appear here once a customer confirms with the bot.'}</Empty></li>}
        </ul>
      )}

      {settings && (
        <Dialog wide title="Order settings" onClose={() => setSettings(false)}>
          <div className="kitchen space-y-4">
            {kitchen ? <KitchenSettingsBar canManage settings={kitchen} onChange={setKitchen} /> : <p className="text-muted">Your order system could not be loaded.</p>}
            <JsonPostBar />
          </div>
        </Dialog>
      )}
      {sending && catalog && (
        <Dialog wide title="Send to the kitchen" onClose={() => setSending(null)}>
          <div className="kitchen"><KitchenOrder leadId={sending.id} catalog={catalog} onSent={(sent) => { setLeads((all) => all!.map((l) => (l.id === sending.id ? { ...l, kitchen: sent, kitchen_error: null } : l))); setSending(null); }} /></div>
        </Dialog>
      )}
    </Page>
  );
}
