// Thin client for the FastAPI backend, reached through the /api/v1 rewrite.
// Auth is the httpOnly session cookie; the browser attaches it automatically.

// Session ended while a page is open (30-min cookie ran out, user removed or deactivated): every call
// starts failing 401 and the polls fail silently. One watcher on fetch covers all ~60 calls in this file.
// A 401 alone is not proof: a tenant-less super admin gets 401 from tenant routes with a good session,
// so /auth/me decides. Dead session -> clear the cookie (else middleware bounces /login back) -> /login.
const PUBLIC_PAGES = ['/login', '/verify', '/new-theme'];
if (typeof window !== 'undefined' && !(window as { nsFetchWatched?: boolean }).nsFetchWatched) {
  (window as { nsFetchWatched?: boolean }).nsFetchWatched = true;
  const realFetch = window.fetch.bind(window);
  let checking: Promise<void> | null = null; // the 5s polls fail together: check once
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await realFetch(input, init);
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (res.status === 401 && url.includes('/api/v1/') && !PUBLIC_PAGES.includes(window.location.pathname)) {
      checking ??= realFetch('/api/v1/auth/me')
        .then(async (me) => {
          if (me.status !== 401) return;
          await realFetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined);
          window.location.replace('/login');
        })
        .catch(() => undefined) // offline: try again on the next 401
        .finally(() => { checking = null; });
    }
    return res;
  };
}

export async function login(email: string, password: string): Promise<void> {
  const res = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ username: email, password }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? 'Login failed');
}

async function post(path: string, body: unknown, fallback: string): Promise<void> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.ok) return;
  const detail = (await res.json().catch(() => null))?.detail;
  throw new Error(typeof detail === 'string' ? detail : fallback); // 422 detail is an array
}

export const register = (b: { name: string; business_name: string; email: string; password: string }) =>
  post('/api/v1/auth/register', b, 'Sign up failed');

export const resendVerification = (email: string) =>
  post('/api/v1/auth/resend-verification', { email }, 'Could not resend email');

// Sets the session cookie on success.
export const verifyEmail = (token: string) => post('/api/v1/auth/verify-email', { token }, 'Confirmation failed');

// An owner who signed up with Instagram adds an email and password to the same account; the emailed link confirms it.
export const addOwnerEmail = (b: { email: string; password: string }) =>
  sendJson('POST', '/api/v1/auth/owner-email', b).then((r) => asJson<{ replaces_staff: boolean }>(r, 'Could not add this email'));

export const confirmOwnerEmail = (token: string) => post('/api/v1/auth/owner-email/confirm', { token }, 'Confirmation failed');

export async function logout(): Promise<void> {
  await fetch('/api/v1/auth/logout', { method: 'POST' });
}

export interface Tenant {
  id: string;
  name: string;
  owner_name: string | null;
  owner_phone: string | null;
  ai_auto_reply: boolean; // is the bot answering customers
}

// The owner's mobile number, for setting up the account and calling back (owners/admins only).
export const saveOwnerPhone = (owner_phone: string) =>
  sendJson('PATCH', '/api/v1/tenants/me', { owner_phone }).then((r) => asJson<Tenant>(r, 'Could not save the number'));

export async function getMyTenant(): Promise<Tenant> {
  const res = await fetch('/api/v1/tenants/me');
  if (!res.ok) throw new Error('Not authenticated');
  return res.json();
}

export const INSTAGRAM_LOGIN_URL = '/api/v1/social-accounts/instagram/login';
export const FACEBOOK_LOGIN_URL = '/api/v1/social-accounts/facebook/login';

export interface AiReply {
  answer: string;
  confidence: number;
  intent: string;
  needsHuman: boolean;
  humanReason?: string;
  entities?: Array<{ type: string; value: string }>;
  sources?: string[];
}

