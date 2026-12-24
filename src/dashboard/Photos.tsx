'use client';

import { useEffect, useState } from 'react';
import { ImagePlus, Sparkles, Upload } from 'lucide-react';
import { deleteShopMedia, listShopMedia, suggestShopMediaTags, updateShopMedia, uploadShopMedia, type ShopMedia } from '../api';
import { ChannelLogo } from './ChannelLogo';
import { Dialog } from './Dialog';
import { message, useLoad } from './lib';
import { useSession } from './Shell';
import { Empty, Field, Problem } from './ui';

const MAX_TAGS = 8; // same cap as the backend (schemas/shop_media.py)
const MAX_SIDE = 1600;

// Phone photos are often over the 5 MB upload limit: scale down to MAX_SIDE and re-encode as JPEG.
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1_500_000) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // transparent PNG areas would turn black in a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file; // the browser can't read it (e.g. HEIC): let the server say why
  }
}

const cleanTag = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim().replace(/^#+/, '').trim().slice(0, 30);

const FIRST = 9;
const toTags = (text: string) => [...new Set(text.split(',').map(cleanTag).filter(Boolean))].slice(0, MAX_TAGS);

/** Name, tags and stock of one image. A fresh upload asks the AI for a name and tags by itself. */
function PhotoForm({ photo, next, onSaved, onDeleted }: { photo: ShopMedia; next: boolean; onSaved: (p: ShopMedia) => void; onDeleted: () => void }) {
  const { canManage } = useSession();
  const [title, setTitle] = useState(photo.title ?? '');
  const [tags, setTags] = useState(photo.tags.join(', '));
  const [soldOut, setSoldOut] = useState(!photo.in_stock);
  const [ai, setAi] = useState<'idle' | 'looking' | string>('idle');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Adds to what is written, never replaces it.
  const suggest = () => {
    setAi('looking');
    suggestShopMediaTags(photo.id).then((s) => {
      setTitle((t) => t || s.title || '');
      setTags((t) => toTags(`${t},${s.tags.join(',')}`).join(', '));
      setAi('idle');
    }).catch((e) => setAi(message(e)));
  };
  useEffect(() => { if (canManage && photo.source === 'upload' && !photo.title && !photo.tags.length) suggest(); }, []);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await job(); } catch (e) { setError(message(e)); setBusy(false); }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(async () => onSaved(await updateShopMedia(photo.id, { title: title.trim(), tags: toTags(tags), in_stock: !soldOut }))); }}>
      <img src={photo.url} alt="" referrerPolicy="no-referrer" className="mx-auto h-48 rounded-2xl border object-contain" />
      <Field label="Name"><input maxLength={255} className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Tags" hint={`Separate with commas, up to ${MAX_TAGS}. Use the words customers type.`}><input className="input" placeholder="red, kurtha, cotton" value={tags} onChange={(e) => setTags(e.target.value)} /></Field>
      {canManage && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold text-accent transition hover:bg-tint disabled:opacity-60" disabled={ai === 'looking'} onClick={suggest}><Sparkles size={13} className={ai === 'looking' ? 'animate-pulse' : ''} />{ai === 'looking' ? 'Looking at the image…' : 'Suggest with AI'}</button>
          <span role="status">{ai !== 'idle' && ai !== 'looking' && ai}</span>
        </div>
      )}
      <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent" checked={soldOut} onChange={(e) => setSoldOut(e.target.checked)} />Sold out</label>
      {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
      <div className="flex justify-between gap-2">
        {photo.source === 'upload' && canManage ? <button type="button" disabled={busy} className="btn text-bad" onClick={() => confirm('Delete this image? The bot stops sending it.') && run(async () => { await deleteShopMedia(photo.id); onDeleted(); })}>Delete</button>
          : <span className="self-center text-xs text-muted">{photo.source === 'instagram' && 'From your Instagram posts'}</span>}
        <button className="btn btn-primary disabled:opacity-50" disabled={busy}>{next ? 'Save and next' : 'Save'}</button>
      </div>
    </form>
  );
}

