'use client';

import { useEffect, useState } from 'react';
import { Check, Globe, Mail, RefreshCw, TriangleAlert, X } from 'lucide-react';
import {
  connectWhatsApp, FACEBOOK_LOGIN_URL, getFacebookPages, getInstagramProfiles, getWhatsAppAccounts, INSTAGRAM_LOGIN_URL,
  linkWhatsApp, loadWhatsAppSignup, unlinkFacebook, unlinkInstagram, unlinkWhatsApp, type WhatsAppSignup,
} from '@/src/api';
import { facebookNotice, fbChecks, META_WA_ACCOUNTS_URL, META_WA_MANAGER_NUMBERS_URL, SANCHAR_PARTNER_BUSINESS_ID, waChecks } from '@/src/dashboard/meta';
import { ChannelLogo } from '@/src/dashboard/ChannelLogo';
import { Dialog } from '@/src/dashboard/Dialog';
import { CHANNEL, message, takeQuery, useLoad } from '@/src/dashboard/lib';
import { AdminsOnly } from '@/src/dashboard/Shell';
import { Field, Page, PageHeader, Pill, Problem } from '@/src/dashboard/ui';
import type { ChannelType } from '@/src/types';

type Account = { id: string; name: string; checks: { ok: boolean; label: string; detail: string }[]; unlink: () => Promise<void> };

const instagram = () => getInstagramProfiles().then((all) => all.map((a): Account => ({
  id: a.id, name: a.username ? `@${a.username}` : 'Instagram account', unlink: () => unlinkInstagram(a.id),
  checks: [{ ok: a.live, label: 'Account and token', detail: a.live ? 'accepted by Instagram' : "Instagram didn't answer. Connect it again to refresh it." }],
})));
const facebook = () => getFacebookPages().then((all) => all.map((p): Account => ({
  id: p.page_id, name: p.name ?? 'Facebook Page', unlink: () => unlinkFacebook(p.page_id), checks: fbChecks(p),
})));
const whatsapp = () => getWhatsAppAccounts().then((all) => all.map((a): Account => ({
  id: a.phone_number_id, name: [a.display_phone_number, a.verified_name].filter(Boolean).join(' · ') || 'WhatsApp number', unlink: () => unlinkWhatsApp(a.phone_number_id), checks: waChecks(a),
})));

/** One channel: its accounts with their health, and the way to connect one. The status is asked live from Meta. */
function ChannelCard({ channel, about, fetcher, children }: { channel: ChannelType; about: string; fetcher: () => Promise<Account[]>; children: (has: boolean, reload: () => Promise<void>) => React.ReactNode }) {
  const { data, error, load } = useLoad(fetcher);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const healthy = data?.every((a) => a.checks.every((c) => c.ok));
  async function check() { setBusy(true); await load(); setBusy(false); }
  async function disconnect(a: Account) {
    if (!confirm(`Disconnect ${a.name}? Its messages stop arriving and its chats become read-only until you connect it again.`)) return;
    setBusy(true);
    setFailed('');
    try { await a.unlink(); await load(); } catch (e) { setFailed(message(e)); }
    setBusy(false);
  }
  return (
    <article className="card flex flex-col gap-3 p-5 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="grid size-12 place-items-center rounded-xl border bg-inset"><ChannelLogo channel={channel} className="size-7 rounded-lg" /></span>
        <span className="flex items-center gap-1">
          {data && <Pill tone={!data.length ? 'muted' : healthy ? 'good' : 'warn'}>{!data.length ? 'Not connected' : healthy ? 'Connected' : 'Needs a look'}</Pill>}
          <button onClick={check} disabled={busy} title="Check the connection again" aria-label={`Check ${CHANNEL[channel]} again`} className="rounded-lg p-2 text-muted transition hover:bg-tint hover:text-ink"><RefreshCw size={15} className={busy || (!data && !error) ? 'animate-spin' : ''} /></button>
        </span>
      </div>
      <div><h3 className="font-semibold">{CHANNEL[channel]}</h3><p className="text-muted">{about}</p></div>
      {(error || failed) && <p role="alert" className="font-semibold text-bad">{failed || error}</p>}
      {!data && !error && <div role="status" aria-label="Loading" className="skeleton h-14" />}
      {data?.map((a) => (
        <div key={a.id} className="space-y-1.5 rounded-xl border bg-inset p-3">
          <div className="flex items-center justify-between gap-2">
            <b className="min-w-0 break-words">{a.name}</b>
            <button disabled={busy} onClick={() => disconnect(a)} className="shrink-0 text-xs font-semibold text-bad hover:underline disabled:opacity-50">Disconnect</button>
          </div>
          <details className="text-xs text-muted" open={a.checks.some((c) => !c.ok)}>
            <summary>Details</summary>
            <ul className="mt-1.5 space-y-1">
              {a.checks.map((c) => <li key={c.label} className="flex gap-1.5">{c.ok ? <Check size={14} aria-label="OK" className="shrink-0 text-good" /> : <X size={14} aria-label="Problem" className="shrink-0 text-bad" />}<span className="min-w-0 break-words"><b>{c.label}:</b> {c.detail}</span></li>)}
              <li className="break-all">ID {a.id}</li>
            </ul>
          </details>
        </div>
      ))}
      {data && <div className="mt-auto space-y-3 pt-1">{children(!!data.length, load)}</div>}
    </article>
  );
}