// ponytail: backend endpoint lands with the LLM layer (M4); until then this 404s.
export async function askAi(body: {
  query: string;
  channel?: string;
  confidenceThreshold: number;
}): Promise<AiReply> {
  const res = await fetch('/api/v1/ai/reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('AI reply failed');
  return res.json();
}

// ---- Inbox (real Instagram DMs + WhatsApp messages via the backend webhook) ----
import type { ChannelType, ChatMessage, ConversationThread } from './types';

interface ConversationDto {
  id: string;
  channel: ChannelType;
  status: string;
  mode: string;
  needs_attention: boolean; // an open handover to a person that nobody has answered yet
  last_message_at: string | null;
  customer_id: string;
  customer_name: string | null;
  customer_username: string | null;
  lead_phone: string | null; // the number the customer gave in chat (a sales lead exists)
  lead_order: LeadOrder | null; // the order the bot collected, if any
  lead_status: LeadStatus | null;
  campaign_name: string | null; // the campaign their ad is mapped to
  ad_title: string | null; // the ad / ref they came from, mapped or not
  ad_kind: 'ad' | 'ref' | null;
  ad_code: string | null; // the reference code itself: Meta's ad id, or the ref code
}

interface MessageDto {
  id: string;
  sender_type: 'customer' | 'ai' | 'agent' | 'system';
  message_type: string;
  content: string | null;
  media_url: string | null;
  ai_generated: boolean;
  created_at: string;
  sender_name: string | null;
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** "Today", "Yesterday", "Fri, Dec 4", or "Fri, Dec 4, 2025" for another year; '' without a time. */
export function dayLabel(iso: string | undefined, now = Date.now()): string {
  if (!iso) return '';
  const d = new Date(iso);
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const year = d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year });
}

const toChatMessage = (m: MessageDto): ChatMessage => ({
  id: m.id,
  sender: m.sender_type === 'customer' ? 'customer' : m.sender_type === 'ai' ? 'ai' : 'human',
  text: m.content ?? '',
  mediaUrl: m.media_url ?? undefined,
  mediaType: m.message_type,
  timestamp: fmtTime(m.created_at),
  createdAt: m.created_at,
  senderName: m.sender_name ?? undefined,
});

// Meta only lets a business reply within 24h of the customer's last message (Instagram, WhatsApp, Messenger).
export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Age of the customer's last message in ms; null when there is none (or it has no real timestamp). */
export function customerMessageAgeMs(messages: ChatMessage[], now = Date.now()): number | null {
  const last = [...messages].reverse().find((m) => m.sender === 'customer' && m.createdAt);
  return last ? now - new Date(last.createdAt!).getTime() : null;
}

export function replyWindowClosed(messages: ChatMessage[], now = Date.now()): boolean {
  const age = customerMessageAgeMs(messages, now);
  return age !== null && age > REPLY_WINDOW_MS;
}

const toThread = (c: ConversationDto): ConversationThread => ({
  id: c.id,
  channel: c.channel,
  customerName: c.customer_name ?? c.customer_username ?? `Customer ${c.customer_id.slice(0, 4).toUpperCase()}`,
  // WhatsApp "usernames" are the customer's +phone — no @ in front of those.
  customerHandle: c.customer_username
    ? c.channel === 'whatsapp' ? c.customer_username : `@${c.customer_username}`
    : c.customer_id,
  lastSeen: c.last_message_at ? fmtTime(c.last_message_at) : '',
  lastMessageAt: c.last_message_at ?? '',
  status: c.needs_attention ? 'NEEDS_HUMAN' : 'AUTO_PILOT',
  leadPhone: c.lead_phone ?? undefined,
  leadOrder: c.lead_order ?? undefined,
  leadStatus: c.lead_status ?? undefined,
  campaignName: c.campaign_name ?? undefined,
  adTitle: c.ad_title ?? undefined,
  adKind: c.ad_kind ?? undefined,
  adCode: c.ad_code ?? undefined,
  messages: [],
});

// "Load older chats": the backend pulls older Instagram/Messenger threads from Meta in the background
// (50 per click, continuing where the last click stopped); the inbox poll shows them as they arrive.
export async function syncHistory(): Promise<{ started: number; already_running: number }> {
  const res = await fetch('/api/v1/conversations/sync-history', { method: 'POST' });
  if (res.status === 403) throw new Error('Only owners and admins can load older chats.');
  if (!res.ok) throw new Error(`Could not start loading older chats (${res.status})`);
  return res.json();
}

export async function listConversations(): Promise<ConversationThread[]> {
  const res = await fetch('/api/v1/conversations');
  if (!res.ok) throw new Error('Failed to load conversations');
  return ((await res.json()) as ConversationDto[]).map(toThread);
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const res = await fetch(`/api/v1/conversations/${conversationId}/messages`);
  if (!res.ok) throw new Error('Failed to load messages');
  return ((await res.json()) as MessageDto[]).map(toChatMessage);
}

