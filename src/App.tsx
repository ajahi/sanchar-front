import React, { useEffect, useRef, useState } from 'react';
import { 
  ConversationThread, 
  InventoryItem, 
  MetaConnectionStatus, 
  ChannelType, 
  ChatMessage,
  AuthUser,
} from './types';
import { askAi, getKnowledge, getMe, getMyTenant, listConversations, listMessages, logout, sendReply, sendShopMedia } from './api';
import { initialInventory, initialMetaStatus, initialThreads } from './mockData';
import { Header } from './components/Header';
import { SidebarNav } from './components/SidebarNav';
import { InboxFeed } from './components/InboxFeed';
import { RightInspector } from './components/RightInspector';
import { DashboardModal } from './components/DashboardModal';
import { RAGSandboxModal } from './components/RAGSandboxModal';
import { MetaSettingsModal } from './components/MetaSettingsModal';
import { CampaignsModal } from './components/CampaignsModal';
import { OrdersModal } from './components/OrdersModal';
import { PostModal } from './components/PostModal';
import { KnowledgeModal } from './components/KnowledgeModal';
import { StaffModal } from './components/StaffModal';
import { InboundSimulatorModal } from './components/InboundSimulatorModal';
import { Footer } from './components/Footer';

export default function App({ publicMode = false }: { publicMode?: boolean }) {
  // Application State
  const [businessName, setBusinessName] = useState('Himalayan Silk & Handicrafts (काठमाडौँ)');
  const [defaultLanguage, setDefaultLanguage] = useState<'nepali' | 'nepglish' | 'english'>('nepglish');
  const [threads, setThreads] = useState<ConversationThread[]>(publicMode ? initialThreads : []);
  const [activeThreadId, setActiveThreadId] = useState<string>(publicMode ? initialThreads[0].id : '');
  const [threadsLoaded, setThreadsLoaded] = useState(publicMode);
  const [loadingMessagesId, setLoadingMessagesId] = useState<string | null>(null);
  const loadedMessages = useRef(new Set<string>());
  const [inventory] = useState<InventoryItem[]>(initialInventory); // ponytail: still mock, only feeds the right-hand inspector
  const [metaStatus, setMetaStatus] = useState<MetaConnectionStatus>(initialMetaStatus);
  const confidenceThreshold = 0.75; // escalate to a human below this AI confidence

  // Navigation & Modals
  // Phones (< md) show one pane at a time, messenger-style: the chat list, or the open chat.
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  type Tab = 'inbox' | 'dashboard' | 'sandbox' | 'inventory' | 'settings';
  const [activeTab, setActiveTab] = useState<Tab>('inbox');
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const [isSandboxOpen, setIsSandboxOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isInboundModalOpen, setIsInboundModalOpen] = useState(false);
  const [isStaffOpen, setIsStaffOpen] = useState(false);
  const [isCampaignsOpen, setIsCampaignsOpen] = useState(false);
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [canManage, setCanManage] = useState(false); // owner/admin; agents get a locked-down UI (backend enforces it too)

  // Filters
  const [selectedChannelFilter, setSelectedChannelFilter] = useState<'all' | ChannelType>('all');
  const [filterNeedsHumanOnly, setFilterNeedsHumanOnly] = useState(false);

  const handleSignOut = async () => {
    sessionStorage.removeItem('ns_dashboard_seen'); // next login shows the dashboard again
    await logout();
    window.location.assign('/login');
  };

  // Who am I (the session cookie is httpOnly; the backend resolves it).
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  useEffect(() => {
    Promise.all([getMyTenant(), getMe()])
      .then(([t, me]) => {
        setBusinessName(t.name);
        setCanManage(me.roles.some((r) => r === 'owner' || r === 'admin'));
        setCurrentUser({ id: t.id, email: me.email, businessName: t.name, ownerName: me.name });
      })
      // Clear the cookie too, or middleware bounces /login straight back here (reload loop).
      // A tenant-less super admin has no inbox: send them to /admin instead of signing out.
      .catch(async () => publicMode ? undefined : ((await getMe().catch(() => null))?.roles.includes('super_admin') ? window.location.replace('/admin') : handleSignOut()));
  }, []);

  // Real inbox: conversations from the backend (fed by the Instagram webhook).
  // ponytail: 5s polling; swap for SSE/websocket when it matters. Loaded messages are kept
  // across polls so the open thread does not flicker.
  useEffect(() => {
    if (publicMode) return; // demo data only
    let alive = true;
    const load = () =>
      listConversations()
        .then((fresh) => {
          if (!alive) return;
          setThreads((prev) =>
            fresh.map((t) => ({ ...t, messages: prev.find((p) => p.id === t.id)?.messages ?? [] }))
          );
          setActiveThreadId((id) => id || fresh[0]?.id || '');
        })
        .catch(console.error)
        .finally(() => alive && setThreadsLoaded(true)); // skeletons off after the first attempt, success or not
    load();
    const id = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  // Messages for the open thread (refetched on each poll tick via last_message_at change).
  const activeThreadLastSeen = threads.find((t) => t.id === activeThreadId)?.lastMessageAt;
  // Skeleton only the first time a thread opens; later refetches (polls) update in place.
  useEffect(() => {
    if (publicMode || !activeThreadId) return;
    if (!loadedMessages.current.has(activeThreadId)) setLoadingMessagesId(activeThreadId);
    listMessages(activeThreadId)
      .then((messages) =>
        setThreads((prev) => prev.map((t) => (t.id === activeThreadId ? { ...t, messages } : t)))
      )
      .catch(console.error)
      .finally(() => {
        loadedMessages.current.add(activeThreadId);
        setLoadingMessagesId((id) => (id === activeThreadId ? null : id));
      });
  }, [activeThreadId, activeThreadLastSeen]);

  // Latency and token stats
  const [tokenUsage, setTokenUsage] = useState(412);
  const [latencyMs, setLatencyMs] = useState(120);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0] || null;
  const unresolvedEscalationsCount = threads.filter((t) => t.status === 'NEEDS_HUMAN').length;

  // Handler for Header tab clicks
  const handleTabChange = (tab: Tab) => {
    setActiveTab(tab);
    if (tab === 'dashboard') setIsDashboardOpen(true);
    else if (tab === 'sandbox') setIsSandboxOpen(true);
    else if (tab === 'inventory') setIsInventoryOpen(true);
    else if (tab === 'settings') setIsSettingsOpen(true);
  };

  // Header tabs clicked on another page (e.g. /dashboard) arrive as /?tab=…; open that view once.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'dashboard' || tab === 'sandbox' || tab === 'inventory' || tab === 'settings') handleTabChange(tab);
    if (tab === 'inbound') setIsInboundModalOpen(true);
    if (tab) window.history.replaceState(null, '', '/');
    // First load after login: a workspace with no shop info yet starts there (the bot has nothing to answer from);
    // otherwise greet with the dashboard, then the conversations. Agents may not edit shop info (403): dashboard.
    else if (!publicMode && !sessionStorage.getItem('ns_dashboard_seen'))
      getKnowledge()
        .then((k) => k.topics.some((t) => t.content.trim()))
        .catch(() => true)
        .then((filled) => {
          if (filled) return handleTabChange('dashboard');
          sessionStorage.setItem('ns_dashboard_seen', '1'); // once per login, not on every reload
          handleTabChange('inventory');
        });
  }, []);

  // Human operator sending message to active thread
  const handleSendMessage = async (text: string, sender: 'human' | 'ai') => {
    if (!activeThread) return;

    if (sender === 'human' && !publicMode) {
      // Real send: backend posts the DM to Instagram and returns the stored message.
      try {
        const sent = await sendReply(activeThread.id, text);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id ? { ...t, messages: [...t.messages, sent], lastSeen: 'Just now' } : t
          )
        );
      } catch (err) {
        alert(`Send failed: ${(err as Error).message}`);
      }
      return;
    }

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === activeThread.id) {
          return {
            ...t,
            messages: [...t.messages, newMsg],
            lastSeen: 'Just now',
          };
        }
        return t;
      })
    );
  };

  // A shop photo that went out (panel Send button or a drop on the reply box) joins the open thread.
  const appendSentMedia = (msg: ChatMessage) =>
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread?.id ? { ...t, messages: [...t.messages, msg], lastSeen: 'Just now' } : t
      )
    );

  const handleSendMedia = async (mediaId: string) => {
    if (!activeThread) return;
    try {
      appendSentMedia(await sendShopMedia(activeThread.id, mediaId));
    } catch (err) {
      alert(`Photo not sent: ${(err as Error).message}`);
    }
  };

  // Simulate customer inbound message in current thread
  const handleSimulateInboundCustomerMessage = async (threadId: string, customerText: string) => {
    const targetThread = threads.find((t) => t.id === threadId);
    if (!targetThread) return;

    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const customerMsg: ChatMessage = {
      id: `msg-c-${Date.now()}`,
      sender: 'customer',
      text: customerText,
      timestamp: timeNow,
    };

    // Append customer message immediately
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id === threadId) {
          return {
            ...t,
            messages: [...t.messages, customerMsg],
            lastSeen: 'Just now',
          };
        }
        return t;
      })
    );

    // Run Context-Aware RAG API
    const startTime = performance.now();
    try {
      const ragData = await askAi({ query: customerText, channel: targetThread.channel, confidenceThreshold });
      const elapsed = Math.round(performance.now() - startTime);
      setLatencyMs(elapsed > 0 ? elapsed : 110);
      setTokenUsage((prev) => prev + Math.floor(customerText.length / 3) + 45);

      const aiMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        sender: 'ai',
        text: ragData.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        confidence: ragData.confidence,
        source: ragData.sources?.[0] || 'CATALOG_V2.PDF',
        intent: ragData.intent,
        needsHumanAlert: ragData.needsHuman,
      };

      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === threadId) {
            return {
              ...t,
              status: ragData.needsHuman ? 'NEEDS_HUMAN' : 'AUTO_PILOT',
              detectedIntent: ragData.intent,
              confidenceScore: ragData.confidence,
              ragSourceDoc: ragData.sources?.[0] || t.ragSourceDoc,
              escalationReason: ragData.needsHuman ? ragData.humanReason : undefined,
              extractedEntities:
                ragData.entities && ragData.entities.length > 0
                  ? ragData.entities
                  : t.extractedEntities,
              messages: [...t.messages, aiMsg],
            };
          }
          return t;
        })
      );
    } catch (err) {
      console.error('Inbound RAG simulation error:', err);
    }
  };

  // Ingest brand new inbound webhook
  const handleTriggerInboundWebhook = async (payload: {
    channel: ChannelType;
    customerName: string;
    customerHandle: string;
    customerCity: string;
    messageText: string;
  }) => {
    const newThreadId = `thread-${Date.now()}`;
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newThread: ConversationThread = {
      id: newThreadId,
      channel: payload.channel,
      customerName: payload.customerName,
      customerHandle: payload.customerHandle,
      customerCity: payload.customerCity,
      lastSeen: 'Just now',
      status: 'AUTO_PILOT',
      unreadCount: 1,
      detectedIntent: 'Inbound Customer Inquiry',
      confidenceScore: 0.90,
      ragSourceDoc: 'CATALOG_V2.PDF',
      extractedEntities: [{ type: 'City', value: payload.customerCity }],
      messages: [
        {
          id: `msg-init-${Date.now()}`,
          sender: 'customer',
          text: payload.messageText,
          timestamp: timeNow,
        },
      ],
    };

    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThreadId);

    // Call RAG for automated response
    try {
      const ragData = await askAi({ query: payload.messageText, channel: payload.channel, confidenceThreshold });

      const aiMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        sender: 'ai',
        text: ragData.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        confidence: ragData.confidence,
        source: ragData.sources?.[0] || 'CATALOG_V2.PDF',
        intent: ragData.intent,
        needsHumanAlert: ragData.needsHuman,
      };

      setThreads((prev) =>
        prev.map((t) => {
          if (t.id === newThreadId) {
            return {
              ...t,
              status: ragData.needsHuman ? 'NEEDS_HUMAN' : 'AUTO_PILOT',
              detectedIntent: ragData.intent,
              confidenceScore: ragData.confidence,
              ragSourceDoc: ragData.sources?.[0] || 'CATALOG_V2.PDF',
              escalationReason: ragData.needsHuman ? ragData.humanReason : undefined,
              extractedEntities: ragData.entities || [],
              messages: [...t.messages, aiMsg],
            };
          }
          return t;
        })
      );
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div
      id="app-root-container"
      className="flex flex-col h-screen w-full overflow-hidden select-none"
      style={{
        // theme vars come from body.theme-soft (cream) or ThemeScope on /new-theme
        backgroundColor: 'var(--t-bg)',
        fontFamily: 'var(--t-font)',
        color: 'var(--t-text)',
      }}
    >
      {/* Top Vintage Matchbox Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        metaStatus={metaStatus}
        unresolvedEscalationsCount={unresolvedEscalationsCount}
        onOpenNewInboundModal={() => setIsInboundModalOpen(true)}
        currentUser={currentUser}
        onSignOut={handleSignOut}
        canManage={canManage}
        onOpenStaff={() => setIsStaffOpen(true)}
        onOpenCampaigns={() => setIsCampaignsOpen(true)}
        onOpenPost={() => setIsPostOpen(true)}
        onOpenOrders={() => setIsOrdersOpen(true)}
      />

      {/* Main 12-Column High Density Workspace */}
      <main className="flex-1 grid grid-cols-12 gap-0 overflow-hidden min-h-0">
        {/* Left Column: Feeds & Navigation */}
        <div className={`${mobileChatOpen ? 'hidden' : ''} md:block col-span-12 md:col-span-4 lg:col-span-3 xl:col-span-2 overflow-hidden h-full`}>
          <SidebarNav
            loading={!threadsLoaded}
            threads={threads}
            activeThreadId={activeThreadId}
            onSelectThread={(id) => {
              setActiveThreadId(id);
              setMobileChatOpen(true);
            }}
            selectedChannelFilter={selectedChannelFilter}
            onChangeChannelFilter={(filter) => setSelectedChannelFilter(filter)}
            filterNeedsHumanOnly={filterNeedsHumanOnly}
            onToggleNeedsHumanFilter={() => setFilterNeedsHumanOnly(!filterNeedsHumanOnly)}
          />
        </div>

        {/* Center Column: Omnichannel Live Feed & Operator Controls */}
        <div className={`${mobileChatOpen ? 'flex' : 'hidden'} md:flex flex-col col-span-12 md:col-span-8 ${publicMode ? 'lg:col-span-9 xl:col-span-10' : 'lg:col-span-6 xl:col-span-7'} overflow-hidden h-full`}>
          <button
            onClick={() => setMobileChatOpen(false)}
            className="md:hidden flex items-center gap-2 px-3 py-2 border-b-2 border-black aged-paper font-mono text-xs font-bold uppercase shrink-0"
          >
            ← Chats
            <span className="truncate normal-case">{activeThread?.customerName}</span>
          </button>
          <div className="flex-1 min-h-0">
            <InboxFeed
              loading={!threadsLoaded || loadingMessagesId === activeThread?.id}
              thread={activeThread}
              onSendMessage={handleSendMessage}
              onSendMedia={handleSendMedia}
              onSimulateInboundCustomerMessage={publicMode ? handleSimulateInboundCustomerMessage : undefined}
              confidenceThreshold={confidenceThreshold}
            />
          </div>
        </div>

        {/* Right Column: Live Context & Store Catalog Inspector */}
        <div className={`${publicMode ? 'hidden' : 'hidden lg:block'} lg:col-span-3 xl:col-span-3 overflow-hidden h-full`}>
          <RightInspector
            activeThread={activeThread}
            inventory={inventory}
            defaultLanguage={defaultLanguage}
            onChangeLanguage={(lang) => setDefaultLanguage(lang)}
            onOpenSandbox={() => setIsSandboxOpen(true)}
            onOpenCatalog={() => setIsInventoryOpen(true)}
            onMediaSent={appendSentMedia}
          />
        </div>
      </main>

      {/* High Density Status Footer */}
      {!publicMode && <Footer latencyMs={latencyMs} tokenUsage={tokenUsage} />}

      {/* Modals */}
      <DashboardModal
        open={isDashboardOpen}
        onClose={() => {
          sessionStorage.setItem('ns_dashboard_seen', '1');
          setIsDashboardOpen(false);
          setActiveTab('inbox');
        }}
      />

      <RAGSandboxModal
        isOpen={isSandboxOpen}
        onClose={() => {
          setIsSandboxOpen(false);
          setActiveTab('inbox');
        }}
        confidenceThreshold={confidenceThreshold}
      />

      <MetaSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          setActiveTab('inbox');
        }}
        metaStatus={metaStatus}
        businessName={businessName}
        onUpdateBusinessName={(name) => setBusinessName(name)}
        defaultLanguage={defaultLanguage}
        onChangeLanguage={(lang) => setDefaultLanguage(lang)}
      />

      <KnowledgeModal
        isOpen={isInventoryOpen}
        onClose={() => {
          setIsInventoryOpen(false);
          setActiveTab('inbox');
        }}
      />

      <StaffModal open={isStaffOpen} onClose={() => setIsStaffOpen(false)} />

      <CampaignsModal open={isCampaignsOpen} onClose={() => setIsCampaignsOpen(false)} />
      <PostModal open={isPostOpen} onClose={() => setIsPostOpen(false)} />
      <OrdersModal
        open={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        canManage={canManage}
        onOpenChat={(id) => {
          setIsOrdersOpen(false);
          setActiveThreadId(id);
          setMobileChatOpen(true);
        }}
      />

      <InboundSimulatorModal
        isOpen={isInboundModalOpen}
        onClose={() => setIsInboundModalOpen(false)}
        onTriggerInbound={handleTriggerInboundWebhook}
      />
    </div>
  );
}
