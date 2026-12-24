'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Send, Upload } from 'lucide-react';
import { listFacebookTargets, listInstagramTargets, listShopMedia, postToFacebook, postToInstagram, uploadShopMedia, type FacebookTarget, type InstagramTarget, type ShopMedia } from '../api';
import { Modal } from './Modal';
import { Skeleton } from './Skeleton';

const field = 'w-full rounded-lg border border-[#E6D9BF] bg-white px-3 py-2 text-sm focus:border-[#CC3316] focus:outline-none';
const hint = 'text-xs text-[#6B5D4F]';
export const CAPTION_MAX = 2200; // Instagram's limit
const RATIO_MIN = 0.75; // width ÷ height a feed post accepts: 3:4 portrait (Meta's docs say 4:5, but 3:4 posts fine) …
const RATIO_MAX = 1.91; // … to 1.91:1 landscape
// 'tall' / 'wide' when Instagram would refuse a photo of this width ÷ height, else null.
export const misfit = (r: number) => (r < RATIO_MIN ? 'tall' : r > RATIO_MAX ? 'wide' : null);
export const shapeMessage = (fit: string) =>
  `This photo is too ${fit} for an Instagram post. Crop it to between 3:4 portrait and 1.91:1 landscape (square works) and upload it again.`;

// Width ÷ height of the stored pixels, read from the file header. Not the browser's measurement: it turns
// phone photos by their camera rotation tag first, which swaps width and height.
export async function storedRatio(file: File): Promise<number> {
  const b = new DataView(await file.arrayBuffer());
  if (b.byteLength > 24 && b.getUint32(0) === 0x89504e47) return b.getUint32(16) / b.getUint32(20); // PNG: IHDR
  if (b.byteLength > 4 && b.getUint16(0) === 0xffd8) {
    // JPEG: hop segment to segment until the frame header (SOFn; C4/C8/CC share the range but aren't frames)
    for (let i = 2; i + 9 < b.byteLength; i += 2 + b.getUint16(i + 2)) {
      const marker = b.getUint16(i);
      if (marker >= 0xffc0 && marker <= 0xffcf && marker !== 0xffc4 && marker !== 0xffc8 && marker !== 0xffcc)
        return b.getUint16(i + 7) / b.getUint16(i + 5);
    }
  }
  const bitmap = await createImageBitmap(file); // anything else: let the browser measure
  bitmap.close();
  return bitmap.width / bitmap.height;
}

function Posted({ where, id, link }: { where: string; id: string; link: string | null }) {
  return (
    <p className="text-xs">
      <b>Posted to {where} ✓</b> Post ID <span className="select-all font-semibold">{id}</span>
      {link && (
        <>
          {' · '}
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
            View on {where} <ExternalLink className="h-3 w-3" />
          </a>
        </>
      )}
    </p>
  );
}

