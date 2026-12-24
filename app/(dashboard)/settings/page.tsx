'use client';

import { useState } from 'react';
import { Bell, Bot, Building2, MessagesSquare, ShoppingCart, Store, type LucideIcon } from 'lucide-react';
import { AdminsOnly, useSession } from '@/src/dashboard/Shell';
import { Field, Page, PageHeader, Pill, Tabs } from '@/src/dashboard/ui';

type Input = { label: string; placeholder?: string; hint?: string; type?: 'textarea' | 'tel' };
type Section = { title: string; about?: string; icon: LucideIcon; fields: Input[] };

const TABS = [{ label: 'General', icon: Building2 }, { label: 'Business profile', icon: Store }, { label: 'Orders & payments', icon: ShoppingCart }, { label: 'Conversation starters', icon: MessagesSquare }, { label: 'AI assistant', icon: Bot }];
const SECTIONS: Record<string, Section[]> = {
  General: [
    { title: 'Business', icon: Building2, fields: [{ label: 'Business name', hint: 'Shown to customers by the assistant.' }] },
    { title: 'Owner WhatsApp number', about: 'Get a message for new orders, payment proofs and customers who want a person.', icon: Bell, fields: [{ label: 'Number with country code', type: 'tel', placeholder: '9779800000001' }] },
  ],
  'Business profile': [{ title: 'About your shop', icon: Store, fields: [{ label: 'Address', placeholder: 'Street, city' }, { label: 'Opening hours', placeholder: 'Sun to Fri, 10 AM to 7 PM' }, { label: 'Description', type: 'textarea', placeholder: 'What you sell and who it is for' }] }],
  'Orders & payments': [{ title: 'Checkout', icon: ShoppingCart, fields: [{ label: 'Delivery fee (Rs)', placeholder: '100' }, { label: 'Payment instructions', type: 'textarea', placeholder: 'How customers should pay' }] }],
  'Conversation starters': [{ title: 'Quick questions', about: 'Shown to customers when a chat opens.', icon: MessagesSquare, fields: [{ label: 'First', placeholder: 'What is new?' }, { label: 'Second', placeholder: 'Where are you located?' }] }],
  'AI assistant': [{ title: 'Personality', icon: Bot, fields: [{ label: 'Assistant name', placeholder: 'Sanchar' }, { label: 'Tone and rules', type: 'textarea', placeholder: 'Friendly and short. Never promise a discount.' }] }],
};

/** A preview: the API stores none of this yet, so nothing can be typed or saved. To make a tab real, load and save it and drop `disabled`. */
function SettingsPage() {
  const { shop } = useSession();
  const [tab, setTab] = useState('General');
  return (
    <Page>
      <PageHeader title="Settings" sub="How Sanchar works for this business, in one place."><Pill>Coming soon</Pill></PageHeader>
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <p className="text-sm text-muted">A preview of what is coming. These can't be changed yet.</p>
      <fieldset key={tab} disabled className="space-y-5">
        {SECTIONS[tab].map(({ title, about, icon: Icon, fields }) => (
          <section key={title} className="card p-6">
            <div className="mb-5 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-wash text-accent"><Icon size={17} /></span><div><h2 className="font-semibold">{title}</h2>{about && <p className="text-sm text-muted">{about}</p>}</div></div>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map(({ label, hint, type, ...rest }) => <Field key={label} label={label} hint={hint}>{type === 'textarea' ? <textarea rows={4} className="input opacity-60" {...rest} /> : <input type={type ?? 'text'} className="input opacity-60" defaultValue={label === 'Business name' ? shop : undefined} {...rest} />}</Field>)}
            </div>
          </section>
        ))}
        <button className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40">Save changes</button>
      </fieldset>
    </Page>
  );
}

export default function Settings() {
  return <AdminsOnly><SettingsPage /></AdminsOnly>;
}