/** Shown before Meta's window, every time: connecting a number that is not on the Business app can cost its chats. */
function WhatsAppWarning({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <Dialog title="Before you connect WhatsApp" onClose={onClose}>
      <div className="space-y-4">
        <p role="alert" className="flex gap-3 rounded-xl border-2 border-bad bg-bad/10 p-4 text-base font-bold text-bad">
          <TriangleAlert size={24} className="shrink-0" />
          If the WhatsApp account you are about to connect is not a WhatsApp Business account, all its chat history and chat media will be deleted.
        </p>
        <label className="flex cursor-pointer items-start gap-3 font-medium">
          <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[#cc3316]" />
          I understand, and the number I am connecting is on the WhatsApp Business app.
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40" disabled={!sure} onClick={onConfirm}>Continue</button>
        </div>
      </div>
    </Dialog>
  );
}

/** Meta's own sign-up window, or (advanced) a number that was already shared with Sanchar. */
function ConnectWhatsApp({ has, reload }: { has: boolean; reload: () => Promise<void> }) {
  const [signup, setSignup] = useState<WhatsAppSignup | null>(null); // loaded before the click: a popup opened later gets blocked
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); // the sign-up window could not be loaded
  const [failed, setFailed] = useState(''); // connecting failed
  const [warn, setWarn] = useState(false);
  useEffect(() => { loadWhatsAppSignup().then(setSignup).catch((e) => setError(message(e))); }, []);
  const run = (job: Promise<unknown>) => {
    setBusy(true);
    return job.then(reload).catch((e) => setFailed(message(e))).finally(() => setBusy(false));
  };
  function link(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(linkWhatsApp(String(f.get('phone')).trim(), String(f.get('waba')).trim()));
  }
  const out = { target: '_blank', rel: 'noopener noreferrer', className: 'font-semibold text-accent underline' };
  return <>
    <button className="btn btn-primary w-full disabled:opacity-50" disabled={!signup || busy} onClick={() => setWarn(true)}>{busy ? 'Connecting…' : has ? 'Add another number' : 'Connect WhatsApp'}</button>
    {warn && <WhatsAppWarning onClose={() => setWarn(false)} onConfirm={() => { setWarn(false); run(connectWhatsApp(signup!)); }} />}
    {failed && (
      <Dialog title="WhatsApp was not connected" onClose={() => setFailed('')}>
        <p role="alert" className="flex gap-3 font-semibold text-bad"><TriangleAlert size={20} className="shrink-0" />{failed}</p>
      </Dialog>
    )}
    {error && <p role="alert" className="text-xs font-semibold text-bad">{error}</p>}
    {!has && <p className="text-xs text-muted">Already on the WhatsApp Business app? Meta shows a QR code: scan it from the app and keep using both.</p>}
    <details className="text-xs text-muted">
      <summary>Link a number by its IDs</summary>
      <form onSubmit={link} className="mt-2 space-y-3">
        <ol className="list-decimal space-y-1 pl-4">
          <li>In <a href={META_WA_ACCOUNTS_URL} {...out}>Meta Business Settings</a>, open your account, then Partners, Add, and give business ID <code className="select-all font-semibold text-ink">{SANCHAR_PARTNER_BUSINESS_ID}</code> full control.</li>
          <li>Copy both IDs from <a href={META_WA_MANAGER_NUMBERS_URL} {...out}>WhatsApp Manager</a>.</li>
        </ol>
        <Field label="Phone number ID"><input name="phone" required inputMode="numeric" pattern="\s*\d+\s*" className="input" /></Field>
        <Field label="WhatsApp Business Account ID"><input name="waba" required inputMode="numeric" pattern="\s*\d+\s*" className="input" /></Field>
        <button className="btn w-full" disabled={busy}>Link number</button>
      </form>
    </details>
  </>;
}

