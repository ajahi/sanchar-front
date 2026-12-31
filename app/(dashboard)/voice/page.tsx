'use client';

import { useEffect, useState } from 'react';
import { AudioLines, Download } from 'lucide-react';
import { makeVoice } from '@/src/api';
import { message } from '@/src/dashboard/lib';
import { AdminsOnly } from '@/src/dashboard/Shell';
import { Field, Page, PageHeader, Problem } from '@/src/dashboard/ui';

const MAX = 1000; // the API's limit

/** Text in, MP3 out. Nothing is sent to customers. */
function VoiceView() {
  const [text, setText] = useState('');
  const [audio, setAudio] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio); }, [audio]);

  const length = text.trim().length;
  async function make(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setAudio('');
    try { setAudio(URL.createObjectURL(await makeVoice(text.trim()))); } catch (err) { setError(message(err)); }
    setBusy(false);
  }

  return (
    <Page>
      <PageHeader title="Voice" sub="Turn text into spoken audio. Only you hear it: nothing is sent to customers." />
      {error && <Problem text={error} />}
      <form onSubmit={make} className="card max-w-3xl space-y-4 p-6">
        <Field label="Text to read aloud" hint="For Nepali, write in नेपाली letters. Roman Nepali may be mispronounced.">
          <textarea required rows={6} className="input field-sizing-content" placeholder="नमस्ते! हाम्रो नयाँ कलेक्सन आइसक्यो।" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div className="flex items-center justify-between gap-4">
          <span className={`text-xs ${length > MAX ? 'font-semibold text-bad' : 'text-muted'}`}>{length.toLocaleString('en-IN')} / {MAX.toLocaleString('en-IN')}</span>
          <button className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-40" disabled={busy || !length || length > MAX}><AudioLines size={16} />{busy ? 'Making audio…' : 'Make audio'}</button>
        </div>
        {audio && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-inset p-3">
            <audio src={audio} controls autoPlay aria-label="Your audio" className="min-w-0 flex-1" />
            <a href={audio} download="sanchar-voice.mp3" className="btn"><Download size={15} />Download</a>
          </div>
        )}
      </form>
    </Page>
  );
}

export default function Voice() {
  return <AdminsOnly><VoiceView /></AdminsOnly>;
}
