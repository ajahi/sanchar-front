'use client';

import { useEffect, useState } from 'react';
import { Check, ChevronDown, History, Inbox, Phone } from 'lucide-react';
import { listConversations, listMessages, sendReply, sendShopMedia, syncHistory } from '@/src/api';
import { ChannelLogo } from '@/src/dashboard/ChannelLogo';
import { listLabel } from '@/src/dashboard/dates';
import { CHANNEL, CHANNELS, handleOf, message } from '@/src/dashboard/lib';
import { useSession } from '@/src/dashboard/Shell';
import { ListLoading, MessagesLoading } from '@/src/dashboard/Skeletons';
import { Thread } from '@/src/dashboard/Thread';
import { Avatar, Empty, Pill, SearchInput } from '@/src/dashboard/ui';
import type { ChannelType, ChatMessage, ConversationThread } from '@/src/types';

const FILTERS = ['All', 'Handover', 'Bot'] as const;
/** Handover: waiting for a person. Bot: the bot wrote in it. A conversation can be both, or neither. */
const isIn = (c: ConversationThread, f: (typeof FILTERS)[number]) => (f === 'All' || (f === 'Bot' ? !!c.botReplied : c.status === 'NEEDS_HUMAN'));

export default function Conversations() {
  const { canManage } = useSession();
  const [chats, setChats] = useState<ConversationThread[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({}); // per opened conversation
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [channel, setChannel] = useState<ChannelType | null>(null); // null = all
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState(''); // phones show the list until a chat is tapped
  const [fallback, setFallback] = useState(''); // wide screens open on the newest chat, and stay on it
  const [now, setNow] = useState(() => Date.now()); // ticks, so times and the reply window stay right
  const [older, setOlder] = useState('');

  // "Open chat" on an order. Read here: the page is prerendered, so its searchParams are always empty.
  useEffect(() => { setPicked(new URLSearchParams(window.location.search).get('id') ?? ''); }, []);

  // ponytail: polls every 5s; server push when that gets heavy.
  useEffect(() => {
    let alive = true;
    const load = () => listConversations()
      .then((all) => { if (alive) { setChats(all); setFallback((f) => f || all[0]?.id || ''); setOffline(false); setNow(Date.now()); } })
      .catch(() => alive && setOffline(true));
    load();
    const t = setInterval(load, 5000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const id = picked || fallback;
  const chat = chats?.find((c) => c.id === id);
  const loadMessages = (of: string) => {
    setError('');
    return listMessages(of).then((all) => setMessages((m) => ({ ...m, [of]: all }))).catch((e) => setError(message(e)));
  };
  // Opening a conversation, or something new in it (the poll moves lastMessageAt).
  useEffect(() => { if (chat) loadMessages(chat.id); }, [chat?.id, chat?.lastMessageAt]);

  // The refetch may already have brought the message we just sent.
  const add = (to: string, sent: ChatMessage) => setMessages((m) => ({ ...m, [to]: [...(m[to] ?? []).filter((x) => x.id !== sent.id), sent] }));

  const inChannel = (chats ?? []).filter((c) => !channel || c.channel === channel);
  const shown = inChannel.filter((c) => isIn(c, filter)
    && [c.customerName, c.customerHandle, c.leadPhone, c.leadOrder?.items, ...(messages[c.id] ?? []).map((m) => m.text)].join(' ').toLowerCase().includes(q.trim().toLowerCase()));

  function loadOlder() {
    setOlder('Asking Meta…');
    syncHistory()
      .then((r) => (r.started ? 'Older conversations will appear here as they arrive.' : r.already_running ? 'Already fetching older conversations.' : 'Connect Instagram or Messenger first.'), message)
      .then(setOlder);
  }

  return (
    <div className="flex h-full animate-rise">
      <section className={`w-full shrink-0 flex-col border-r bg-surface md:flex md:w-[360px] lg:w-[400px] ${picked ? 'hidden' : 'flex'}`}>
        <h1 className="sr-only">Conversations</h1>
        <div className="flex gap-2 px-5 pt-4">
          <SearchInput placeholder="Name, number, order..." aria-label="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
          <button
            popoverTarget="channel-menu" title="Choose a channel" aria-label={`Channel: ${channel ? CHANNEL[channel] : 'All channels'}`}
            className="input flex !w-auto shrink-0 items-center gap-2 !px-3"
            onClick={(e) => {
              const { right, bottom } = e.currentTarget.getBoundingClientRect();
              const menu = document.getElementById('channel-menu')!;
              menu.style.top = `${bottom + 6}px`;
              menu.style.right = `${window.innerWidth - right}px`;
            }}
          >
            <span className="flex -space-x-1.5">{(channel ? [channel] : CHANNELS).map((c) => <ChannelLogo key={c} channel={c} className="size-6 rounded-full ring-2 ring-surface" />)}</span>
            <ChevronDown size={14} className="text-muted" />
          </button>
          <div popover="auto" id="channel-menu" className="pop !w-56">
            {[null, ...CHANNELS].map((c) => (
              <button key={c ?? 'all'} popoverTarget="channel-menu" popoverTargetAction="hide" aria-pressed={channel === c} onClick={() => setChannel(c)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left font-medium hover:bg-wash">
                {c ? <ChannelLogo channel={c} /> : <Inbox size={18} className="mx-[3px] text-muted" />}
                {c ? CHANNEL[c] : 'All channels'}
                {channel === c && <Check size={16} className="ml-auto text-accent" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-4 border-b px-5 pt-3 text-sm font-medium">
          {FILTERS.map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`-mb-px border-b-2 pb-2 ${filter === f ? 'border-accent' : 'border-transparent text-muted'}`}>
              {f} <span className="text-muted">{inChannel.filter((c) => isIn(c, f)).length}</span>
            </button>
          ))}
        </div>
        {offline && <p role="alert" className="border-b bg-bad/10 px-5 py-2 text-xs font-semibold text-bad">Can't reach Sanchar. Trying again…</p>}
        <div className="flex-1 overflow-y-auto">
          {!chats && !offline && <ListLoading />}
          {shown.map((c) => {
            const waiting = isIn(c, 'Handover');
            const at = Date.parse(c.lastMessageAt!);
            return (
              <button key={c.id} aria-current={c.id === id ? 'true' : undefined} onClick={() => setPicked(c.id)}
                className={`flex w-full gap-3 border-b border-l-4 px-4 py-3 text-left text-sm transition duration-300 hover:bg-wash ${waiting ? 'border-l-bad' : c.leadPhone ? 'border-l-good' : 'border-l-transparent'} ${c.id === id ? 'bg-tint' : c.leadPhone ? 'bg-good/5' : ''}`}>
                <span className="relative h-fit"><Avatar name={c.customerName!} /><ChannelLogo channel={c.channel} className="absolute -bottom-1 -right-1 size-5 rounded-full ring-2 ring-surface" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2"><b className="truncate">{c.customerName}<span className="sr-only"> on {CHANNEL[c.channel]}</span></b>
                    {c.leadPhone && <span title="Shared a phone number" className="flex shrink-0 items-center gap-1 rounded-md bg-[#11643d] px-1.5 text-xs font-bold text-white"><Phone size={10} />LEAD</span>}
                    {at > 0 && <time dateTime={c.lastMessageAt} className="ml-auto shrink-0 text-xs text-muted">{listLabel(at, now)}</time>}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-muted">
                    <span className="min-w-0 flex-1 truncate">{c.leadOrder?.items ?? c.leadPhone ?? handleOf(c)}</span>{isIn(c, 'Bot') && <Pill tone="good">Bot</Pill>}{waiting && <Pill tone="bad">Handover</Pill>}</span>
                </span>
              </button>
            );
          })}
          {chats && !shown.length && <Empty icon={Inbox} title="No conversations here">{chats.length ? 'Try another filter or search.' : 'They appear as customers write to your connected channels.'}</Empty>}
          {canManage && chats && (
            <div className="p-4 text-center text-xs text-muted">
              <button onClick={loadOlder} title="Instagram and Messenger, 50 at a time" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-semibold transition hover:bg-wash hover:text-ink"><History size={14} />Load older conversations</button>
              <p role="status">{older}</p>
            </div>
          )}
        </div>
      </section>

      {chat ? (
        <Thread key={chat.id} chat={chat} messages={messages[chat.id]} error={error} now={now} open={!!picked} onBack={() => setPicked('')} onRetry={() => loadMessages(chat.id)}
          onSend={async (text) => add(chat.id, await sendReply(chat.id, text))} onSendImage={async (media) => add(chat.id, await sendShopMedia(chat.id, media))} />
      ) : (
        <div className={`flex-1 p-8 md:block ${picked ? '' : 'hidden'}`}>
          {!chats ? <MessagesLoading /> : <Empty icon={Inbox} title={picked ? 'This conversation is not in your inbox' : 'No conversation open'}>{picked && <button className="font-semibold text-accent" onClick={() => setPicked('')}>Back to the list</button>}</Empty>}
        </div>
      )}
    </div>
  );
}
