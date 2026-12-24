import { useEffect, useState } from 'react';
import type { ChannelType, ConversationThread } from '../types';

export const CHANNEL: Record<ChannelType, string> = { instagram: 'Instagram', whatsapp: 'WhatsApp', facebook: 'Messenger' };
export const CHANNELS = Object.keys(CHANNEL) as ChannelType[];

/** @name or number. Messenger customers have neither, only our long internal id: its start is enough to tell two apart. */
export const handleOf = (c: ConversationThread) => c.customerHandle?.replace(/^([0-9a-f]{8})-[0-9a-f-]{27}$/, 'ID $1') ?? '';

/** The reason in words. Meta's refusals arrive as {"error":{"message":"…"}}, passed on as they are by the API. */
export function message(e: unknown): string {
  const text = e instanceof Error ? e.message : 'Something went wrong';
  try { return JSON.parse(text).error.message ?? text; } catch { return text; }
}

/** Loads once when the page opens. data stays null until the first answer. */
export function useLoad<T>(fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = () => {
    setError('');
    return fetcher().then(setData).catch((e) => setError(message(e)));
  };
  useEffect(() => { load(); }, []);
  return { data, setData, error, load };
}

/** Call before leaving for Facebook, Instagram or connectIPS: middleware.ts then sends the return trip to /new. */
export const comeBackHere = () => { document.cookie = 'ns_new=1; path=/; max-age=1800; samesite=lax'; };

/** What the return trip said (?fb_connected=…), once: the address is tidied so a refresh does not repeat it. */
export function takeQuery() {
  const q = new URLSearchParams(window.location.search);
  if (q.size) window.history.replaceState(null, '', window.location.pathname);
  return q;
}
