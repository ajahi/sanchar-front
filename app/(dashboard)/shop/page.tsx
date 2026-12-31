'use client';

import { useState } from 'react';
import { DoorClosed, DoorOpen, Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import {
  addKnowledgeTopic, deleteKnowledgeTopic, getCloseConditions, getKnowledge, saveGreeting, saveKnowledgeTopic, testBot,
  type CloseConditions, type Knowledge, type KnowledgeTopic,
} from '@/src/api';
import { CloseDialog, untilText } from '@/src/dashboard/CloseDialog';
import { message, useLoad } from '@/src/dashboard/lib';
import { Photos } from '@/src/dashboard/Photos';
import { PostDialog } from '@/src/dashboard/PostDialog';
import { useSession } from '@/src/dashboard/Shell';
import { ShopLoading } from '@/src/dashboard/Skeletons';
import { Page, PageHeader, Problem } from '@/src/dashboard/ui';

const HINT = 'Write the answers the bot should give on this topic. Short lines work best, e.g.\nQ: Do you deliver to Pokhara?  A: Yes, Rs 250, 2-4 days.';
const GREETING_MAX = 3000; // the API's limit
const PREVIEW = 200; // characters shown of a longer topic until "See more"
const CONTROL = 'flex h-11 items-center gap-2 rounded-xl border bg-surface px-3.5 text-sm font-semibold transition duration-300 hover:bg-inset active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';

/** The reply to every "hello". The box always holds what customers get now: the owner's text, or the standard one. */
function Greeting({ initial, standard }: { initial: string; standard: string }) {
  const [saved, setSaved] = useState(initial || standard);
  const [text, setText] = useState(saved);
  const [state, setState] = useState<'' | 'busy' | 'saved'>('');
  const [error, setError] = useState('');
  const dirty = text.trim() !== saved;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    setError('');
    try {
      const own = text.trim() === standard ? '' : text.trim(); // unchanged standard text keeps following Shop Info
      const now = (await saveGreeting(own)).greeting || standard;
      setSaved(now);
      setText(now);
      setState('saved');
    } catch (err) { setError(message(err)); setState(''); }
  }
  return (
    <form onSubmit={save} className="card !rounded-3xl px-5 py-4 lg:px-8">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Greeting</h2>
          <p className="text-xs text-muted">Customers get exactly this, word for word, every time they say hello.</p>
        </div>
        {state === 'saved' && !dirty && <b role="status" className="shrink-0 text-xs text-good">Saved ✓</b>}
        <button className="btn btn-primary shrink-0 disabled:cursor-not-allowed disabled:opacity-40" disabled={state === 'busy' || !dirty || text.trim().length > GREETING_MAX}>{state === 'busy' ? 'Saving…' : 'Save'}</button>
      </div>
      <textarea aria-label="Greeting" rows={6} className="input mt-3 field-sizing-content" disabled={state === 'busy'} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted">
        <span><b className="text-ink">{'{name}'}</b> becomes the customer&apos;s name.</span>
        {text.trim().length > GREETING_MAX && <span role="alert" className="font-semibold text-bad">Too long: {text.trim().length.toLocaleString('en-IN')} of {GREETING_MAX.toLocaleString('en-IN')} characters.</span>}
        {text.trim() !== standard && <button type="button" className="font-semibold text-accent hover:underline" onClick={() => setText(standard)}>Use the standard greeting</button>}
      </p>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-bad">{error}</p>}
    </form>
  );
}

