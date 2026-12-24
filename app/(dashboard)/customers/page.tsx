'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Download, MessageSquare, Phone, Users } from 'lucide-react';
import { listConversations } from '@/src/api';
import { ChannelLogo } from '@/src/dashboard/ChannelLogo';
import { listLabel, NEPAL } from '@/src/dashboard/dates';
import { CHANNEL, handleOf, orderState, useLoad } from '@/src/dashboard/lib';
import { useSession } from '@/src/dashboard/Shell';
import { Rows } from '@/src/dashboard/Skeletons';
import { Avatar, Empty, Page, PageHeader, Pill, Problem, SearchInput } from '@/src/dashboard/ui';
import type { ConversationThread } from '@/src/types';

const TONE = { Confirmed: 'good', 'Number shared': 'warn', Cancelled: 'bad' } as const;
const stateOf = (c: ConversationThread) => (c.leadPhone ? orderState(c.leadOrder, c.leadStatus) : null);
const flat = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');

// Quote every cell, and put ' before anything a spreadsheet would run as a formula. A plain +977… number is safe.
const cell = (v = '') => `"${v.replace(/^(?=[=\-@\t\r]|\+(?!\d+$))/, "'").replace(/"/g, '""')}"`;

function exportCsv(list: ConversationThread[]) {
  const rows = [['Name', 'Channel', 'Number / ID', 'Phone', 'Latest order', 'Address', 'Status', 'Last activity'], ...list.map((c) => [
    c.customerName, CHANNEL[c.channel], handleOf(c).replace(/^@/, ''), c.leadPhone, c.leadOrder?.items, c.leadOrder?.address, stateOf(c) ?? '', c.lastMessageAt && new Date(Date.parse(c.lastMessageAt) + NEPAL).toISOString().slice(0, 10)])];
  // The first character tells Excel the file is UTF-8, so Nepali names stay readable.
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: 'customers.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Everyone who has a conversation with the shop, newest first. The backend keeps one order per customer: the latest. */
export default function Customers() {
  const { canManage } = useSession();
  const { data: customers, error, load } = useLoad(listConversations);
  const [q, setQ] = useState('');
  const shown = (customers ?? []).filter((c) => flat([c.customerName, handleOf(c), c.leadPhone, c.leadOrder?.name, c.leadOrder?.phone].join(' ')).includes(flat(q)));

  return (
    <Page>
      <PageHeader title="Customers" sub={customers ? `${customers.length} ${customers.length === 1 ? 'person has' : 'people have'} written to your shop.` : 'Everyone who has written to your shop.'}>
        <div className="w-full sm:w-80"><SearchInput placeholder="Search name, number or ID..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {canManage && <button className="btn disabled:opacity-50" disabled={!shown.length} onClick={() => exportCsv(shown)}><Download size={15} />Export CSV</button>}
      </PageHeader>
      {error ? <Problem text={error} onRetry={load} /> : !customers ? <Rows /> : !shown.length ? (
        <div className="card"><Empty icon={Users} title="No customers found">{q ? 'Try another search.' : 'They appear as people write to your connected channels.'}</Empty></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-wash text-muted"><tr>{['Name', 'Number / ID', 'Latest order', 'Last activity'].map((h) => <th key={h} className="px-5 py-4 font-medium">{h}</th>)}<th><span className="sr-only">Conversation</span></th></tr></thead>
            <tbody>
              {shown.map((c) => {
                const state = stateOf(c);
                const at = Date.parse(c.lastMessageAt!);
                return (
                  <tr key={c.id} className="border-t transition-colors duration-300 hover:bg-wash">
                    <td className="px-5 py-3 font-semibold"><span className="flex items-center gap-3"><Avatar name={c.customerName!} className="size-9 text-xs" /><span className="max-w-52 truncate" title={c.customerName}>{c.customerName}</span></span></td>
                    <td className="space-y-1.5 px-5 py-3">
                      <span className="flex items-center gap-2" title={CHANNEL[c.channel]}><ChannelLogo channel={c.channel} className="size-5 shrink-0 rounded-full" /><span className="sr-only">{CHANNEL[c.channel]}</span><span className="max-w-52 truncate" title={handleOf(c)}>{handleOf(c)}</span></span>
                      {c.leadPhone && c.leadPhone !== c.customerHandle && <a href={`tel:${c.leadPhone}`} className="flex items-center gap-2 whitespace-nowrap hover:underline"><Phone size={14} className="mx-[3px] text-muted" />{c.leadPhone}</a>}
                    </td>
                    <td className="space-y-1.5 px-5 py-3">
                      {c.leadOrder && <p className="line-clamp-2 max-w-72 whitespace-pre-line break-words" title={c.leadOrder.items}>{c.leadOrder.items}</p>}
                      {state ? <Pill tone={TONE[state]}>{state}</Pill> : <span className="text-muted">–</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-muted">{at > 0 ? <time dateTime={c.lastMessageAt}>{listLabel(at)}</time> : '–'}</td>
                    <td className="px-5 py-3"><Link href={`/conversations?id=${c.id}`} title="Open the conversation" aria-label={`Open the conversation with ${c.customerName}`} className="icon-btn ml-auto"><MessageSquare size={17} /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
