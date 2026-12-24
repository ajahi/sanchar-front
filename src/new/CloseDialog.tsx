'use client';

import { useState } from 'react';
import { closeShop, reopenShop, type CloseConditions } from '../api';
import { Dialog } from './Dialog';
import { message as reason } from './lib';
import { Field } from './ui';

export const untilText = (s: CloseConditions) => (!s.until ? 'until you reopen'
  : `until ${new Date(s.until).toLocaleString('en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`);

export function CloseDialog({ status, onChange, onClose }: { status: CloseConditions; onChange: (s: CloseConditions) => void; onClose: () => void }) {
  const [message, setMessage] = useState(status.custom_message ?? '');
  const [today, setToday] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const text = message.trim() || null; // null: the server's own wording
  async function run(job: () => Promise<CloseConditions>) {
    setBusy(true);
    setError('');
    try { onChange(await job()); onClose(); } catch (e) { setError(reason(e)); setBusy(false); }
  }

  return (
    <Dialog title={status.closed ? 'Shop is closed' : 'Close the shop'} onClose={onClose}>
      <div className="space-y-4">
        {status.closed && <p className="font-semibold text-bad">Closed {untilText(status)}.</p>}
        <p className="text-muted">While closed, the bot still answers questions but takes no orders. Anyone who wants to order gets this message, so say why you are closed and when you are back.</p>
        <Field label="Reply to customers while closed"><textarea className="input" rows={3} maxLength={500} placeholder="Hami aaja banda chau. Asuvidha ko lagi maaf garnus." value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        {status.closed ? (
          <div className="flex flex-wrap justify-end gap-2">
            <button className="btn disabled:opacity-40" disabled={busy || text === status.custom_message} onClick={() => run(() => closeShop({ message: text, until: status.until }))}>Update message</button>
            <button className="btn btn-primary disabled:opacity-40" disabled={busy} onClick={() => run(reopenShop)}>Reopen now</button>
          </div>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-2 font-medium text-muted">How long?</legend>
              <label className="flex items-center gap-2"><input type="radio" name="how-long" className="accent-accent" checked={today} onChange={() => setToday(true)} />Today only (reopens at midnight)</label>
              <label className="flex items-center gap-2"><input type="radio" name="how-long" className="accent-accent" checked={!today} onChange={() => setToday(false)} />Until I reopen</label>
            </fieldset>
            <div className="flex justify-end"><button className="btn btn-primary disabled:opacity-40" disabled={busy} onClick={() => run(() => closeShop({ message: text, for_today: today }))}>Close shop</button></div>
          </>
        )}
      </div>
    </Dialog>
  );
}