const SOON = [
  { name: 'Email', about: 'Bring support email into the same inbox.', icon: Mail, color: 'bg-rose-600' },
  { name: 'Website', about: 'A chat bubble for your own site.', icon: Globe, color: 'bg-indigo-600' },
];
const IG_ERRORS: Record<string, string> = {
  access_denied: 'You cancelled the Instagram connection. Nothing was changed.',
  account_linked_to_other_tenant: 'This Instagram account is already connected to another shop on Sanchar.',
  token_exchange_failed: 'Instagram did not accept the login. It must be a Business or Creator account.',
};

function ChannelsPage() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { // back from Facebook's or Instagram's consent screen
    const q = takeQuery();
    const ig = q.get('ig_error');
    setNotice((n) => facebookNotice(q)
      ?? (q.has('ig_connected') ? { ok: true, text: 'Instagram connected. New messages will appear in Conversations.' } : null)
      ?? (ig ? { ok: false, text: IG_ERRORS[ig] ?? `Instagram connection failed (${ig}).` } : n));
  }, []);
  // The cookie tells middleware.ts that this trip started here, not at the login page.
  const leave = () => { document.cookie = 'ns_channels=1; path=/; max-age=1800; samesite=lax'; };
  const login = (channel: ChannelType, href: string) => (has: boolean) => <a href={href} onClick={leave} className={`btn w-full ${has ? '' : 'btn-primary'}`}>{has ? 'Add another' : `Connect ${CHANNEL[channel]}`}</a>;
  return (
    <Page>
      <PageHeader title="Channels" sub="Connect the channels your customers use. They all land in Conversations." />
      {notice && (notice.ok ? <p role="status" className="card p-4 text-sm font-semibold text-good">{notice.text}</p> : <Problem text={notice.text} />)}
      <section>
        <h2 className="eyebrow mb-3 !font-sans">Messaging</h2>
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <ChannelCard channel="instagram" about="Answer DMs, share images and take orders." fetcher={instagram}>{login('instagram', INSTAGRAM_LOGIN_URL)}</ChannelCard>
          <ChannelCard channel="whatsapp" about="Answer customers and take orders." fetcher={whatsapp}>{(has, reload) => <ConnectWhatsApp has={has} reload={reload} />}</ChannelCard>
          <ChannelCard channel="facebook" about="Reply to messages sent to your Facebook Page." fetcher={facebook}>{login('facebook', FACEBOOK_LOGIN_URL)}</ChannelCard>
        </div>
      </section>
      <section>
        <h2 className="eyebrow mb-3 !font-sans">Coming soon</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {SOON.map(({ name, about, icon: Icon, color }) => (
            <article key={name} className="card border-dashed bg-transparent p-5 !shadow-none">
              <div className="flex items-start justify-between"><span className="grid size-12 place-items-center rounded-xl border bg-inset"><span className={`grid size-7 place-items-center rounded-lg text-white opacity-50 grayscale ${color}`}><Icon size={16} /></span></span><Pill>Coming soon</Pill></div>
              <h3 className="mt-4 font-semibold">{name}</h3>
              <p className="mt-1 text-sm text-muted">{about}</p>
            </article>
          ))}
        </div>
      </section>
    </Page>
  );
}

export default function Channels() {
  return <AdminsOnly><ChannelsPage /></AdminsOnly>;
}
