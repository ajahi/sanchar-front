'use client';

import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { addStaff, listStaff, loginOf, PLUS_EMAIL, removeStaff, resendVerification, setStaffStatus, type Staff } from '@/src/api';
import { message, useLoad } from '@/src/dashboard/lib';
import { OwnerEmailForm } from '@/src/dashboard/OwnerEmailForm';
import { AdminsOnly, useSession } from '@/src/dashboard/Shell';
import { Rows } from '@/src/dashboard/Skeletons';
import { Avatar, Field, Page, PageHeader, Pill, Problem } from '@/src/dashboard/ui';

const roleOf = (s: Staff) => (s.roles.includes('owner') ? 'Owner' : s.roles.includes('admin') ? 'Admin' : 'Agent');

/** Teammates sign in with email and password. */
function StaffPage() {
  const me = useSession();
  const { data: staff, error, load } = useLoad(listStaff);
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [plusEmail, setPlusEmail] = useState(false);

  async function run(job: () => Promise<unknown>, done: string) {
    setBusy(true);
    setNote(null);
    try { await job(); await load(); setNote({ text: done }); return true; } catch (e) { setNote({ bad: true, text: message(e) }); return false; } finally { setBusy(false); }
  }
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as { name: string; email: string; password: string; role: 'admin' | 'agent' };
    const name = f.name.trim();
    if (!name) return setNote({ bad: true, text: 'Write a name.' });
    if (await run(() => addStaff({ ...f, name, email: f.email.trim() }), `${name} was added. They get an email to confirm their address.`)) form.reset();
  }

  return (
    <Page>
      <PageHeader title="Staff" sub="Who can sign in to this shop, and what they can do." />
      <p role={note?.bad ? 'alert' : 'status'} className={note ? `card p-4 text-sm font-semibold ${note.bad ? 'text-bad' : 'text-good'}` : 'sr-only'}>{note?.text}</p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        {!staff ? (error ? <Problem text={error} onRetry={load} /> : <Rows />) : (
          <ul className="card divide-y">
            {staff.map((s) => {
              const active = s.status === 'active';
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                  <span className={active ? '' : 'opacity-50 grayscale'}><Avatar name={s.name} /></span>
                  <div className="min-w-0 flex-1 basis-44">
                    <p className="flex flex-wrap items-center gap-2"><b>{s.name}</b><Pill tone={roleOf(s) === 'Agent' ? 'muted' : 'good'}>{roleOf(s)}</Pill>{!s.verified && <Pill tone="warn">Invite pending</Pill>}{!active && <Pill tone="bad">Disabled</Pill>}</p>
                    <p className="truncate text-muted">{loginOf(s)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!s.verified && <button className="btn" disabled={busy} onClick={() => run(() => resendVerification(s.email), `Invite sent to ${s.email}.`)}>Resend invite</button>}
                    {roleOf(s) !== 'Owner' && s.email !== me.email && <>
                      <button className="btn" disabled={busy} onClick={() => run(() => setStaffStatus(s.id, active ? 'inactive' : 'active'), `${s.name} ${active ? 'can no longer sign in' : 'can sign in again'}.`)}>{active ? 'Disable' : 'Enable'}</button>
                      <button className="btn text-bad" disabled={busy} onClick={() => confirm(`Remove ${s.name}? They lose access immediately. Their past replies stay.`) && run(() => removeStaff(s.id), `${s.name} was removed.`)}>Remove</button>
                    </>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {me.needsEmail ? <section className="card space-y-4 p-5 text-sm"><h2 className="font-bold">Add your email first</h2><OwnerEmailForm onAdded={() => { me.emailAdded(); load(); }} /></section> : <form onSubmit={add} className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-bold"><UserPlus size={18} className="text-accent" />Add a teammate</h2>
          <Field label="Name"><input name="name" required maxLength={255} autoComplete="off" className="input" /></Field>
          <Field label="Email" hint="They sign in with this."><input name="email" type="email" required autoComplete="off" aria-invalid={plusEmail} onChange={(e) => setPlusEmail(e.target.value.includes('+'))} className="input" /></Field>
          {plusEmail && <p role="alert" className="rounded-lg border-2 border-bad p-3 text-sm font-bold text-bad">{PLUS_EMAIL}</p>}
          <Field label="Password" hint="At least 8 characters."><input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
          <Field label="Role" hint="Agents answer conversations and handle orders. Admins also manage shop info, channels and staff.">
            <select name="role" className="input"><option value="agent">Agent</option><option value="admin">Admin</option></select>
          </Field>
          <button className="btn btn-primary w-full disabled:opacity-50" disabled={busy || plusEmail}>Add and send invite</button>
        </form>}
      </div>
    </Page>
  );
}

export default function Staff() {
  return <AdminsOnly><StaffPage /></AdminsOnly>;
}
