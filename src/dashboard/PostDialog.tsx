'use client';

import { useState } from 'react';
import { ExternalLink, Send, Upload } from 'lucide-react';
import { listFacebookTargets, listInstagramTargets, listShopMedia, postToFacebook, postToInstagram, uploadShopMedia, type ShopMedia } from '../api';
import { Dialog } from './Dialog';
import { message, useLoad } from './lib';
import { Field, Problem } from './ui';

const CAPTION_MAX = 2200; // Instagram's limit
const RATIO_MIN = 0.75; // width ÷ height a feed post accepts: 3:4 portrait (Meta's docs say 4:5, but 3:4 posts fine) …
const RATIO_MAX = 1.91; // … to 1.91:1 landscape
// 'tall' / 'wide' when Instagram would refuse a photo of this width ÷ height, else null.
const misfit = (r: number) => (r < RATIO_MIN ? 'tall' : r > RATIO_MAX ? 'wide' : null);
const shapeMessage = (fit: string) =>
  `This photo is too ${fit} for an Instagram post. Crop it to between 3:4 portrait and 1.91:1 landscape (square works) and upload it again.`;

// Width ÷ height of the stored pixels, read from the file header. Not the browser's measurement: it turns
// phone photos by their camera rotation tag first, which swaps width and height.
async function storedRatio(file: File): Promise<number> {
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

/** Post an uploaded photo to the shop's Facebook Page, Instagram, or both. */
export function PostDialog({ onClose }: { onClose: () => void }) {
  const { data, setData, error, load } = useLoad(() => Promise.all([listShopMedia(), listFacebookTargets(), listInstagramTargets()])
    .then(([media, pages, accounts]) => ({ media: media.filter((m) => m.source === 'upload'), pages, accounts })));
  const [chosen, setChosen] = useState('');
  const [caption, setCaption] = useState('');
  const [page, setPage] = useState<string>(); // undefined: the first one; '': do not post there
  const [account, setAccount] = useState<string>();
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState('');
  const [posted, setPosted] = useState<ShopMedia | null>(null);

  const waiting = data?.media.filter((m) => !m.ig_media_id || !m.fb_post_id) ?? [];
  const photo = waiting.find((m) => m.id === chosen);
  const toPage = photo?.fb_post_id ? '' : page ?? data?.pages[0]?.account_id ?? '';
  const toAccount = photo?.ig_media_id ? '' : account ?? data?.accounts[0]?.account_id ?? '';
  const put = (m: ShopMedia) => setData((d) => ({ ...d!, media: [m, ...d!.media.filter((x) => x.id !== m.id)] }));

  async function upload(file?: File) {
    if (!file) return;
    setBusy('Uploading…');
    setFailed('');
    try {
      const fit = misfit(await storedRatio(file)); // a shape Instagram refuses is never stored
      if (fit) throw new Error(shapeMessage(fit));
      const m = await uploadShopMedia(file, '');
      put(m);
      setChosen(m.id);
    } catch (e) { setFailed(message(e)); }
    setBusy('');
  }

  // Two separate posts: one failing neither undoes nor hides the other.
  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!photo) return;
    setBusy('Posting…');
    setFailed('');
    setPosted(null);
    const problems: string[] = [];
    for (const [name, to, post] of [['Facebook', toPage, postToFacebook], ['Instagram', toAccount, postToInstagram]] as const) {
      if (!to) continue;
      try { const m = await post(photo.id, caption, to); put(m); setPosted(m); } catch (err) { problems.push(`${name}: ${message(err)}`); }
    }
    if (problems.length) setFailed(problems.join(' ')); // photo and caption stay, to retry what failed
    else { setChosen(''); setCaption(''); }
    setBusy('');
  }

  const link = 'inline-flex items-center gap-1 font-semibold underline';
  return (
    <Dialog wide title="Create a post" onClose={onClose}>
      {error && <Problem text={error} onRetry={load} />}
      {!data && !error && <div role="status" aria-label="Loading" className="skeleton h-40" />}
      {data && (
        <form onSubmit={publish} className="space-y-4">
          {posted && (
            <div role="status" className="space-y-1 rounded-2xl border border-good/40 bg-good/10 p-4">
              <b className="text-good">Posted ✓</b>
              <p className="flex flex-wrap gap-x-4">
                {posted.fb_permalink && <a className={link} href={posted.fb_permalink} target="_blank" rel="noreferrer">View on Facebook <ExternalLink size={13} /></a>}
                {posted.ig_media_id && posted.permalink && <a className={link} href={posted.permalink} target="_blank" rel="noreferrer">View on Instagram <ExternalLink size={13} /></a>}
              </p>
              {posted.ig_media_id && <p className="text-xs text-muted">To reach more people, open the post in the Instagram app, tap Boost post and choose the goal More messages.</p>}
            </div>
          )}
          <fieldset disabled={!!busy} className="space-y-2">
            <legend className="font-medium text-muted">Photo</legend>
            <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto p-1">
              <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-xs font-semibold text-muted transition focus-within:ring-4 focus-within:ring-tint hover:bg-tint"><Upload size={16} />Upload
                <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {waiting.map((m) => (
                <button type="button" key={m.id} aria-pressed={chosen === m.id} aria-label={m.title || 'Photo'} onClick={() => setChosen(m.id)} className={`size-20 overflow-hidden rounded-xl border transition ${chosen === m.id ? 'ring-2 ring-accent' : 'opacity-80 hover:opacity-100'}`}><img src={m.url} alt="" className="size-full object-cover" /></button>
              ))}
            </div>
          </fieldset>
          <Field label="Caption" hint={`${caption.length} / ${CAPTION_MAX}`}><textarea className="input" rows={4} maxLength={CAPTION_MAX} placeholder={'New red kurtha, Rs 2,400 🌸\nDM us to order!'} value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Facebook Page" hint={photo?.fb_post_id ? 'Already posted there.' : data.pages.length ? undefined : 'Connect a Facebook Page to post there.'}>
              <select className="input disabled:opacity-50" disabled={!data.pages.length || !!photo?.fb_post_id} value={toPage} onChange={(e) => setPage(e.target.value)}>{data.pages.map((p) => <option key={p.account_id} value={p.account_id}>{p.page_name || 'Facebook Page'}</option>)}<option value="">Don't post there</option></select>
            </Field>
            <Field label="Instagram" hint={photo?.ig_media_id ? 'Already posted there.' : data.accounts.length ? undefined : 'Connect Instagram to post there.'}>
              <select className="input disabled:opacity-50" disabled={!data.accounts.length || !!photo?.ig_media_id} value={toAccount} onChange={(e) => setAccount(e.target.value)}>{data.accounts.map((a) => <option key={a.account_id} value={a.account_id}>{a.username ? `@${a.username}` : 'Instagram account'}{a.page_name ? ` (via ${a.page_name})` : ''}</option>)}<option value="">Don't post there</option></select>
            </Field>
          </div>
          {failed && <p role="alert" className="break-words font-semibold text-bad">{failed}</p>}
          <div className="flex justify-end"><button className="btn btn-primary disabled:opacity-40" disabled={!!busy || !photo || !(toPage || toAccount)}><Send size={15} />{busy || 'Post now'}</button></div>
        </form>
      )}
    </Dialog>
  );
}