// Post a photo to the shop's Facebook Page and/or Instagram from Sanchar. The owner boosts the Instagram post in its app
// (goal: More messages); chats from the ad arrive with the ad's id, which ties them back to this post.
export function PostModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [media, setMedia] = useState<ShopMedia[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState<string | null>(null); // what the preloader says while a request runs
  const [error, setError] = useState<string | null>(null);
  const [justPosted, setJustPosted] = useState<ShopMedia | null>(null);
  const [targets, setTargets] = useState<InstagramTarget[] | null>(null);
  const [accountId, setAccountId] = useState('');
  const [pages, setPages] = useState<FacebookTarget[] | null>(null);
  const [pageId, setPageId] = useState('');
  const [toFacebook, setToFacebook] = useState(true);
  const [toInstagram, setToInstagram] = useState(true);

  const load = () => listShopMedia().then(setMedia).catch((e) => setError(e.message));
  useEffect(() => {
    if (!open) return;
    setError(null);
    setJustPosted(null);
    load();
    setTargets(null);
    listInstagramTargets()
      .then((all) => {
        setTargets(all);
        setAccountId(all[0]?.account_id ?? '');
      })
      .catch((e) => setError(e.message));
    setPages(null);
    listFacebookTargets()
      .then((all) => {
        setPages(all);
        setPageId(all[0]?.account_id ?? '');
      })
      .catch((e) => setError(e.message));
  }, [open]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const uploads = (media ?? []).filter((m) => m.source === 'upload');
  const unposted = uploads.filter((m) => !m.ig_media_id || !m.fb_post_id); // still missing from one of the two
  const posted = uploads.filter((m) => m.ig_media_id || m.fb_post_id);
  const photo = unposted.find((m) => m.id === chosen) ?? null;
  const sendFacebook = toFacebook && !!pageId && !photo?.fb_post_id;
  const sendInstagram = toInstagram && !!accountId && !photo?.ig_media_id;

  const upload = (file: File | undefined) =>
    file &&
    run('Uploading photo…', async () => {
      const fit = misfit(await storedRatio(file)); // checked here so a photo Instagram would refuse is never stored
      if (fit) throw new Error(shapeMessage(fit));
      const m = await uploadShopMedia(file, '');
      setMedia((all) => [m, ...(all ?? [])]);
      setChosen(m.id);
    });
  // Facebook and Instagram are separate posts: one failing does not undo or hide the other.
  const publish = () =>
    photo &&
    run('Posting…', async () => {
      setJustPosted(null);
      let done = photo;
      const failed: string[] = [];
      const send = async (name: string, post: () => Promise<ShopMedia>) => {
        try {
          done = await post();
          setMedia((all) => (all ?? []).map((m) => (m.id === done.id ? done : m)));
          setJustPosted(done);
        } catch (e) {
          failed.push(`${name}: ${(e as Error).message}`);
        }
      };
      if (sendFacebook) await send('Facebook', () => postToFacebook(photo.id, caption, pageId));
      if (sendInstagram) await send('Instagram', () => postToInstagram(photo.id, caption, accountId));
      if (failed.length) throw new Error(failed.join(' ')); // photo and caption stay, to retry what failed
      setChosen(null);
      setCaption('');
    });

  return (
    <Modal open={open} onClose={onClose} title="Create a post" icon={Send} size="lg">
      <div className="relative flex min-h-0 flex-col">
        {busy && (
          // Covers the body (not the scroll content), so it stays in view and blocks double clicks.
          <div role="status" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#FAF3E0]/85">
            <div className="h-10 w-10 animate-spin rounded-full" style={{ border: '4px solid #E6D9BF', borderTopColor: '#CC3316' }} />
            <p className="text-sm font-semibold">{busy}</p>
          </div>
        )}
        <div className="space-y-4 overflow-y-auto p-4 text-sm">
          {error && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-900">{error}</div>}

          {justPosted && (
            <section role="status" className="space-y-2 rounded-xl border border-[#11643D]/30 bg-[#DDF5E8] p-3 text-[#11643D]">
              {justPosted.fb_post_id && <Posted where="Facebook" id={justPosted.fb_post_id} link={justPosted.fb_permalink} />}
              {justPosted.ig_media_id && (
                <>
                  <Posted where="Instagram" id={justPosted.ig_media_id} link={justPosted.permalink} />
                  <p className="text-xs font-semibold">Next: boost it</p>
                  <ol className="list-decimal space-y-0.5 pl-5 text-xs">
                    <li>Open the post in the Instagram app and tap <b>Boost post</b>.</li>
                    <li>Choose the goal <b>More messages</b>, then audience, budget and duration.</li>
                    <li>When someone messages from the ad, their chat arrives with the ad&apos;s reference code.</li>
                  </ol>
                </>
              )}
            </section>
          )}

          <section className="space-y-3 rounded-2xl border border-[#E6D9BF] bg-[#FFFBF2] p-4">
            <h3 className="font-semibold">New post</h3>
            {media === null ? (
              <Skeleton className="h-20 w-full" />
            ) : (
              <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Photo to post">
                {unposted.map((m) => (
                  <button
                    key={m.id}
                    role="radio"
                    aria-checked={chosen === m.id}
                    className={`cursor-pointer rounded-lg ${chosen === m.id ? 'ring-2 ring-[#CC3316] ring-offset-2' : 'opacity-70 hover:opacity-100'}`}
                    onClick={() => setChosen(m.id)}
                    title={m.title || 'Photo'}
                  >
                    <img src={m.url} alt={m.title ?? ''} className="h-20 w-20 rounded-lg object-cover" />
                  </button>
                ))}
                <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#CC3316]/50 text-[11px] text-[#6B5D4F] hover:bg-[#F1E6CC]/60">
                  <Upload className="h-4 w-4" />
                  Upload
                  <input type="file" accept="image/jpeg,image/png" className="sr-only" disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
              </div>
            )}
            <p className={hint}>{photo ? 'This photo will be posted.' : 'Pick a photo or upload a new one (JPG or PNG; Instagram may reject other formats).'}</p>
            <div className="space-y-1">
              <textarea
                className={field}
                rows={5}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={CAPTION_MAX}
                placeholder={'Caption, e.g.\nNew chinnon sharara, Rs 3,350 🌸\nMaroon, navy, bottle green. DM us to order!'}
                aria-label="Caption"
              />
              <p className="text-right text-[11px] text-[#6B5D4F]">{caption.length} / {CAPTION_MAX}</p>
            </div>
            <fieldset className="space-y-3">
              <legend className={hint}>Post to</legend>
              <div className="space-y-1">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={sendFacebook} disabled={!pageId || !!photo?.fb_post_id} onChange={(e) => setToFacebook(e.target.checked)} />
                  Facebook Page{photo?.fb_post_id ? ' (already posted)' : ''}
                </label>
                {pages && pages.length === 0 && <p className={hint}>Connect a Facebook Page to post there.</p>}
                {pages && pages.length > 0 && (
                  <select className={field} value={pageId} onChange={(e) => setPageId(e.target.value)} aria-label="Facebook Page">
                    {pages.map((p) => (
                      <option key={p.account_id} value={p.account_id}>{p.page_name || 'Facebook Page'}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={sendInstagram} disabled={!accountId || !!photo?.ig_media_id} onChange={(e) => setToInstagram(e.target.checked)} />
                  Instagram{photo?.ig_media_id ? ' (already posted)' : ''}
                </label>
                {targets && targets.length === 0 && <p className={hint}>Connect Instagram, or a Facebook Page that has an Instagram account linked.</p>}
                {targets && targets.length > 0 && (
                  <select className={field} value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Instagram account">
                    {targets.map((t) => (
                      <option key={t.account_id} value={t.account_id}>
                        {t.username ? `@${t.username}` : 'Instagram account'}
                        {t.page_name ? ` (linked to Facebook Page ${t.page_name})` : ' (connected directly)'}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </fieldset>
            <div className="flex justify-end">
              <button className="matchbox-button-primary cursor-pointer px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50" disabled={!!busy || !photo || !(sendFacebook || sendInstagram)} onClick={publish}>
                <Send className="mr-1 inline h-4 w-4" />
                Post
              </button>
            </div>
          </section>

          {posted.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-semibold">Posted from Sanchar</h3>
              {posted.map((m) => (
                <div key={m.id} className="flex items-center gap-3 rounded-xl border border-[#E6D9BF] bg-[#FFFBF2] p-2">
                  <img src={m.url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{m.caption?.split('\n')[0] || 'No caption'}</p>
                    <p className="text-[11px] text-[#6B5D4F]">{[m.fb_post_id && 'Facebook', m.ig_media_id && 'Instagram'].filter(Boolean).join(' · ')}</p>
                  </div>
                  {[['Facebook', m.fb_permalink], ['Instagram', m.permalink]].map(
                    ([name, link]) =>
                      link && (
                        <a key={name} href={link} target="_blank" rel="noreferrer" className="matchbox-button-secondary shrink-0 px-3 py-1.5 text-xs font-semibold">
                          {name} <ExternalLink className="ml-0.5 inline h-3 w-3" />
                        </a>
                      )
                  )}
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </Modal>
  );
}
