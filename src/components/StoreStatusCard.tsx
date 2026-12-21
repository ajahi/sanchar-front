'use client';

import { useEffect, useState } from 'react';
import { DoorClosed, DoorOpen } from 'lucide-react';
import { closeShop, getCloseConditions, reopenShop, type CloseConditions } from '../api';
import { Modal } from './Modal';
import { Skeleton } from './Skeleton';

const field = 'w-full rounded-lg border border-[#E6D9BF] bg-white px-3 py-2 text-sm focus:border-[#CC3316] focus:outline-none';
const DEFAULT_MESSAGE = 'Hami aaja banda chau. Asuvidha ko lagi maaf garnus.'; // the server's default (hours.DEFAULT_CLOSED_MESSAGE)

const untilText = (c: CloseConditions) =>
  c.until
    ? `until ${new Date(c.until).toLocaleString('en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
    : 'until you reopen';

// The owner's "we are closed" switch. While closed the bot still answers questions, but takes no orders: anyone who
// wants to order gets the message written here (writing "closed today" in a topic is not enough, the bot may not see it).
export function StoreStatusCard() {
  const [status, setStatus] = useState<CloseConditions | null>(null);
  const [message, setMessage] = useState('');
  const [forToday, setForToday] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    getCloseConditions()
      .then((c) => {
        setStatus(c);
        setMessage(c.custom_message ?? '');
      })
      .catch((e) => setError(e.message));
  }, []);

  // true when it worked, so the window can close itself
  const run = async (fn: () => Promise<CloseConditions>) => {
    setError(null);
    setBusy(true);
    try {
      const c = await fn();
      setStatus(c);
      setMessage(c.custom_message ?? '');
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const done = async (fn: () => Promise<CloseConditions>) => (await run(fn)) && setShow(false);

  if (!status) {
    return error ? (
      <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-2 text-xs text-red-900">{error}</p>
    ) : (
      <Skeleton className="h-28 w-full" />
    );
  }

  const text = message.trim() || null;
  const closed = status.closed;
  return (
    <div className="h-28">
      <button
        aria-label="Shop open or closed"
        onClick={() => {
          setError(null);
          setShow(true);
        }}
        className={`flex h-full w-full cursor-pointer flex-col justify-between rounded-xl border-2 p-3 text-left shadow-[3px_3px_0px_#1A1A1A] transition active:translate-x-px active:translate-y-px active:shadow-none ${
          closed ? 'border-[#CC3316] bg-[#FDECE8] hover:bg-[#FBDDD6]' : 'border-[#11643D] bg-[#DDF5E8] hover:bg-[#CBEFDB]'
        }`}
      >
        <span className="block">
          <span className={`flex items-center gap-1.5 text-sm font-bold ${closed ? 'text-[#B8251B]' : 'text-[#11643D]'}`}>
            {closed ? <DoorClosed className="h-5 w-5 shrink-0" /> : <DoorOpen className="h-5 w-5 shrink-0" />}
            {closed ? 'SHOP CLOSED' : 'SHOP OPEN'}
          </span>
          <span className="mt-0.5 line-clamp-2 block text-xs text-[#4A3F33]">
            {closed ? `Closed ${untilText(status)}. No orders taken.` : 'Closing for today or a holiday?'}
          </span>
        </span>
        <span className={`self-start rounded-md px-3 py-1 text-xs font-bold text-white ${closed ? 'bg-[#11643D]' : 'bg-[#CC3316]'}`}>
          {closed ? 'Reopen / edit message' : 'Close shop…'}
        </span>
      </button>

      <Modal open={show} onClose={() => setShow(false)} title={closed ? 'Shop is closed' : 'Close the shop'} icon={closed ? DoorClosed : DoorOpen} size="sm">
        <div className="space-y-3 overflow-y-auto p-4 text-sm">
          <p className="text-xs text-[#6B5D4F]">
            While closed the bot still answers questions but takes no orders. Anyone who wants to order gets the message below, so say
            why you are closed and when you are back.
          </p>
          {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-900">{error}</p>}
          <label className="block text-xs font-semibold">
            Reply to customers while closed
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={DEFAULT_MESSAGE}
              maxLength={500}
              rows={4}
              className={`${field} mt-1 font-normal`}
            />
          </label>
          {closed ? (
            <div className="flex flex-wrap justify-end gap-2">
              <button
                className="matchbox-button-secondary cursor-pointer px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                disabled={busy || text === status.custom_message}
                onClick={() => done(() => closeShop({ message: text, until: status.until }))}
              >
                Update message
              </button>
              <button className="matchbox-button-primary cursor-pointer px-3 py-1.5 text-xs font-semibold disabled:opacity-40" disabled={busy} onClick={() => done(reopenShop)}>
                {busy ? 'Saving…' : 'Reopen now'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-1 text-xs" role="radiogroup" aria-label="How long">
                <label className="flex cursor-pointer items-center gap-1">
                  <input type="radio" checked={forToday} onChange={() => setForToday(true)} /> Today only (reopens at midnight)
                </label>
                <label className="flex cursor-pointer items-center gap-1">
                  <input type="radio" checked={!forToday} onChange={() => setForToday(false)} /> Until I reopen
                </label>
              </div>
              <button
                className="matchbox-button-primary cursor-pointer px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                disabled={busy}
                onClick={() => done(() => closeShop({ message: text, for_today: forToday }))}
              >
                {busy ? 'Saving…' : 'Close shop'}
              </button>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