// ---- Dashboard (GET /api/v1/dashboard) ----
export type ChannelCounts = Record<'whatsapp' | 'instagram' | 'facebook', number>;

export interface Dashboard {
  window_days: number;
  new_messages: ChannelCounts;
  top_queries: { text: string; count: number }[];
  messages_handled: ChannelCounts;
  handover: ChannelCounts;
}

export async function getDashboard(days = 1): Promise<Dashboard> {
  const res = await fetch(`/api/v1/dashboard?days=${days}`);
  if (!res.ok) throw new Error(`Failed to load dashboard (${res.status})`);
  return res.json();
}

// ---- Connected Instagram account(s) (GET /api/v1/social-accounts/instagram/profile) ----
export interface InstagramProfile {
  id: string; // Instagram user ID
  username: string | null;
  name: string | null;
  account_type: string | null;
  profile_picture_url: string | null;
  followers_count: number | null;
  follows_count: number | null;
  media_count: number | null;
  connected_at: string;
  live: boolean; // false: Instagram didn't answer, only the stored id/username are filled
}

export async function getInstagramProfiles(): Promise<InstagramProfile[]> {
  const res = await fetch('/api/v1/social-accounts/instagram/profile');
  if (!res.ok) throw new Error(`Failed to load profile (${res.status})`);
  return res.json();
}

// ---- Connected WhatsApp number(s) (GET /api/v1/social-accounts/whatsapp) ----
// Also the Channels PING: status CONNECTED, subscribed_apps non-empty, a recent last_webhook_at.
export interface WhatsAppAccount {
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  status: string | null; // CONNECTED = token + number can send
  quality_rating: string | null; // GREEN / YELLOW / RED
  waba_id: string | null; // known after the first webhook
  subscribed_apps: string[] | null; // null = unknown (no webhook seen yet)
  last_webhook_at: string | null;
  connected_at: string;
  live: boolean; // false: Meta didn't answer, only stored values are filled
}

export async function getWhatsAppAccounts(): Promise<WhatsAppAccount[]> {
  const res = await fetch('/api/v1/social-accounts/whatsapp');
  if (!res.ok) throw new Error(`Failed to load WhatsApp status (${res.status})`);
  return res.json();
}

// Channels → Connect: link a number (already shared with Sanchar as a partner) to this workspace.
export async function linkWhatsApp(phoneNumberId: string, wabaId: string): Promise<WhatsAppAccount> {
  const res = await fetch('/api/v1/social-accounts/whatsapp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone_number_id: phoneNumberId, waba_id: wabaId }),
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail;
    // 422 = pydantic validation (an array); anything else carries a readable string
    throw new Error(typeof detail === 'string' ? detail : 'Both IDs must be numbers from WhatsApp Manager.');
  }
  return res.json();
}

// Channels → Connect WhatsApp: Meta's Embedded Signup popup (Facebook JS SDK). The business picks its
// WhatsApp account + number there; the backend links every number on the accounts they granted.
export interface WhatsAppSignup { FB: any; configId: string }

let fbSdk: Promise<WhatsAppSignup> | null = null;

// Load ahead of the click (when Channels opens): a popup opened after an await gets blocked.
export const loadWhatsAppSignup = () =>
  (fbSdk ??= fetch('/api/v1/social-accounts/whatsapp/signup-config')
    .then((r) => asJson<{ app_id: string; config_id: string; api_version: string }>(r, 'WhatsApp sign-up is not set up'))
    .then(
      (cfg) =>
        new Promise<WhatsAppSignup>((resolve, reject) => {
          const w = window as any;
          w.fbAsyncInit = () => {
            w.FB.init({ appId: cfg.app_id, version: cfg.api_version, xfbml: false });
            resolve({ FB: w.FB, configId: cfg.config_id });
          };
          const s = document.createElement('script');
          s.src = 'https://connect.facebook.net/en_US/sdk.js';
          s.async = true;
          s.onerror = () => reject(new Error('Could not load Facebook sign-in (an ad blocker?).'));
          document.body.appendChild(s);
        }),
    )
    .catch((e) => {
      fbSdk = null; // let the next open try again
      throw e;
    }));

