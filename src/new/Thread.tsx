'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot, Clock, FileDown, ImagePlus, Megaphone, Paperclip, Send, ShoppingCart, UserCheck } from 'lucide-react';
import { customerMessageAgeMs, listShopMedia, REPLY_WINDOW_MS, type LeadStatus } from '../api';
import type { ChatMessage, ConversationThread } from '../types';
import { ChannelLogo } from './ChannelLogo';
import { Dialog } from './Dialog';
import { dayLabel, timeLabel } from './dates';
import { CHANNEL, handleOf, message, useLoad } from './lib';
import { MessagesLoading } from './Skeletons';
import { Avatar, Problem } from './ui';

const HOUR = 3_600_000;
export const STATUS: Record<LeadStatus, string> = { new: 'To confirm', confirmed: 'Confirmed', cancelled: 'Cancelled' };

/** The browser's print dialog, then "Save as PDF": the whole conversation as one file (print styles in globals.css). */
function savePdf(name: string) {
  const { title, documentElement: { dataset } } = document;
  const { theme } = dataset;
  document.title = `Sanchar - ${name} - ${new Date().toISOString().slice(0, 10)}`; // the suggested file name
  dataset.theme = 'light';
  window.addEventListener('afterprint', () => { document.title = title; dataset.theme = theme; }, { once: true });
  window.print();
}

/** Photos, videos and voice notes. Meta's links expire; a dead photo falls back to its alt text. */
function Attachment({ m }: { m: ChatMessage }) {
  if (!m.mediaUrl) return m.text ? null : <i className="opacity-70">Open the channel's app to see this message.</i>;
  const box = 'mt-1 max-h-64 max-w-full rounded-2xl';
  if (m.mediaType === 'image') return <a href={m.mediaUrl} target="_blank" rel="noreferrer" title="Open full size"><img src={m.mediaUrl} alt="Photo (may have expired)" referrerPolicy="no-referrer" className={box} /></a>;
  if (m.mediaType === 'video') return <video src={m.mediaUrl} controls className={box} />;
  if (m.mediaType === 'audio') return <audio src={m.mediaUrl} controls className="mt-1 max-w-full" />;
  return <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1.5 font-semibold underline"><Paperclip size={14} />View {m.mediaType?.replace('_', ' ') ?? 'attachment'}</a>;
}