/** What the assistant may tell customers, and the switches around it. */
function ShopView({ initial, initialStatus }: { initial: Knowledge; initialStatus: CloseConditions }) {
  const { aiSwitch } = useSession();
  const [status, setStatus] = useState(initialStatus);
  const [saved, setSaved] = useState(initial.topics);
  const [drafts, setDrafts] = useState(initial.topics);
  const [show, setShow] = useState<'close' | 'post' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kind, setKind] = useState(Object.keys(initial.suggestions)[0]);
  const [title, setTitle] = useState('');
  const [fresh, setFresh] = useState(''); // topic just added: its box gets the cursor
  const [opened, setOpened] = useState<string[]>([]); // long topics shown in full
  const [justSaved, setJustSaved] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const { closed } = status;
  const hasInfo = saved.some((t) => t.content.trim());
  const dirty = drafts.filter((d) => {
    const s = saved.find((t) => t.id === d.id)!;
    return s.title !== d.title.trim() || s.content !== d.content.trim();
  });
  const total = drafts.reduce((n, d) => n + d.content.trim().length, 0);
  const have = new Set(drafts.map((d) => d.title.trim().toLowerCase()));
  const starters = initial.suggestions[kind].filter((s) => !have.has(s.title.toLowerCase()));

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await job(); } catch (e) { setError(message(e)); }
    setBusy(false);
  }
  // Adding and deleting happen at once; edits wait for Save. Both lists change, so unsaved edits survive.
  const add = (name: string, hint = '') => run(async () => {
    const t = await addKnowledgeTopic(name.trim(), hint);
    setSaved((all) => [...all, t]);
    setDrafts((all) => [...all, t]);
    setTitle('');
    setFresh(t.id);
  });
  const remove = (t: KnowledgeTopic) => confirm(`Delete the topic "${t.title}"? The bot stops using it.`) && run(async () => {
    await deleteKnowledgeTopic(t.id);
    setSaved((all) => all.filter((x) => x.id !== t.id));
    setDrafts((all) => all.filter((x) => x.id !== t.id));
  });
  function edit(id: string, patch: Partial<KnowledgeTopic>) {
    setDrafts(drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    setJustSaved(false);
  }
  function toggle(id: string, topic: Element) {
    if (!opened.includes(id)) return setOpened([...opened, id]);
    setOpened(opened.filter((x) => x !== id));
    requestAnimationFrame(() => topic.scrollIntoView({ block: 'center' })); // a long text just vanished above the button
  }
  // One topic at a time: if one fails, the others are saved and it stays marked as unsaved.
  const save = () => run(async () => {
    for (const d of dirty) {
      const t = await saveKnowledgeTopic(d.id, d.title.trim() || saved.find((x) => x.id === d.id)!.title, d.content.trim());
      setSaved((all) => all.map((x) => (x.id === t.id ? t : x)));
      setDrafts((all) => all.map((x) => (x.id === t.id && x.title === d.title && x.content === d.content ? t : x))); // typed meanwhile: keep it
    }
    setJustSaved(true);
  });

  return (
    <Page>
      <PageHeader title="Shop Info">
        {aiSwitch('h-11 gap-2 rounded-xl border bg-surface pl-1 pr-3.5')}
        <button onClick={() => setShow('post')} title="Post a photo to Facebook and Instagram" className={CONTROL}><Megaphone size={17} className="text-accent" />Create post</button>
        <button onClick={() => setShow('close')} title={closed ? `Closed ${untilText(status)}. No orders taken.` : 'Closing for today or a holiday?'} className={`${CONTROL} ${closed ? 'text-bad' : 'text-good'}`}>
          {closed ? <DoorClosed size={17} /> : <DoorOpen size={17} />}Shop {closed ? 'closed' : 'open'}
        </button>
      </PageHeader>
      {error && <Problem text={error} />}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-6">
      {initial.standard_greeting && <Greeting initial={initial.greeting} standard={initial.standard_greeting} />}
      <section className="card !rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center gap-4 rounded-t-3xl border-b bg-surface px-5 py-3 lg:px-8">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">What the bot knows</h2>
            <p className="text-xs text-muted max-sm:hidden">{hasInfo ? 'Write it as you would tell a customer. The bot only knows what is written here.' : 'Add and save some shop info to switch AI chat on.'}</p>
          </div>
          <span role="status" className={`shrink-0 text-xs ${total > initial.max_chars ? 'font-semibold text-bad' : 'text-muted'}`}>{justSaved && !dirty.length ? <b className="text-good">Saved ✓</b> : `${total.toLocaleString('en-IN')} / ${initial.max_chars.toLocaleString('en-IN')}`}</span>
          <button className="btn btn-primary shrink-0 disabled:cursor-not-allowed disabled:opacity-40" disabled={busy || !dirty.length || total > initial.max_chars} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        </div>

        <div className="divide-y px-5 lg:px-8">
          {drafts.map((t) => {
            const long = t.content.length > PREVIEW;
            const short = long && !opened.includes(t.id);
            return (
            <div key={t.id} data-topic className="group py-5">
              <div className="flex items-center gap-2">
                <input aria-label="Topic title" maxLength={255} className="-mx-2 min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-display text-lg font-semibold transition hover:bg-inset focus:bg-inset focus:outline-none focus:ring-2 focus:ring-accent/40" value={t.title} onChange={(e) => edit(t.id, { title: e.target.value })} />
                <button aria-label={`Delete topic ${t.title}`} title="Delete topic" className="rounded-lg p-2 text-muted transition hover:bg-tint hover:text-bad" onClick={() => remove(t)}><Trash2 size={16} /></button>
              </div>
              {short ? <p title="Click to see and edit all of it" onClick={() => setOpened([...opened, t.id])} className="mt-1 line-clamp-4 cursor-pointer whitespace-pre-line break-words py-1.5 text-base leading-relaxed">{Array.from(t.content).slice(0, PREVIEW).join('').trimEnd()}…</p> : <textarea autoFocus={t.id === fresh} aria-label={`Answers for ${t.title}`} className="-mx-2 mt-1 block w-[calc(100%+1rem)] resize-none field-sizing-content rounded-lg bg-transparent px-2 py-1.5 text-base leading-relaxed transition placeholder:text-muted/70 hover:bg-inset focus:bg-inset focus:outline-none focus:ring-2 focus:ring-accent/40"
                placeholder={t.hint || HINT} rows={Math.max(2, t.content.split('\n').length)} value={t.content} onChange={(e) => { edit(t.id, { content: e.target.value }); if (!opened.includes(t.id)) setOpened([...opened, t.id]); /* never fold it mid-typing */ }} />}
              {long && <button aria-expanded={!short} aria-label={`See ${short ? 'more' : 'less'} of ${t.title}`} onClick={(e) => toggle(t.id, e.currentTarget.closest('[data-topic]')!)} className="mt-1 text-sm font-semibold text-accent hover:underline">{short ? 'See more' : 'See less'}</button>}
            </div>
            );
          })}
          {!drafts.length && <p className="py-8 text-sm text-muted">Nothing written yet. Pick a topic below to start.</p>}

          <div className="space-y-3 py-5">
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) add(title); }}>
              <input aria-label="New topic title" maxLength={255} className="input" placeholder="Add a topic, e.g. Bridal packages" value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn shrink-0 disabled:opacity-40" disabled={busy || !title.trim()}><Plus size={15} />Add</button>
            </form>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label className="flex items-center gap-2 text-muted">Ideas for a<select aria-label="Business type" className="rounded-lg border bg-inset px-2 py-1.5 font-semibold text-ink" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.keys(initial.suggestions).map((k) => <option key={k}>{k}</option>)}</select></label>
              {starters.map((s) => <button key={s.title} disabled={busy} title={s.hint} className="flex items-center gap-1 rounded-full border px-3 py-1.5 font-medium transition hover:border-accent/50 hover:bg-tint" onClick={() => add(s.title, s.hint)}><Plus size={13} />{s.title}</button>)}
              {!starters.length && <span className="text-muted">All added.</span>}
            </div>
          </div>
        </div>
      </section>

      <form className="card flex flex-wrap items-center gap-3 p-4" onSubmit={(e) => { e.preventDefault(); setAnswer('Thinking…'); testBot(question).then((r) => setAnswer(r.reply), (err) => setAnswer(message(err))); }}>
        <h2 className="shrink-0 text-sm font-bold">Try it</h2>
        <input required aria-label="Test question" className="input !w-auto min-w-0 flex-1" placeholder="e.g. delivery Pokhara ma huncha?" maxLength={1000} value={question} onChange={(e) => { setQuestion(e.target.value); setAnswer(''); }} />
        <button aria-label="Ask" title={dirty.length ? 'Save your changes first' : 'Ask'} className="btn btn-primary px-3.5 disabled:opacity-40" disabled={!hasInfo || dirty.length > 0 || answer === 'Thinking…'}><Send size={16} /></button>
        <p role="status" className={answer ? 'w-full whitespace-pre-line rounded-xl bg-tint p-3 text-sm' : 'sr-only'}>{answer}</p>
      </form>
      </div>
      <Photos />
      </div>

      {show === 'close' && <CloseDialog status={status} onChange={setStatus} onClose={() => setShow(null)} />}
      {show === 'post' && <PostDialog onClose={() => setShow(null)} />}
    </Page>
  );
}

function ShopPage() {
  const { data, error, load } = useLoad(() => Promise.all([getKnowledge(), getCloseConditions()]));
  if (error) return <Page><PageHeader title="Shop Info" /><Problem text={error} onRetry={load} /></Page>;
  return data ? <ShopView initial={data[0]} initialStatus={data[1]} /> : <ShopLoading />;
}

/** Agents may only see the images and mark them sold out; the API refuses them the rest. */
export default function Shop() {
  return useSession().canManage ? <ShopPage /> : <Page><PageHeader title="Shop Images" sub="Mark an item sold out so the bot stops offering it." /><div className="max-w-2xl"><Photos /></div></Page>;
}
