import type { FacebookPage, WhatsAppAccount } from '../api';

// Tenants share their WhatsApp account with this business (Hachuwa market) as a partner.
export const SANCHAR_PARTNER_BUSINESS_ID = '3977606022464196';
// No business_id in these: Meta opens the business the tenant is logged into (or asks which).
export const META_WA_ACCOUNTS_URL = 'https://business.facebook.com/latest/settings/whatsapp_account';
export const META_WA_MANAGER_NUMBERS_URL = 'https://business.facebook.com/wa/manage/phone-numbers/';

const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

// The three real checks behind PING: can the number send, will Meta deliver webhooks, did it.
export const waChecks = (a: WhatsAppAccount) => [
  {
    ok: a.status === 'CONNECTED',
    label: 'Number & token',
    detail: a.live ? `status ${a.status ?? 'unknown'}` : "Meta didn't answer (token revoked?)",
  },
  {
    ok: !!a.subscribed_apps?.length,
    label: 'Webhook subscription',
    detail:
      a.subscribed_apps === null
        ? 'unknown until the first webhook arrives'
        : a.subscribed_apps.join(', ') || 'no app subscribed — Meta will not deliver',
  },
  {
    ok: !!a.last_webhook_at,
    label: 'Last webhook received',
    detail: a.last_webhook_at ? ago(a.last_webhook_at) : 'never',
  },
];

// Same three checks for a Messenger Page: token works, Meta will deliver "messages", Meta did.
export const fbChecks = (p: FacebookPage) => [
  {
    ok: p.live,
    label: 'Page & token',
    detail: p.live ? 'token accepted by Meta' : "Meta didn't answer (token revoked?)",
  },
  {
    ok: !!p.subscribed_fields?.includes('messages'),
    label: 'Webhook subscription',
    detail:
      p.subscribed_fields === null
        ? 'unknown'
        : p.subscribed_fields.join(', ') || 'no fields subscribed — Meta will not deliver',
  },
  {
    ok: !!p.last_webhook_at,
    label: 'Last webhook received',
    detail: p.last_webhook_at ? ago(p.last_webhook_at) : 'never',
  },
];

export type ChannelNotice = { ok: boolean; text: string };

// The backend sends the browser back from Facebook's consent screen with ?fb_connected=N or ?fb_error=code.
export const facebookNotice = (q: URLSearchParams): ChannelNotice | null => {
  const n = q.get('fb_connected');
  if (n) return { ok: true, text: `Facebook connected: ${n} Page${n === '1' ? '' : 's'} linked.` };
  const e = q.get('fb_error');
  if (!e) return null;
  const why: Record<string, string> = {
    access_denied: 'You cancelled the Facebook connection.',
    no_pages_linked:
      "Facebook gave Sanchar no Page for this login. In Facebook's window, tick the Page you want. The account must have " +
      'full control of that Page itself: a Page that only belongs to a Business portfolio may not be listed.',
    invalid_session: 'Your Sanchar session ended. Log in again, then click Connect Facebook.',
    login_required: 'Log in to Sanchar first, then click Connect Facebook.',
    token_exchange_failed: 'Facebook did not accept the login. Try Connect Facebook again.',
    invalid_state: 'The connection link expired. Click Connect Facebook again.',
    invalid_request: 'Facebook sent an incomplete answer. Click Connect Facebook again.',
  };
  return { ok: false, text: why[e] ?? `Facebook connection failed (${e}).` };
};
