import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  MessageSquare,
  Newspaper,
  Plus,
  Scale,
  Send,
} from 'lucide-react';
import { CURATED_ARTICLES } from './data/articles';
import {
  ActiveTab,
  ChatMessage,
  NewsArticle,
  PerspectiveItem,
  PerspectivesAnalysis,
  SavedPostDraft,
  SocialPlatform,
  SocialPostsBundle,
} from './types';
import { fetchPerspectives, streamDiscussion } from './services/geminiClient';
import { ArticleFeed } from './components/ArticleFeed';
import { ArticleReader } from './components/ArticleReader';
import { DiscussPanel } from './components/DiscussPanel';
import { PerspectivesPanel } from './components/PerspectivesPanel';
import { PostStudioPanel } from './components/PostStudioPanel';
import { ImportArticleSheet } from './components/ImportArticleSheet';
import { SavedDraftsSheet } from './components/SavedDraftsSheet';

const DRAFTS_STORAGE_KEY = 'stance_saved_drafts_v1';
const CUSTOM_ARTICLES_KEY = 'stance_custom_articles_v1';

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function App() {
  const [customArticles, setCustomArticles] = useState<NewsArticle[]>(() =>
    loadStoredJson<NewsArticle[]>(CUSTOM_ARTICLES_KEY, [])
  );
  const articles = useMemo(
    () => [...customArticles, ...CURATED_ARTICLES],
    [customArticles]
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('feed');
  const [activeArticleId, setActiveArticleId] = useState<string>(CURATED_ARTICLES[0].id);

  // Per-article workspaces keyed by articleId
  const [chatsByArticle, setChatsByArticle] = useState<Record<string, ChatMessage[]>>({});
  const [perspectivesByArticle, setPerspectivesByArticle] = useState<
    Record<string, PerspectivesAnalysis>
  >({});
  const [adoptedByArticle, setAdoptedByArticle] = useState<Record<string, PerspectiveItem[]>>({});
  const [takeawaysByArticle, setTakeawaysByArticle] = useState<Record<string, string[]>>({});
  const [stanceByArticle, setStanceByArticle] = useState<Record<string, string>>({});
  const [postsByArticle, setPostsByArticle] = useState<Record<string, SocialPostsBundle | null>>(
    {}
  );

  // Active interaction states
  const [quotedPassage, setQuotedPassage] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [perspectivesLoading, setPerspectivesLoading] = useState(false);
  const [perspectivesError, setPerspectivesError] = useState<string | null>(null);

  // Sheets & Toast
  const [importOpen, setImportOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedDrafts, setSavedDrafts] = useState<SavedPostDraft[]>(() =>
    loadStoredJson<SavedPostDraft[]>(DRAFTS_STORAGE_KEY, [])
  );
  const [toast, setToast] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeArticle = useMemo(
    () => articles.find((a) => a.id === activeArticleId) || articles[0],
    [articles, activeArticleId]
  );

  const activeMessages = chatsByArticle[activeArticle.id] || [];
  const activePerspectives = perspectivesByArticle[activeArticle.id] || null;
  const activeAdopted = adoptedByArticle[activeArticle.id] || [];
  const activeTakeaways = takeawaysByArticle[activeArticle.id] || [];
  const activeStance = stanceByArticle[activeArticle.id] || '';
  const activePostsBundle = postsByArticle[activeArticle.id] || null;

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(savedDrafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedDrafts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CUSTOM_ARTICLES_KEY, JSON.stringify(customArticles));
    } catch {
      // Ignore storage quota errors
    }
  }, [customArticles]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleLoadPerspectives = useCallback(
    async (targetArticle: NewsArticle = activeArticle) => {
      setPerspectivesLoading(true);
      setPerspectivesError(null);
      try {
        const result = await fetchPerspectives(targetArticle);
        setPerspectivesByArticle((prev) => ({ ...prev, [targetArticle.id]: result }));
      } catch (err) {
        setPerspectivesError(
          err instanceof Error ? err.message : 'Unable to analyze perspectives.'
        );
      } finally {
        setPerspectivesLoading(false);
      }
    },
    [activeArticle]
  );

  // Auto-load perspectives when opening the Perspectives tab if not loaded yet
  useEffect(() => {
    if (
      activeTab === 'perspectives' &&
      !perspectivesByArticle[activeArticle.id] &&
      !perspectivesLoading &&
      !perspectivesError
    ) {
      handleLoadPerspectives(activeArticle);
    }
  }, [activeTab, activeArticle, perspectivesByArticle, perspectivesLoading, perspectivesError, handleLoadPerspectives]);

  function handleSelectArticle(
    articleId: string,
    targetTab: 'discuss' | 'perspectives' | 'posts' = 'discuss'
  ) {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setChatError(null);
    setPerspectivesError(null);
    setQuotedPassage(null);
    setActiveArticleId(articleId);
    setActiveTab(targetTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleArticleImported(newArticle: NewsArticle) {
    setCustomArticles((prev) => [newArticle, ...prev]);
    setActiveArticleId(newArticle.id);
    setActiveTab('discuss');
    setQuotedPassage(null);
    setPerspectivesError(null);
    showToast('Story added and ready to discuss.');
  }

  async function handleSendMessage(userText: string) {
    const trimmed = userText.trim();
    if (!trimmed || isStreaming) return;

    const articleId = activeArticle.id;
    const passage = quotedPassage || undefined;
    setQuotedPassage(null);
    setChatError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      quotedPassage: passage,
      timestamp: formatNowTime(),
    };

    const assistantMsgId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: formatNowTime(),
    };

    const priorMessages = chatsByArticle[articleId] || [];

    setChatsByArticle((prev) => ({
      ...prev,
      [articleId]: [...priorMessages, userMsg, assistantPlaceholder],
    }));

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      await streamDiscussion({
        article: activeArticle,
        messages: priorMessages,
        userMessage: trimmed,
        focusPassage: passage,
        signal: controller.signal,
        onDelta: (chunk) => {
          setChatsByArticle((prev) => {
            const list = prev[articleId] || [];
            return {
              ...prev,
              [articleId]: list.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m
              ),
            };
          });
        },
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        // User stopped streaming cleanly
      } else {
        const message = err instanceof Error ? err.message : 'Unable to reach Gemini right now.';
        setChatError(message);
        setChatsByArticle((prev) => ({
          ...prev,
          [articleId]: (prev[articleId] || []).filter(
            (m) => !(m.id === assistantMsgId && !m.content)
          ),
        }));
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }

  function handleStopStreaming() {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  }

  function handleClearChat() {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setChatError(null);
    setChatsByArticle((prev) => ({ ...prev, [activeArticle.id]: [] }));
  }

  function handleQuoteParagraph(paragraph: string) {
    setQuotedPassage(paragraph);
    if (activeTab !== 'discuss') {
      setActiveTab('discuss');
    }
  }

  function handleToggleAdoptPerspective(item: PerspectiveItem) {
    const id = activeArticle.id;
    setAdoptedByArticle((prev) => {
      const current = prev[id] || [];
      const exists = current.some((p) => p.id === item.id);
      const next = exists ? current.filter((p) => p.id !== item.id) : [...current, item];
      return { ...prev, [id]: next };
    });
  }

  function handleAskPerspective(prompt: string) {
    setActiveTab('discuss');
    window.setTimeout(() => {
      handleSendMessage(prompt);
    }, 60);
  }

  function handlePinTakeaway(text: string) {
    const id = activeArticle.id;
    setTakeawaysByArticle((prev) => {
      const current = prev[id] || [];
      if (current.includes(text)) return prev;
      return { ...prev, [id]: [...current, text] };
    });
    showToast('Pinned takeaway to Post Studio.');
  }

  function handleSaveDraft(platform: SocialPlatform, content: string) {
    const draft: SavedPostDraft = {
      id: `draft-${Date.now()}`,
      articleId: activeArticle.id,
      articleTitle: activeArticle.title,
      platform,
      content,
      createdAt: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }),
    };
    setSavedDrafts((prev) => [draft, ...prev]);
    showToast('Saved post draft to your library.');
  }

  function handleDeleteDraft(id: string) {
    setSavedDrafts((prev) => prev.filter((d) => d.id !== id));
    showToast('Draft removed.');
  }

  const mobilePageTitle =
    activeTab === 'feed'
      ? 'Stance'
      : activeTab === 'discuss'
        ? 'Discuss with Gemini'
        : activeTab === 'perspectives'
          ? 'Perspectives'
          : 'Post Studio';

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#11161D]">
      {/* Desktop Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 hidden border-b border-slate-200/90 bg-white/90 backdrop-blur-md lg:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-8 py-4">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="font-editorial text-xl font-bold tracking-tight text-[#11161D] whitespace-nowrap shrink-0"
          >
            Stance
          </button>

          {/* Zone 2: 4 single-line text nav links */}
          <nav aria-label="Primary navigation" className="flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'feed', label: 'News' },
                { id: 'discuss', label: 'Discuss' },
                { id: 'perspectives', label: 'Perspectives' },
                { id: 'posts', label: 'Post Studio' },
              ] as Array<{ id: ActiveTab; label: string }>
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'font-semibold text-[#11161D] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#1E40AF]'
                      : 'text-[#4B5563] hover:text-[#11161D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#11161D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Article</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (52px) */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-3 backdrop-blur-md lg:hidden">
        <div className="flex min-w-[44px] items-center">
          {activeTab !== 'feed' ? (
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              aria-label="Back to news feed"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#11161D] hover:bg-slate-100"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <span className="pl-2 font-editorial text-lg font-bold text-[#11161D]">Stance</span>
          )}
        </div>

        {activeTab !== 'feed' && (
          <span className="text-sm font-semibold text-[#11161D] truncate px-2">
            {mobilePageTitle}
          </span>
        )}

        <div className="flex min-w-[44px] justify-end">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            aria-label="Add article"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#1E40AF] hover:bg-slate-100"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {activeTab === 'feed' ? (
          <ArticleFeed
            articles={articles}
            activeArticleId={activeArticle.id}
            onSelectArticle={handleSelectArticle}
            onOpenImport={() => setImportOpen(true)}
            savedDraftCount={savedDrafts.length}
            onOpenSavedDrafts={() => setDraftsOpen(true)}
          />
        ) : (
          <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-12 lg:pt-6">
            {/* Sub-bar for switching stories or opening saved drafts */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#4B5563] transition-colors hover:text-[#11161D] whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>All Stories</span>
              </button>

              <div className="flex items-center gap-2">
                {savedDrafts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftsOpen(true)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#11161D] hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Saved Drafts (<span className="font-mono tabular-nums">{savedDrafts.length}</span>)
                  </button>
                )}
              </div>
            </div>

            {/* Responsive Split Workspace: Article Reader + Active Gemini Workbench */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <ArticleReader
                  article={activeArticle}
                  onQuoteParagraph={handleQuoteParagraph}
                  compactOnMobile={true}
                />
              </div>

              <div className="lg:col-span-7">
                {activeTab === 'discuss' && (
                  <DiscussPanel
                    article={activeArticle}
                    messages={activeMessages}
                    isStreaming={isStreaming}
                    error={chatError}
                    quotedPassage={quotedPassage}
                    pinnedTakeaways={activeTakeaways}
                    onClearQuotedPassage={() => setQuotedPassage(null)}
                    onSendMessage={handleSendMessage}
                    onStopStreaming={handleStopStreaming}
                    onClearChat={handleClearChat}
                    onPinTakeaway={handlePinTakeaway}
                    onGoToPostStudio={() => setActiveTab('posts')}
                  />
                )}

                {activeTab === 'perspectives' && (
                  <PerspectivesPanel
                    analysis={activePerspectives}
                    loading={perspectivesLoading}
                    error={perspectivesError}
                    adoptedIds={activeAdopted.map((p) => p.id)}
                    onLoadPerspectives={() => handleLoadPerspectives(activeArticle)}
                    onToggleAdopt={handleToggleAdoptPerspective}
                    onAskPerspective={handleAskPerspective}
                    onGoToPosts={() => setActiveTab('posts')}
                  />
                )}

                {activeTab === 'posts' && (
                  <PostStudioPanel
                    article={activeArticle}
                    messages={activeMessages}
                    adoptedPerspectives={activeAdopted}
                    pinnedTakeaways={activeTakeaways}
                    stanceStatement={activeStance}
                    onChangeStance={(val) =>
                      setStanceByArticle((prev) => ({ ...prev, [activeArticle.id]: val }))
                    }
                    onAddTakeaway={(val) =>
                      setTakeawaysByArticle((prev) => ({
                        ...prev,
                        [activeArticle.id]: [...(prev[activeArticle.id] || []), val],
                      }))
                    }
                    onRemoveTakeaway={(idx) =>
                      setTakeawaysByArticle((prev) => ({
                        ...prev,
                        [activeArticle.id]: (prev[activeArticle.id] || []).filter(
                          (_, i) => i !== idx
                        ),
                      }))
                    }
                    onReplaceTakeaways={(items) =>
                      setTakeawaysByArticle((prev) => ({
                        ...prev,
                        [activeArticle.id]: items,
                      }))
                    }
                    postsBundle={activePostsBundle}
                    onUpdateBundle={(bundle) =>
                      setPostsByArticle((prev) => ({ ...prev, [activeArticle.id]: bundle }))
                    }
                    onSaveDraft={handleSaveDraft}
                    onNotify={showToast}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Android Fixed Bottom Navigation Bar (60px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-[58px] grid-cols-4 items-center">
          {(
            [
              { id: 'feed', label: 'News', icon: Newspaper },
              { id: 'discuss', label: 'Discuss', icon: MessageSquare },
              { id: 'perspectives', label: 'Angles', icon: Scale },
              { id: 'posts', label: 'Posts', icon: Send },
            ] as Array<{ id: ActiveTab; label: string; icon: typeof Newspaper }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#1E40AF]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="h-[20px] w-[20px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <span className={`text-[11px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals / Android Bottom Sheets */}
      <ImportArticleSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onArticleImported={handleArticleImported}
      />

      <SavedDraftsSheet
        open={draftsOpen}
        drafts={savedDrafts}
        onClose={() => setDraftsOpen(false)}
        onDeleteDraft={handleDeleteDraft}
        onNotify={showToast}
      />

      {/* Non-intrusive Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#11161D] px-4 py-2.5 text-xs font-medium text-white shadow-lg lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
