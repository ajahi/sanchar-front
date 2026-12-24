'use client';

import { useState } from 'react';
import { Eye, MessageSquareText, PhoneCall, Send } from 'lucide-react';
import { Empty, Field, Page, PageHeader, Pill, Tabs } from '@/src/dashboard/ui';

const KINDS = [
  { label: 'SMS', icon: MessageSquareText, about: 'A text message to each phone.', field: 'Message', hint: 'Use {name} to personalise it.' },
  { label: 'Call', icon: PhoneCall, about: 'A phone call that reads your message aloud.', field: 'What the call says', hint: 'Use {name} to personalise it. Keep it short, people listen only once.' },
];

/** One contact per line: "9779800000001, Name". Lines without an 8-15 digit phone are ignored. */
function parseContacts(text: string) {
  return text.split('\n').flatMap((line) => {
    const [phone, ...name] = line.split(',');
    const digits = phone.replace(/[\s+()-]/g, '');
    return /^\d{8,15}$/.test(digits) ? [{ phone: digits, name: name.join(',').trim() }] : [];
  });
}

/** Coming soon: write and preview work, sending does not exist yet. Both kinds only go out; replies are not received. */
export default function Broadcasts() {
  const [label, setLabel] = useState('SMS');
  const kind = KINDS.find((k) => k.label === label)!;
  const [audience, setAudience] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<{ phone: string; text: string }[]>([]);
  const contacts = parseContacts(audience);
  return (
    <Page>
      <PageHeader title="One-way Broadcasts" sub="Send one SMS or call to many customers. It only goes out: customers can't reply to it."><span className="self-center"><Pill tone="warn">Coming soon</Pill></span><Tabs tabs={KINDS} value={label} onChange={setLabel} /></PageHeader>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form className="card space-y-5 p-6" onSubmit={(e) => { e.preventDefault(); setPreview(contacts.map((c) => ({ phone: c.phone, text: message.replaceAll('{name}', () => c.name || 'there') }))); }}>
          <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-tint text-accent"><kind.icon size={18} /></span><div><h2 className="font-semibold">{label} broadcast</h2><p className="text-sm text-muted">{kind.about}</p></div></div>
          <Field label="Audience" hint={`${contacts.length} valid contact${contacts.length === 1 ? '' : 's'}`}><textarea rows={5} className="input font-mono" placeholder={'Phone, Name\n9779800000001, Sita'} value={audience} onChange={(e) => setAudience(e.target.value)} /></Field>
          <Field label={kind.field} hint={kind.hint}><textarea required rows={5} className="input" placeholder="Hello {name}! Our new collection is here." value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
          <div className="flex flex-wrap gap-3">
            <button disabled={!contacts.length} className="btn flex-1 disabled:opacity-40"><Eye size={15} />Preview</button>
            <button type="button" disabled className="btn btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-40"><Send size={15} />Send · coming soon</button>
          </div>
        </form>
        <section className="card p-6">
          <h2 className="font-semibold">Preview</h2>
          {preview.length ? <ul className="mt-4 max-h-[460px] space-y-3 overflow-y-auto">{preview.map((p, i) => <li key={i} className="rounded-xl bg-inset p-3 text-sm"><small className="font-mono text-muted">+{p.phone}</small><p className="whitespace-pre-wrap">{p.text}</p></li>)}</ul>
            : <div className="pt-16"><Empty icon={Send} title="Nothing to preview yet">Add contacts and a message to see what each customer {label === 'SMS' ? 'gets' : 'hears'}.</Empty></div>}
        </section>
      </div>
    </Page>
  );
}
