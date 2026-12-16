'use client';

import { useEffect, useState } from 'react';
import { Database, ImagePlus, Plus, Power, Send, Trash2 } from 'lucide-react';
import { addKnowledgeTopic, deleteKnowledgeTopic, getKnowledge, getUsage, listShopMedia, saveKnowledgeTopic, setKnowledgeAi, testBot, type Knowledge, type KnowledgeTopic, type ShopMedia, type Usage } from '../api';
import { Modal } from './Modal';
import { PhotoTaggerModal } from './PhotoTaggerModal';
import { ShopPhotosModal } from './ShopPhotosModal';
import { Skeleton } from './Skeleton';
import { StoreStatusCard } from './StoreStatusCard';

type Draft = { title: string; content: string };
const field = 'w-full rounded-lg border border-[#E6D9BF] bg-white px-3 py-2 text-sm focus:border-[#CC3316] focus:outline-none';
const ANSWER_HINT = 'Write the answers the bot should give on this topic. Short lines work best, e.g.\nQ: Do you deliver to Pokhara?  A: Yes, Rs 250, 2-4 days.';

// The business owner's own topics: exactly what the auto-reply bot is allowed to tell customers.
// Nothing is fixed: a consultancy adds "Courses" and "Countries", a nail salon "Services & prices".
// Adding and deleting a topic happen at once; edits to titles and answers are saved together with Save.
export function KnowledgeModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [data, setData] = useState<Knowledge | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [kind, setKind] = useState('General');
  const [newTitle, setNewTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [question, setQuestion] = useState('');
  const [testing, setTesting] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [photos, setPhotos] = useState<ShopMedia[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [gallery, setGallery] = useState(false);
  const [tagging, setTagging] = useState<ShopMedia[] | null>(null); // [] = pick files to upload, [m] = edit m

  const draftOf = (t: KnowledgeTopic): Draft => ({ title: t.title, content: t.content });
  const load = () =>
    getKnowledge()
      .then((k) => {
        setData(k);
        setDrafts(Object.fromEntries(k.topics.map((t) => [t.id, draftOf(t)])));
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSaved(false);
    setAnswer(null);
    load();
    listShopMedia().then(setPhotos).catch(() => {}); // a failed photo list must not block the topics
    getUsage().then(setUsage).catch(() => {});
  }, [isOpen]);

  const topics = data?.topics ?? [];
  const dirty = topics.filter((t) => {
    const d = drafts[t.id];
    return d && (d.title.trim() !== t.title || d.content.trim() !== t.content);
  });
  const total = Object.values(drafts).reduce((n, d) => n + d.content.trim().length, 0);
  const hasSaved = topics.some((t) => t.content);
  const have = new Set(topics.map((t) => t.title.toLowerCase()));
  const starters = (data?.suggestions[kind] ?? []).filter((s) => !have.has(s.title.toLowerCase()));

  // Same photos as the Shop Photos panel; tell it to reload so both lists agree.
  const photoSaved = (m: ShopMedia, isNew: boolean) => {
    setPhotos((all) => (isNew ? [m, ...all] : all.map((x) => (x.id === m.id ? m : x))));
    window.dispatchEvent(new Event('shop-media-changed'));
  };
  const vocabulary = [...new Set(photos.flatMap((m) => m.tags ?? []))].sort();

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  // Add/delete patch local state instead of reloading, so unsaved edits in other topics survive.
  const add = (title: string, hint = '') =>
    run(async () => {
      const t = await addKnowledgeTopic(title.trim(), hint);
      setData((d) => d && { ...d, topics: [...d.topics, t] });
      setDrafts((all) => ({ ...all, [t.id]: draftOf(t) }));
      setNewTitle('');
    });
  const remove = (t: KnowledgeTopic) =>
    confirm(`Delete the topic "${t.title}"? The bot stops using it.`) &&
    run(async () => {
      await deleteKnowledgeTopic(t.id);
      setData((d) => d && { ...d, topics: d.topics.filter((x) => x.id !== t.id) });
      setDrafts(({ [t.id]: _, ...rest }) => rest);
    });
  const save = () =>
    run(async () => {
      setSaved(false);
      for (const t of dirty) await saveKnowledgeTopic(t.id, drafts[t.id].title.trim() || t.title, drafts[t.id].content);
      await load();
      setSaved(true);
    });
  const toggleAi = () =>
    run(async () => {
      const { ai_enabled } = await setKnowledgeAi(!data?.ai_enabled);
      setData((d) => d && { ...d, ai_enabled });
    });
  const ask = async () => {
    setTesting(true);
    setAnswer(null);
    await run(async () => setAnswer((await testBot(question.trim())).reply));
    setTesting(false);
  };

  return (
    <Modal open={isOpen} onClose={onClose} title="Shop Info for Auto-Reply" icon={Database} size="xl">
      <div className="p-4 overflow-y-auto space-y-4 text-sm">
        {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-900">{error}</p>}

        {!data ? (
          <div role="status" aria-label="Loading shop info" className="space-y-3">
            <Skeleton className="h-16 w-full" />
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : (
          <>
            {!hasSaved && (
              <section className="space-y-1 rounded-xl border border-[#CC3316]/40 bg-[#FFFBF2] p-3">
                <h3 className="font-semibold">Welcome! Start by telling Sanchar about your business</h3>
                <ol className="list-decimal pl-5 text-xs text-[#6B5D4F]">
                  <li>Under <b>Add a topic</b>, choose your business type and tap a suggestion.</li>
                  <li>Write your answers in the box, as you would reply to a customer.</li>
                  <li>Press <b>Save</b>, then switch on AI auto-reply below. You can change topics any time.</li>
                </ol>
              </section>
            )}

            <div className="grid grid-cols-[7rem_1fr_1fr] gap-3">
              <button
                role="switch"
                aria-checked={data.ai_enabled}
                aria-label="AI auto-reply"
                title={!hasSaved && !data.ai_enabled ? 'Add and save some shop info to switch it on' : 'When on, Sanchar answers customers using only the topics below. It stays quiet for 10 minutes after you reply yourself.'}
                disabled={busy || (!hasSaved && !data.ai_enabled)}
                onClick={toggleAi}
                className={`flex h-28 w-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${data.ai_enabled ? 'border-[#11643D] bg-[#DDF5E8] text-[#11643D]' : 'border-[#E6D9BF] bg-[#EFE6D4] text-[#6B5D4F]'}`}
              >
                <Power className="h-7 w-7" />
                <span>AI auto-reply</span>
                <span className="text-base font-bold">{data.ai_enabled ? 'ON' : 'OFF'}</span>
              </button>

              <StoreStatusCard />

              <div
                role="button"
                tabIndex={0}
                aria-label="Open shop photos"
                onClick={() => setGallery(true)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && setGallery(true)}
                className="flex h-28 cursor-pointer flex-col justify-between rounded-xl border-2 border-[#E6D9BF] bg-[#FFFBF2] p-3 shadow-[3px_3px_0px_#1A1A1A] transition hover:bg-[#F7EEDB] active:translate-x-px active:translate-y-px active:shadow-none"
              >
                <div>
                  <p className="flex items-center gap-1.5 text-sm font-bold">
                    <ImagePlus className="h-4 w-4 shrink-0" />
                    Shop photo {photos.length > 0 && <span className="font-normal text-[#6B5D4F]">({photos.length})</span>}
                  </p>
                  {photos.length > 0 ? (
                    <div className="mt-1 flex gap-1">
                      {photos.slice(0, 4).map((m) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={m.id} src={m.url} alt="" referrerPolicy="no-referrer" className={`h-8 w-8 shrink-0 rounded border border-[#E6D9BF] object-cover ${m.in_stock ? '' : 'opacity-50 grayscale'}`} />
                      ))}
                      {photos.length > 4 && <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#F1E6CC]/60 text-[10px] text-[#6B5D4F]">+{photos.length - 4}</span>}
                    </div>
                  ) : (
                    <p className="mt-0.5 line-clamp-2 text-xs text-[#6B5D4F]">The bot sends the photo a customer asks about.</p>
                  )}
                </div>
                <span className="self-start text-xs font-semibold text-[#CC3316]">View photos &amp; tags →</span>
              </div>
            </div>

            <ShopPhotosModal
              open={gallery}
              photos={photos}
              onClose={() => setGallery(false)}
              onUpload={() => setTagging([])}
              onEdit={(m) => setTagging([m])}
            />
            {tagging && <PhotoTaggerModal start={tagging} vocabulary={vocabulary} onSaved={photoSaved} onClose={() => setTagging(null)} />}

            {usage?.daily_limit != null && (
              <div className={`rounded-xl border p-3 text-xs ${usage.used_today >= usage.daily_limit ? 'border-[#CC3316] bg-[#FDECE8]' : 'border-[#E6D9BF] bg-[#FFFBF2]'}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold">AI replies today: {usage.used_today} / {usage.daily_limit}</span>
                  <span className="text-[#6B5D4F]">resets at midnight</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E6D9BF]">
                  <div className={`h-full ${usage.used_today >= usage.daily_limit ? 'bg-[#CC3316]' : 'bg-[#11643D]'}`} style={{ width: `${Math.min(100, (usage.used_today / Math.max(1, usage.daily_limit)) * 100)}%` }} />
                </div>
                {usage.used_today >= usage.daily_limit ? (
                  <p className="mt-1.5 text-[#7A1F0F]">The bot is paused until midnight, so please reply to customers yourself.</p>
                ) : null}
                <p className="mt-1.5 text-[#6B5D4F]">
                  Need more? Send your request and a payment screenshot to
                  {usage.contact_phone ? <b> {usage.contact_phone}</b> : ' us'}
                  {usage.contact_email ? <> or <b>{usage.contact_email}</b></> : null}. We add credit once the payment is checked.
                </p>
              </div>
            )}

            {!hasSaved && !data.ai_enabled && <p className="-mt-2 text-xs font-semibold text-[#CC3316]">Add and save some shop info to switch AI auto-reply on.</p>}

            <p className="text-[#6B5D4F]">
              Add a topic for each thing your customers ask about, and write the answers the bot should give. The bot only
              knows what is written here, so keep prices and details up to date.
            </p>

            {topics.length === 0 && <p className="rounded-xl bg-[#F1E6CC]/60 p-3 text-xs">No topics yet. Pick some starters below or add your own.</p>}
            {topics.map((t) => {
              const d = drafts[t.id] ?? draftOf(t);
              const set = (patch: Partial<Draft>) => {
                setDrafts({ ...drafts, [t.id]: { ...d, ...patch } });
                setSaved(false);
              };
              return (
                <section key={t.id} className="space-y-2 rounded-2xl border border-[#E6D9BF] bg-[#FFFBF2] p-3">
                  <div className="flex items-center gap-2">
                    <input className={`${field} font-semibold`} value={d.title} onChange={(e) => set({ title: e.target.value })} aria-label="Topic title" />
                    <button
                      className="shrink-0 cursor-pointer p-2 text-[#B8251B] disabled:opacity-40"
                      disabled={busy}
                      onClick={() => remove(t)}
                      aria-label={`Delete topic ${t.title}`}
                      title="Delete topic"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    value={d.content}
                    onChange={(e) => set({ content: e.target.value })}
                    placeholder={t.hint || ANSWER_HINT}
                    rows={Math.min(10, Math.max(3, d.content.split('\n').length + 1))}
                    className={field}
                    aria-label={`Answers for ${t.title}`}
                  />
                </section>
              );
            })}

            <section className="space-y-3 rounded-2xl border border-dashed border-[#CC3316]/40 p-3">
              <h3 className="font-semibold">Add a topic</h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#6B5D4F]">Suggestions for</span>
                <select className={`${field} w-auto`} value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Business type">
                  {Object.keys(data.suggestions).map((k) => <option key={k}>{k}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {starters.map((s) => (
                  <button
                    key={s.title}
                    className="matchbox-button-secondary cursor-pointer px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                    disabled={busy}
                    onClick={() => add(s.title, s.hint)}
                    title={s.hint}
                  >
                    <Plus className="mr-1 inline h-3 w-3" />
                    {s.title}
                  </button>
                ))}
                {starters.length === 0 && <span className="text-xs text-[#6B5D4F]">All {kind} suggestions are added.</span>}
              </div>
              <div className="flex gap-2">
                <input
                  className={field}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && newTitle.trim() && !busy && add(newTitle)}
                  placeholder="Your own topic, e.g. Visa success rate, Bridal nail packages"
                  aria-label="New topic title"
                />
                <button className="matchbox-button-primary shrink-0 cursor-pointer px-3 py-1.5 text-xs font-semibold disabled:opacity-50" disabled={busy || !newTitle.trim()} onClick={() => add(newTitle)}>
                  Add topic
                </button>
              </div>
            </section>

            <section className="space-y-2 rounded-2xl border border-[#E6D9BF] bg-[#FFFBF2] p-3">
              <h3 className="font-semibold">Try it</h3>
              <p className="text-xs text-[#6B5D4F]">Ask what a customer would. It answers from your <b>saved</b> topics. Nothing is sent to anyone.</p>
              <div className="flex gap-2">
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && question.trim() && dirty.length === 0 && !testing && ask()}
                  placeholder="e.g. pp, delivery Pokhara ma huncha?"
                  className={field}
                />
                <button
                  onClick={ask}
                  disabled={testing || !question.trim() || dirty.length > 0 || !hasSaved}
                  title={dirty.length ? 'Save your changes first' : !hasSaved ? 'Save some answers first' : undefined}
                  className="matchbox-button-primary flex shrink-0 cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send className="h-3 w-3" />
                  {testing ? 'Asking…' : 'Ask'}
                </button>
              </div>
              {answer && <div className="whitespace-pre-line rounded-lg bg-[#F1E6CC]/60 p-2">{answer}</div>}
            </section>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#E6D9BF] bg-[#FFFBF2] p-3 text-xs">
        <span className={data && total > data.max_chars ? 'font-semibold text-[#B8251B]' : 'text-[#6B5D4F]'}>
          {data ? `${total.toLocaleString()} / ${data.max_chars.toLocaleString()} characters` : ''}
          {saved && <span className="ml-2 font-semibold text-[#11643D]">Saved ✓</span>}
        </span>
        <button
          onClick={save}
          disabled={busy || dirty.length === 0 || (data ? total > data.max_chars : true)}
          className="matchbox-button-primary cursor-pointer px-4 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy && dirty.length ? 'Saving…' : dirty.length ? `Save ${dirty.length} change${dirty.length > 1 ? 's' : ''}` : 'Saved'}
        </button>
      </div>
    </Modal>
  );
}