// Call straight from the click handler (the popup opens synchronously inside it).
// featureType adds Meta's coexistence step: the business scans a QR code in its WhatsApp Business app, and the app
// keeps working next to Sanchar. The popup tells us (postMessage) when that happened, so the backend never
// "registers" such a number.
export const connectWhatsApp = ({ FB, configId }: WhatsAppSignup) => {
  let coexistence = false;
  const onMessage = (e: MessageEvent) => {
    if (!/(^|\.)facebook\.com$/.test(new URL(e.origin).hostname)) return;
    try {
      const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      if (d?.type === 'WA_EMBEDDED_SIGNUP' && String(d.event).includes('BUSINESS_APP')) coexistence = true;
    } catch { /* not ours */ }
  };
  window.addEventListener('message', onMessage);
  return new Promise<string>((resolve, reject) =>
    FB.login(
      (res: any) => (res.authResponse?.code ? resolve(res.authResponse.code) : reject(new Error('WhatsApp sign-up was closed before it finished.'))),
      {
        config_id: configId,
        response_type: 'code',
        override_default_response_type: true,
        // v5 (Meta's current popup): the Business app / QR option is on by default; featureType stays for older sessions.
        extras: { setup: {}, version: 'v5', featureType: 'whatsapp_business_app_onboarding' },
      },
    ),
  )
    .then((code) => sendJson('POST', '/api/v1/social-accounts/whatsapp/signup', { code, coexistence }))
    .then((r) => asJson<WhatsAppAccount[]>(r, 'Could not connect WhatsApp'))
    .finally(() => window.removeEventListener('message', onMessage));
};

// ---- Connected Facebook Page(s) (GET /api/v1/social-accounts/facebook) ----
// Also the Channels PING: live = token works, subscribed_fields has "messages" = Meta delivers webhooks.
export interface FacebookPage {
  page_id: string;
  name: string | null;
  subscribed_fields: string[] | null; // null = unknown (Meta didn't answer)
  last_webhook_at: string | null;
  linked_instagram_id: string | null; // the Instagram account Meta links to this Page
  instagram_verified: boolean; // ...and it is connected to this same workspace
  connected_at: string;
  live: boolean; // false: Meta didn't answer, only stored values are filled
}

export async function getFacebookPages(): Promise<FacebookPage[]> {
  const res = await fetch('/api/v1/social-accounts/facebook');
  if (!res.ok) throw new Error(`Failed to load Facebook status (${res.status})`);
  return res.json();
}

// Channels → Disconnect: the Page's chats stay (read-only); connecting it again brings them back.
export const unlinkFacebook = async (pageId: string): Promise<void> => {
  const res = await fetch(`/api/v1/social-accounts/facebook/${pageId}`, { method: 'DELETE' });
  if (!res.ok) await asJson<unknown>(res, 'Could not disconnect the Page');
};

export const unlinkInstagram = async (igId: string): Promise<void> => {
  const res = await fetch(`/api/v1/social-accounts/instagram/${igId}`, { method: 'DELETE' });
  if (!res.ok) await asJson<unknown>(res, 'Could not disconnect the Instagram account');
};

export const unlinkWhatsApp = async (phoneNumberId: string): Promise<void> => {
  const res = await fetch(`/api/v1/social-accounts/whatsapp/${phoneNumberId}`, { method: 'DELETE' });
  if (!res.ok) await asJson<unknown>(res, 'Could not disconnect the WhatsApp number');
};