/** The shop's images: pick some, send them to this customer. */
function ImagePicker({ onSend, onClose }: { onSend: (mediaId: string) => Promise<void>; onClose: () => void }) {
  const { data, error, load } = useLoad(listShopMedia);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  async function send() {
    setBusy(true);
    setFailed('');
    try {
      for (const id of picked) {
        await onSend(id);
        setPicked((p) => p.filter((x) => x !== id)); // if a later one fails, only the unsent stay picked
      }
      onClose();
    } catch (e) { setFailed(message(e)); setBusy(false); }
  }
  return (
    <Dialog wide title="Send shop images" onClose={onClose}>
      {error && <Problem text={error} onRetry={load} />}
      {!data && !error && <MessagesLoading />}
      {data?.length === 0 && <p className="py-6 text-center text-muted">No images yet. Add them under Shop Info.</p>}
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {data?.map((p) => {
          const on = picked.includes(p.id);
          return (
            <li key={p.id}>
              <button aria-pressed={on} disabled={busy} onClick={() => setPicked((all) => (on ? all.filter((x) => x !== p.id) : [...all, p.id]))} className={`relative block w-full overflow-hidden rounded-xl border text-left transition ${on ? 'border-accent ring-2 ring-accent' : 'hover:border-accent/50'}`}>
                <img src={p.url} alt="" referrerPolicy="no-referrer" className={`aspect-square w-full object-cover ${p.in_stock ? '' : 'opacity-50 grayscale'}`} />
                {!p.in_stock && <span className="absolute inset-x-0 top-1/3 bg-[#b8251b] py-0.5 text-center text-xs font-bold text-white">SOLD OUT</span>}
                <span className="block truncate px-2 py-1 text-xs font-medium">{p.title || 'No name'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {failed && <p role="alert" className="mt-4 font-semibold text-bad">Not sent: {failed}</p>}
      <div className="sticky -bottom-6 -mx-6 -mb-6 mt-4 flex justify-end border-t bg-surface px-6 py-3"><button className="btn btn-primary disabled:opacity-40" disabled={!picked.length || busy} onClick={send}><Send size={15} />{busy ? 'Sending…' : `Send ${picked.length || ''}`}</button></div>
    </Dialog>
  );
}

export function Thread({ chat, messages, error, now, open, onBack, onRetry, onSend, onSendImage }: {
  chat: ConversationThread; messages?: ChatMessage[]; error: string; now: number; open: boolean;
  onBack: () => void; onRetry: () => void; onSend: (text: string) => Promise<void>; onSendImage: (mediaId: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const [picking, setPicking] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const pinned = useRef(true); // reading older messages: new ones must not pull the reader down
  const age = messages ? customerMessageAgeMs(messages, now) : null; // null: the customer never wrote
  const left = age === null ? null : REPLY_WINDOW_MS - age;
  const closed = left !== null && left <= 0;

  const toEnd = () => { if (pinned.current) scroll.current!.scrollTop = scroll.current!.scrollHeight; };
  useEffect(toEnd, [open, messages?.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || closed || busy) return;
    setBusy(true);
    setFailed('');
    pinned.current = true;
    try { await onSend(text); setDraft(''); } catch (err) { setFailed(message(err)); } // the text stays, to try again
    setBusy(false);
  }

  return (
    <section data-print-chat className={`min-w-0 flex-1 flex-col md:flex ${open ? 'flex' : 'hidden'}`}>
      <div className="flex items-center gap-3 border-b bg-surface px-5 py-2.5">
        <button data-print-hide aria-label="Back to conversations" className="md:hidden" onClick={onBack}><ArrowLeft size={18} /></button>
        <Avatar name={chat.customerName!} className="size-9 text-xs" />
        {/* Name · channel symbol · number or handle. Only the name is loud. */}
        <div className="flex min-w-0 flex-1 items-center gap-x-2 text-xs text-muted max-sm:flex-wrap">
          <h2 className="truncate text-base font-bold text-ink max-sm:w-full">{chat.customerName}</h2>
          <span aria-hidden className="max-sm:hidden">·</span>
          <span title={CHANNEL[chat.channel]} className="shrink-0"><ChannelLogo channel={chat.channel} className="size-4 rounded-full opacity-80" /><span className="sr-only">{CHANNEL[chat.channel]}</span></span>
          <span aria-hidden className="max-sm:hidden">·</span>
          {chat.leadPhone ? <a href={`tel:${chat.leadPhone}`} title="Call" className="truncate hover:text-ink hover:underline max-sm:flex-1">{chat.leadPhone}</a> : <span className="truncate max-sm:flex-1">{handleOf(chat)}</span>}
        </div>
        {left !== null && (
          <span data-print-hide title="Meta allows replies for 24 hours after the customer's last message" className={`flex shrink-0 items-center gap-1 text-xs ${closed ? 'text-bad' : 'text-muted'}`}>
            <Clock size={12} />{closed ? 'Closed' : left < HOUR ? 'Under 1h left' : `${Math.floor(left / HOUR)}h left`}
          </span>
        )}
        <button data-print-hide onClick={() => savePdf(chat.customerName!)} disabled={!messages} title="Save the whole conversation as a PDF" aria-label="Save chat as PDF" className="flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-medium text-muted transition duration-300 hover:bg-inset hover:text-ink disabled:opacity-40"><FileDown size={13} /><span className="max-sm:hidden">PDF</span></button>
      </div>

      {(chat.leadOrder || chat.adTitle) && (
        <div data-print-hide className="flex flex-wrap gap-x-6 gap-y-1 border-b bg-inset px-5 py-2 text-xs text-muted">
          {chat.leadOrder && <Link href="/new/orders" title="Open orders" className="flex min-w-0 items-center gap-1.5 hover:text-ink"><ShoppingCart size={13} className="shrink-0 text-accent" /><span className="line-clamp-2"><b className="text-ink">{chat.leadOrder.items}</b> · {chat.leadOrder.address} · {STATUS[chat.leadStatus ?? 'new']}</span></Link>}
          {chat.adTitle && <span title={chat.adCode && `Reference code: ${chat.adCode}`} className="flex min-w-0 items-center gap-1.5"><Megaphone size={13} className="shrink-0 text-accent" /><span className="truncate">From {chat.adKind === 'ref' ? 'link' : 'ad'}: {chat.adTitle}{chat.campaignName && ` · ${chat.campaignName}`}</span></span>}
        </div>
      )}

      <div ref={scroll} data-print-scroll tabIndex={0} role="log" aria-label="Messages" onLoadCapture={toEnd}
        onScroll={(e) => { const el = e.currentTarget; pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
        className="flex-1 space-y-4 overflow-y-auto p-5 focus-visible:outline-none">
        {error && <Problem text={error} onRetry={onRetry} />}
        {!messages && !error && <MessagesLoading />}
        {messages?.length === 0 && <p className="py-10 text-center text-sm text-muted">No messages in this conversation yet.</p>}
        {messages?.map((m, i) => {
          const at = Date.parse(m.createdAt!);
          const day = dayLabel(at, now);
          const mine = m.sender !== 'customer';
          return (
            <Fragment key={m.id}>
              {(!i || day !== dayLabel(Date.parse(messages[i - 1].createdAt!), now)) && (
                <p className="flex items-center gap-3 text-xs font-medium text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{day}</p>
              )}
              <div className={`flex max-w-[85%] animate-pop flex-col gap-1 ${mine ? 'ml-auto items-end' : 'items-start'}`}>
                <p className="flex items-center gap-1.5 px-1 text-xs text-muted">
                  <b className={`flex items-center gap-1 font-semibold ${m.sender === 'ai' ? 'text-accent' : 'text-ink'}`}>
                    {m.sender === 'ai' ? <><Bot size={13} />Sanchar AI</> : mine ? <><UserCheck size={13} />{m.senderName ?? 'Your team'}</> : 'Customer'}
                  </b>
                  <time dateTime={m.createdAt}>{timeLabel(at)}</time>
                </p>
                <div className={`w-fit max-w-full whitespace-pre-line break-words rounded-3xl px-4 py-2.5 text-sm ${m.sender === 'customer' ? 'rounded-tl-md border bg-surface shadow-soft' : m.sender === 'ai' ? 'rounded-tr-md bg-tint' : 'grad rounded-tr-md'}`}>{m.text}<Attachment m={m} /></div>
              </div>
            </Fragment>
          );
        })}
      </div>

      <form data-print-hide onSubmit={send} className="border-t bg-surface p-4">
        {closed && <p className="mb-2 flex items-center gap-2 text-xs text-muted"><Clock size={14} className="shrink-0 text-bad" />The last customer message is over 24 hours old. You can reply again once they message you.</p>}
        {failed && <p role="alert" className="mb-2 break-words text-xs font-semibold text-bad">Not sent: {failed}</p>}
        <div className="flex gap-2">
          <button type="button" aria-label="Send shop images" title="Send shop images" disabled={closed || !messages} onClick={() => setPicking(true)} className="icon-btn disabled:opacity-40"><ImagePlus size={18} /></button>
          <input aria-label="Reply" maxLength={1000} className="input disabled:opacity-50" disabled={closed} placeholder={closed ? 'Waiting for the customer' : 'Write a reply...'} value={draft} onChange={(e) => { setDraft(e.target.value); setFailed(''); }} />
          <button aria-label="Send" disabled={closed || busy || !draft.trim()} className="btn btn-primary px-3.5 disabled:opacity-40"><Send size={16} /></button>
        </div>
      </form>
      {picking && <ImagePicker onSend={onSendImage} onClose={() => setPicking(false)} />}
    </section>
  );
}