/** The shop's first images, with stock one tap away. Uploads are then named and tagged one after another. */
export function Photos() {
  const { canManage } = useSession();
  const { data, setData, error: loadError, load } = useLoad(listShopMedia);
  const photos = data ?? [];
  const [all, setAll] = useState(false);
  const [queue, setQueue] = useState<string[]>([]); // ids still to edit
  const [errors, setErrors] = useState<string[]>([]);
  const [uploading, setUploading] = useState('');
  const [busy, setBusy] = useState('');
  const photo = photos.find((p) => p.id === queue[0]);
  const replace = (p: ShopMedia) => setData((d) => d!.map((x) => (x.id === p.id ? p : x)));

  async function upload(files: File[]) {
    if (!files.length) return;
    setErrors([]);
    const added: string[] = [];
    for (const [i, file] of files.entries()) {
      setUploading(`${i + 1} / ${files.length}`);
      try {
        const p = await uploadShopMedia(await shrink(file), '');
        added.push(p.id);
        setData((d) => [p, ...(d ?? [])]);
      } catch (e) { setErrors((x) => [...x, `${file.name}: ${message(e)}`]); }
    }
    setUploading('');
    setQueue(added);
  }
  async function toggle(p: ShopMedia) {
    setBusy(p.id);
    setErrors([]);
    try { replace(await updateShopMedia(p.id, { in_stock: !p.in_stock })); } catch (e) { setErrors([message(e)]); }
    setBusy('');
  }

  const uploadButton = canManage && (
    <label className={`btn cursor-pointer px-3 focus-within:ring-4 focus-within:ring-tint ${uploading ? 'opacity-60' : ''}`}><Upload size={15} />{uploading || 'Upload'}
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!uploading} className="sr-only" onChange={(e) => { upload([...e.target.files!]); e.target.value = ''; }} />
    </label>
  );
  const alert = errors.length > 0 && <ul role="alert" className="mb-3 space-y-1 break-words text-sm font-semibold text-bad">{errors.map((e) => <li key={e}>{e}</li>)}</ul>;
  const tile = (p: ShopMedia) => {
    const name = p.title || 'No name';
    return (
      <li key={p.id} className="min-w-0 overflow-hidden rounded-xl border bg-inset">
        <button onClick={() => setQueue([p.id])} aria-label={`Edit ${name}`} title={`Edit name and tags${p.tags.length ? `: ${p.tags.join(', ')}` : ''}`} className="relative block aspect-[5/4] w-full overflow-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
          <img src={p.url} alt="" referrerPolicy="no-referrer" className={`size-full object-cover transition duration-300 hover:scale-105 ${p.in_stock ? '' : 'opacity-50 grayscale'}`} />
          {p.source === 'instagram' && <ChannelLogo channel="instagram" className="absolute right-1.5 top-1.5 size-4 rounded-full" />}
          {!p.in_stock && <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-[#b8251b] py-0.5 text-center text-xs font-bold text-white">SOLD OUT</span>}
        </button>
        <p className="truncate px-2 pt-1 text-xs font-medium" title={name}>{name}</p>
        <button onClick={() => toggle(p)} disabled={busy === p.id} aria-label={`Mark ${name} ${p.in_stock ? 'sold out' : 'back in stock'}`} className={`w-full px-1 py-1.5 text-xs font-semibold transition hover:bg-tint disabled:opacity-50 ${p.in_stock ? 'text-muted hover:text-bad' : 'text-good'}`}>{p.in_stock ? 'Sold out?' : 'Restock'}</button>
      </li>
    );
  };

  return (
    <>
      <section aria-labelledby="shop-images" className="card !rounded-3xl p-4 xl:sticky xl:top-4">
        <div className="mb-3 flex items-center gap-2">
          <h2 id="shop-images" className="flex-1 whitespace-nowrap font-bold">Shop images</h2>
          {photos.length > FIRST && <button className="btn px-3" onClick={() => setAll(true)}>All {photos.length}</button>}
          {uploadButton}
        </div>
        {alert}
        {loadError && <Problem text={loadError} onRetry={load} />}
        {data?.length === 0 && <Empty icon={ImagePlus} title="No images yet">Upload one, or connect Instagram.</Empty>}
        <ul className="grid grid-cols-3 gap-2 sm:max-xl:grid-cols-5">{data ? photos.slice(0, FIRST).map(tile) : !loadError && Array.from({ length: FIRST }, (_, i) => <li key={i} className="skeleton h-36" />)}</ul>
      </section>

      {all && (
        <Dialog wide title={`Shop images (${photos.length})`} onClose={() => setAll(false)}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-muted">When a customer asks about one of these, the bot sends the image whose name and tags match.</p>
            {uploadButton}
          </div>
          {alert}
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">{photos.map(tile)}</ul>
        </Dialog>
      )}

      {photo && (
        <Dialog key={photo.id} title={queue.length > 1 ? `Name and tags (${queue.length} left)` : 'Name and tags'} onClose={() => setQueue([])}>
          <PhotoForm photo={photo} next={queue.length > 1} onSaved={(p) => { replace(p); setQueue(queue.slice(1)); }} onDeleted={() => { setData(photos.filter((p) => p.id !== photo.id)); setQueue(queue.slice(1)); }} />
        </Dialog>
      )}
    </>
  );
}