export async function sendReply(conversationId: string, text: string): Promise<ChatMessage> {
  const res = await fetch(`/api/v1/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? 'Send failed');
  return toChatMessage(await res.json());
}

// ---- Shop context: what the auto-reply bot answers from (/api/v1/knowledge) ----
// Topics are the owner's own (title + the answers), not fixed sections: a consultancy and a nail salon differ.
export interface KnowledgeTopic {
  id: string;
  title: string;
  content: string; // the answers the bot gives on this topic
  hint: string; // example text from the starter suggestion it was added from
}

export interface Knowledge {
  topics: KnowledgeTopic[];
  suggestions: Record<string, { title: string; hint: string }[]>; // business type -> starter topics
  ai_enabled: boolean;
  max_chars: number;
}

export const setKnowledgeAi = (enabled: boolean) =>
  sendJson('PUT', '/api/v1/knowledge/ai', { enabled }).then((r) => asJson<{ ai_enabled: boolean }>(r, 'Could not switch auto-reply'));

async function asJson<T>(res: Response, fallback: string): Promise<T> {
  if (res.ok) return res.json();
  const detail = (await res.json().catch(() => null))?.detail;
  if (typeof detail === 'string') throw new Error(detail);
  // No reason we can show (e.g. a proxy's HTML error page): at least say what the status means.
  if (res.status === 413) throw new Error('This file is too large for the server. Use a smaller image (under 5 MB).');
  throw new Error(`${fallback} (error ${res.status}).`);
}

const sendJson = (method: string, path: string, body: unknown) =>
  fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const getKnowledge = () => fetch('/api/v1/knowledge').then((r) => asJson<Knowledge>(r, 'Could not load shop info'));

export const addKnowledgeTopic = (title: string, hint = '') =>
  sendJson('POST', '/api/v1/knowledge', { title, hint }).then((r) => asJson<KnowledgeTopic>(r, 'Could not add the topic'));

export const saveKnowledgeTopic = (id: string, title: string, content: string) =>
  sendJson('PUT', `/api/v1/knowledge/${id}`, { title, content }).then((r) => asJson<KnowledgeTopic>(r, 'Save failed'));

export const deleteKnowledgeTopic = async (id: string): Promise<void> => {
  const res = await fetch(`/api/v1/knowledge/${id}`, { method: 'DELETE' });
  if (!res.ok) await asJson<unknown>(res, 'Could not delete the topic');
};

export const testBot = (message: string) =>
  sendJson('POST', '/api/v1/knowledge/test', { message }).then((r) =>
    asJson<{ reply: string }>(r, 'Test failed')
  );

// ---- "We are closed" switch: the bot takes no orders and answers them with the owner's message ----
export interface CloseConditions {
  closed: boolean;
  message: string | null; // what the bot tells customers right now (null while open)
  custom_message: string | null; // the owner's last message, offered again next time
  until: string | null; // ISO time; null while closed = until reopened
  set_at: string | null;
}

export const getCloseConditions = () => fetch('/api/v1/tenants/me/close-conditions').then((r) => asJson<CloseConditions>(r, 'Could not load shop status'));

export const closeShop = (b: { message: string | null; for_today?: boolean; until?: string | null }) =>
  sendJson('PUT', '/api/v1/tenants/me/close-conditions', b).then((r) => asJson<CloseConditions>(r, 'Could not close the shop'));

export const reopenShop = () =>
  fetch('/api/v1/tenants/me/close-conditions', { method: 'DELETE' }).then((r) => asJson<CloseConditions>(r, 'Could not reopen the shop'));

// ---- Platform super admin (/api/v1/admin, role super_admin) ----
export const getMe = () =>
  fetch('/api/v1/auth/me').then((r) =>
    asJson<{ name: string; email: string; needs_email: boolean; roles: string[]; tenant_name: string | null }>(r, 'Not authenticated')
  );

// ---- Staff of the caller's tenant (/api/v1/users, owner/admin only) ----
export interface Staff {
  id: string;
  name: string;
  email: string;
  roles: string[];
  status: string;
  verified: boolean;
}

/** Instagram never tells us an email: until the owner adds one, the account holds a made-up address. */
export const loginOf = (s: Staff) => (s.email.endsWith('@instagram.local') ? 'Logs in with Instagram' : s.email);

export const listStaff = () => fetch('/api/v1/users').then((r) => asJson<Staff[]>(r, 'Could not load staff'));

/** The server refuses these too, with the same words. */
export const PLUS_EMAIL = 'Staff invite mail must not contain + in it.';

export const addStaff = (b: { name: string; email: string; password: string; role: 'admin' | 'agent' }) =>
  sendJson('POST', '/api/v1/users', b).then((r) => asJson<Staff>(r, 'Could not add staff'));

export const removeStaff = (id: string) =>
  fetch(`/api/v1/users/${id}`, { method: 'DELETE' }).then(async (r) => {
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? 'Could not remove staff');
  });

export const setStaffStatus = (id: string, status: 'active' | 'inactive') =>
  sendJson('PATCH', `/api/v1/users/${id}`, { status }).then((r) => asJson<Staff>(r, 'Could not update staff'));

export interface AdminTenant {
  id: string;
  name: string;
  owner_name: string | null;
  status: string;
  ai_auto_reply: boolean;
  has_knowledge: boolean;
  channels: string[];
  customers: number;
  conversations: number;
  open_handovers: number;
  messages: number;
  ai_replies: number;
  last_message_at: string | null;
  created_at: string;
  funnel_key: string | null; // null = the funnel named by business_type, else the built-in order steps
  business_type: string | null;
  paid: boolean;
  daily_ai_limit: number | null; // AI replies per Nepal day; null = no limit
  ai_today: number;
}

// ---- Conversation funnels: how a tenant's bot leads a chat to an order (backend services/funnels.py) ----
export interface FunnelField { key: string; label: string; required: boolean; max: number }
export interface FunnelDraft {
  key: string;
  name: string;
  label: string;
  steps: string; // prompt text; {label} and {summary_label} mark where the labels go
  fields: FunnelField[];
  triggers: string[]; // save_order, notify, website_post
  // [{type: 'opening_hours', message: '... {opens} ...'}] and behaviour rules {type: 'rule', name, when, ...} (from the .md file)
  checks: { type: string; message?: string; name?: string; when?: string; [k: string]: unknown }[];
}
export interface Funnel extends FunnelDraft { id: string; version: number; active: boolean; created_at: string }

export const adminListFunnels = () => fetch('/api/v1/admin/funnels').then((r) => asJson<Funnel[]>(r, 'Could not load funnels'));

// Saving adds a new version of the key and makes it live for every tenant on it.
export const adminSaveFunnel = (f: FunnelDraft) =>
  sendJson('POST', '/api/v1/admin/funnels', f).then((r) => asJson<Funnel>(r, 'Could not save the funnel'));

// A funnel as one .md file (backend services/funnel_md.py): settings and behaviour rules on top, steps below.
// Reading one checks it the way saving does (its rules' examples run); it is saved from the editor.
export const adminFunnelToMd = (f: FunnelDraft) =>
  sendJson('POST', '/api/v1/admin/funnels/to-md', f).then((r) => asJson<{ markdown: string }>(r, 'Could not make the .md file'));

export const adminFunnelFromMd = (markdown: string) =>
  sendJson('POST', '/api/v1/admin/funnels/from-md', { markdown }).then((r) => asJson<FunnelDraft>(r, 'Not a funnel .md file'));

export const adminActivateFunnel = (key: string, version: number) =>
  sendJson('POST', `/api/v1/admin/funnels/${key}/activate/${version}`, {}).then((r) => asJson<Funnel>(r, 'Could not activate'));

export const adminSetTenantPaid = (id: string, paid: boolean) =>
  sendJson('PATCH', `/api/v1/admin/tenants/${id}/paid`, { paid }).then((r) => asJson<unknown>(r, 'Could not change paid status'));
export const adminSetTenantLimit = (id: string, daily_ai_limit: number | null) =>
  sendJson('PATCH', `/api/v1/admin/tenants/${id}/limit`, { daily_ai_limit }).then((r) => asJson<unknown>(r, 'Could not set the limit'));

// Today's AI replies against the tenant's daily limit (daily_limit null = none), and who to ask for more credit.
export interface Usage { paid: boolean; daily_limit: number | null; used_today: number; resets_at: string; contact_phone: string; contact_email: string }
export const getUsage = () => fetch('/api/v1/tenants/me/usage').then((r) => asJson<Usage>(r, 'Could not load usage'));

// Pay for a plan with connectIPS: the browser posts `fields` to `url` and leaves for the bank (owners/admins only).
export const startConnectIps = (plan: 'starter' | 'pro') =>
  sendJson('POST', '/api/v1/payments/connectips', { plan }).then((r) =>
    asJson<{ url: string; fields: Record<string, string> }>(r, 'Could not start the payment'));

export const adminSetTenantFunnel = (id: string, funnel_key: string | null) =>
  sendJson('PATCH', `/api/v1/admin/tenants/${id}/funnel`, { funnel_key }).then((r) => asJson<unknown>(r, 'Could not set the funnel'));

// What a tenant's bot would reply under an unsaved draft. Nothing is sent or saved.
export const adminTryFunnel = (tenant_id: string, message: string, history: [string, string][], draft: FunnelDraft) =>
  sendJson('POST', '/api/v1/admin/funnels/try', { tenant_id, message, history, draft }).then((r) =>
    asJson<{ reply: string; funnel: string }>(r, 'Could not try the funnel')
  );

export const adminListTenants = () => fetch('/api/v1/admin/tenants').then((r) => asJson<AdminTenant[]>(r, 'Could not load tenants'));

export const adminSetTenantAi = (id: string, enabled: boolean) =>
  sendJson('PATCH', `/api/v1/admin/tenants/${id}/ai`, { enabled }).then((r) => asJson<unknown>(r, 'Could not change the AI setting'));

// ---- Shop media: Instagram posts + uploaded images admins can send, with a sold-out flag (/api/v1/shop-media) ----
export interface ShopMedia {
  id: string;
  source: 'instagram' | 'upload';
  url: string;
  media_type: string; // IMAGE | CAROUSEL_ALBUM | VIDEO (a reel/video shows its thumbnail)
  title: string | null;
  tags: string[]; // lowercase words the admin confirmed (type, colour, finish, brand)
  caption: string | null;
  permalink: string | null;
  ig_media_id: string | null; // the Instagram post id (imported posts, and photos posted from Sanchar)
  fb_post_id: string | null; // set once posted to a Facebook Page from Sanchar
  fb_permalink: string | null;
  in_stock: boolean;
  campaign_id: string | null; // the campaign this photo is sent with
  sort_order: number;
}

// dataTransfer type used when a Shop Photos thumbnail is dragged onto the reply box.
export const MEDIA_DRAG_TYPE = 'application/x-sanchar-media';

export const listShopMedia = () => fetch('/api/v1/shop-media').then((r) => asJson<ShopMedia[]>(r, 'Could not load images'));

export const uploadShopMedia = (file: File, title: string) => {
  const form = new FormData();
  form.append('file', file);
  form.append('title', title);
  return fetch('/api/v1/shop-media', { method: 'POST', body: form }).then((r) => asJson<ShopMedia>(r, 'Upload failed'));
};

// Where a photo can be posted: an Instagram account connected directly, or one linked to a connected Facebook Page.
export interface InstagramTarget {
  account_id: string;
  username: string | null;
  page_name: string | null; // set when it is reached through a Facebook Page
}

export const listInstagramTargets = () =>
  fetch('/api/v1/shop-media/instagram-targets').then((r) => asJson<InstagramTarget[]>(r, 'Could not load Instagram accounts'));

export interface FacebookTarget {
  account_id: string;
  page_name: string | null;
}

export const listFacebookTargets = () =>
  fetch('/api/v1/shop-media/facebook-targets').then((r) => asJson<FacebookTarget[]>(r, 'Could not load Facebook Pages'));

export const postToFacebook = (id: string, caption: string, accountId: string) =>
  sendJson('POST', `/api/v1/shop-media/${id}/facebook`, { caption, account_id: accountId }).then((r) => asJson<ShopMedia>(r, 'Could not post to Facebook'));

// Posts an uploaded photo to the shop's Instagram feed; the photo then carries the post id and link.
export const postToInstagram = (id: string, caption: string, accountId?: string) =>
  sendJson('POST', `/api/v1/shop-media/${id}/post`, { caption, account_id: accountId }).then((r) => asJson<ShopMedia>(r, 'Could not post to Instagram'));

export const updateShopMedia = (
  id: string,
  patch: { title?: string; tags?: string[]; in_stock?: boolean; campaign_id?: string | null; sort_order?: number }
) =>
  sendJson('PATCH', `/api/v1/shop-media/${id}`, patch).then((r) => asJson<ShopMedia>(r, 'Update failed'));

// The vision model's guess of a name + tags for one photo. Saves nothing: confirm with updateShopMedia.
export const suggestShopMediaTags = (id: string) =>
  sendJson('POST', `/api/v1/shop-media/${id}/suggest`, {}).then((r) =>
    asJson<{ title: string | null; tags: string[] }>(r, 'AI could not tag this photo')
  );

export const deleteShopMedia = async (id: string): Promise<void> => {
  const res = await fetch(`/api/v1/shop-media/${id}`, { method: 'DELETE' });
  if (!res.ok) await asJson<unknown>(res, 'Delete failed');
};

// Sends one shop image to the customer of this conversation (Instagram only for now).
export const sendShopMedia = (conversationId: string, mediaId: string) =>
  sendJson('POST', `/api/v1/conversations/${conversationId}/media`, { media_id: mediaId }).then(async (r) =>
    toChatMessage(await asJson<MessageDto>(r, 'Could not send the image'))
  );

// ---- Orders: every customer who gave a phone number, with the order the bot collected (if any) ----
export type LeadStatus = 'new' | 'confirmed' | 'cancelled';

export interface LeadOrder {
  name: string;
  phone: string;
  address: string;
  items: string;
}

export interface Lead {
  id: string;
  status: LeadStatus;
  phone: string;
  channel: ChannelType;
  customer_name: string | null; // chat profile name; the name they gave is in `order`
  conversation_id: string | null;
  order: LeadOrder | null;
  kitchen: KitchenSent | null; // set once this order is in the business's own order system
  kitchen_error: string | null; // the last automatic send that failed
  updated_at: string;
}

export const listLeads = (status?: LeadStatus) =>
  fetch(`/api/v1/leads${status ? `?status=${status}` : ''}`).then((r) => asJson<Lead[]>(r, 'Could not load orders'));

export const setLeadStatus = (id: string, status: LeadStatus) =>
  sendJson('PATCH', `/api/v1/leads/${id}`, { status }).then((r) => asJson<Lead>(r, 'Could not update the order'));

// ---- Kitchen: the business's own online-order system (its website checkout) that orders are sent into ----
export interface KitchenSettings {
  configured: boolean;
  base_url: string | null;
  email: string | null;
  send_enabled: boolean; // off: staff only see what would be sent, nothing reaches the kitchen
  auto_send: boolean; // send the moment the customer confirms, when everything matched
  synced_at: string | null;
  item_count: number;
  location_count: number;
}

export interface KitchenSent {
  kitchen_order_id: number | string | null;
  total: number;
  area: string;
  lines: [string, number, number][]; // name, quantity, price
  at: string;
}

export interface KitchenLine {
  text?: string | null; // the order line as the bot wrote it
  product_id: string | null; // null: matched nothing, pick it
  quantity: number;
}

export interface KitchenPlan {
  lines: KitchenLine[];
  location: string | null; // an area, 'Pick up', or null (pick it)
  send_enabled: boolean;
  sent: KitchenSent | null;
  error: string | null;
  body: unknown | null; // exactly what would be posted
}

export interface KitchenCatalog {
  items: { id: string; name: string; price: number; category: string }[];
  areas: { address: string; rate: number }[];
}

export const KITCHEN_PICKUP = 'Pick up';

export const getKitchen = () => fetch('/api/v1/kitchen').then((r) => asJson<KitchenSettings>(r, 'Could not load the order system'));

export const saveKitchen = (body: { base_url: string; email: string | null; send_enabled: boolean; auto_send: boolean }) =>
  sendJson('PUT', '/api/v1/kitchen', body).then((r) => asJson<KitchenSettings>(r, 'Could not save the order system'));

export const syncKitchen = () =>
  fetch('/api/v1/kitchen/sync', { method: 'POST' }).then((r) => asJson<KitchenSettings>(r, 'Could not read the menu'));

export const getKitchenCatalog = () =>
  fetch('/api/v1/kitchen/catalog').then((r) => asJson<KitchenCatalog>(r, 'Could not load the menu'));

export const getKitchenPlan = (leadId: string) =>
  fetch(`/api/v1/kitchen/orders/${leadId}`).then((r) => asJson<KitchenPlan>(r, 'Could not match the order'));

export const sendToKitchen = (leadId: string, lines: { product_id: string; quantity: number }[], location: string) =>
  sendJson('POST', `/api/v1/kitchen/orders/${leadId}`, { lines, location }).then((r) =>
    asJson<KitchenPlan>(r, 'Could not send the order')
  );

// ---- Confirmed orders also sent as JSON to the business's own API (backend services/json_post.py) ----
// Separate from the website ordering (kitchen): a business uses either, or both.
export interface JsonPost {
  url: string | null;
  enabled: boolean;
  secret: string | null; // checks the X-Sanchar-Signature header (HMAC-SHA256 of the body) on the business's side
}
export interface JsonPostResult { status: 'sent' | 'failed'; attempts: number; at: string; code?: number; error?: string }

export const getJsonPost = () => fetch('/api/v1/tenants/me/json-post').then((r) => asJson<JsonPost>(r, 'Could not load your API settings'));

export const saveJsonPost = (b: { url: string | null; enabled: boolean }) =>
  sendJson('PUT', '/api/v1/tenants/me/json-post', b).then((r) => asJson<JsonPost>(r, 'Could not save your API settings'));

export const newJsonPostSecret = () =>
  sendJson('POST', '/api/v1/tenants/me/json-post/new-secret', {}).then((r) => asJson<JsonPost>(r, 'Could not make a new secret'));

export const testJsonPost = () =>
  sendJson('POST', '/api/v1/tenants/me/json-post/test', {}).then((r) => asJson<JsonPostResult>(r, 'Test failed'));
