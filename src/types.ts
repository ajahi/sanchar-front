import type { LeadOrder, LeadStatus } from './api';

export type PlatformChannel = 'facebook' | 'instagram' | 'whatsapp';
export type ChannelType = PlatformChannel;

export type MessageStatus = 'AI_HANDLED' | 'AUTO_PILOT' | 'NEEDS_HUMAN' | 'RESOLVED';
export type ThreadStatus = MessageStatus;

export type LanguageCode = 'ne_roman' | 'ne_devanagari' | 'en' | 'Romanized Nepali' | 'Nepali' | 'English' | string;

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'ai' | 'human';
  text: string;
  timestamp: string;
  createdAt?: string; // ISO time from the backend; absent on simulated messages
  mediaUrl?: string;
  mediaType?: string; // backend message_type: image | video | audio | share | story_mention | ig_reel | file …
  confidence?: number;
  source?: string;
  intent?: string;
  needsHumanAlert?: boolean;
  senderName?: string; // staff member who sent a human reply
}

export interface ConversationThread {
  id: string;
  channel: PlatformChannel;
  customerName?: string;
  senderName?: string;
  customerHandle?: string;
  senderHandle?: string;
  customerCity?: string;
  leadPhone?: string; // number the customer shared in chat: green card on the left, shown on the right
  leadOrder?: LeadOrder; // the order the bot collected (name, phone, address, items)
  leadStatus?: LeadStatus;
  campaignName?: string; // campaign their ad is mapped to
  adTitle?: string; // the ad / ref they came from
  adKind?: 'ad' | 'ref';
  adCode?: string; // the reference code itself (Meta's ad id, or the ref code)
  senderId?: string;
  language?: LanguageCode;
  lastSeen?: string;
  lastMessageAt?: string; // raw ISO; lastSeen is HH:MM and too coarse to use as a refetch key
  lastMessageTime?: string;
  lastMessageText?: string;
  status: ThreadStatus;
  botReplied?: boolean; // the bot sent at least one message here
  unreadCount?: number;
  unread?: boolean;
  detectedIntent?: string;
  intent?: string;
  confidenceScore?: number;
  confidence?: number;
  ragSourceDoc?: string;
  retrievedDocs?: string[];
  windowExpiresAt?: string;
  extractedEntities?: Array<{ type: string; value: string }>;
  messages: ChatMessage[];
  escalationReason?: string;
}
