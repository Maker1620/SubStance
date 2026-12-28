import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Loader2,
  Send,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { ChatMessage, NewsArticle } from '../types';

interface DiscussPanelProps {
  article: NewsArticle;
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;
  quotedPassage: string | null;
  pinnedTakeaways: string[];
  onClearQuotedPassage: () => void;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onClearChat: () => void;
  onPinTakeaway: (text: string) => void;
  onGoToPostStudio: () => void;
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#11161D]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedProse({ content }: { content: string }) {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-[14.5px] leading-[1.6] text-[#1F2937]">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim());
        const isList = lines.every((l) => /^([-*•]|\d+\.)\s+/.test(l));
        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-[#1E40AF]">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineBold(line.replace(/^([-*•]|\d+\.)\s+/, ''))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-line">
            {renderInlineBold(block)}
          </p>
        );
      })}
    </div>
  );
}

export function DiscussPanel({
  article,
  messages,
  isStreaming,
  error,
  quotedPassage,
  pinnedTakeaways,
  onClearQuotedPassage,
  onSendMessage,
  onStopStreaming,
  onClearChat,
  onPinTakeaway,
  onGoToPostStudio,
}: DiscussPanelProps) {
  const [input, setInput] = useState('');
  const [justPinnedId, setJustPinnedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    if (quotedPassage) {
      textareaRef.current?.focus();
    }
  }, [quotedPassage]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const trimmed = input.trim();
      if (trimmed && !isStreaming) {
        setInput('');
        onSendMessage(trimmed);
      }
    }
  }

  function handlePinMessage(msg: ChatMessage) {
    const firstCleanSentence =
      msg.content
        .replace(/\*\*/g, '')
        .split(/(?<=[.!?])\s+/)
        .slice(0, 2)
        .join(' ')
        .trim() || msg.content.slice(0, 160);
    onPinTakeaway(firstCleanSentence);
    setJustPinnedId(msg.id);
    window.setTimeout(() => setJustPinnedId((prev) => (prev === msg.id ? null : prev)), 1800);
  }

  return (
    <section
      aria-label="Discuss article with Google Gemini"
      className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white lg:h-[calc(100vh-7.5rem)] lg:sticky lg:top-24"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="font-editorial text-lg font-semibold text-[#11161D]">
            Discuss with Gemini
          </h2>
          <p className="text-xs text-[#64748B] truncate">
            Question the facts, test counterarguments, and sharpen your view
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              aria-label="Clear conversation"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-[#64748B] transition-colors hover:bg-slate-50 hover:text-[#11161D]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onGoToPostStudio}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E40AF] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <span>Draft Posts</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Messages Viewport */}
      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-5 min-h-[340px]"
      >
        {messages.length === 0 ? (
          <div className="space-y-5 py-3">
            <div className="rounded-2xl bg-[#F7F8FA] p-5">
              <p className="text-xs font-semibold text-[#1E40AF]">Start the conversation</p>
              <h3 className="font-editorial mt-1 text-lg font-semibold text-[#11161D]">
                What stands out to you in this story?
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4B5563]">
                Share your gut reaction, ask Gemini to explain the context, or pressure-test an argument. When you are ready, turn your takeaways straight into social posts.
              </p>
            </div>

            <div>
              <p className="mb-2.5 text-xs font-semibold text-[#64748B]">
                Suggested starting prompts
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  ...article.starterQuestions,
                  'Give me the strongest argument on each side',
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium leading-snug text-[#1F2937] transition-colors hover:border-[#1E40AF]/50 hover:bg-[#F8FAFF] active:scale-[0.99]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isPinned = justPinnedId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[85%] ${
                      isUser
                        ? 'bg-[#11161D] text-white'
                        : 'border border-slate-200/80 bg-[#F9FAFB] text-[#1F2937]'
                    }`}
                  >
                    {msg.quotedPassage && (
                      <p
                        className={`mb-2 rounded-lg px-3 py-2 text-xs italic leading-relaxed ${
                          isUser
                            ? 'bg-white/10 text-slate-200'
                            : 'bg-white text-[#4B5563]'
                        }`}
                      >
                        “{msg.quotedPassage.slice(0, 180)}
                        {msg.quotedPassage.length > 180 ? '…' : ''}”
                      </p>
                    )}

                    {isUser ? (
                      <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    ) : msg.content ? (
                      <FormattedProse content={msg.content} />
                    ) : (
                      <div className="flex items-center gap-2 py-1 text-xs text-[#64748B]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1E40AF]" aria-hidden="true" />
                        <span>Thinking through the article…</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-3 px-1">
                    <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
                      {isUser ? 'You' : 'Gemini'} · {msg.timestamp}
                    </span>
                    {!isUser && msg.content && !isStreaming && (
                      <button
                        type="button"
                        onClick={() => handlePinMessage(msg)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E40AF] hover:underline"
                      >
                        {isPinned ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>Saved to takeaways</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                            <span>Pin takeaway</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {!isStreaming && messages.length >= 2 && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {[
                  'Challenge my perspective',
                  'What nuance am I missing?',
                  'Summarize my key takeaway',
                ].map((followUp) => (
                  <button
                    key={followUp}
                    type="button"
                    onClick={() => onSendMessage(followUp)}
                    className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#1E40AF]/50 hover:text-[#1E40AF] whitespace-nowrap shrink-0"
                  >
                    {followUp}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}
      </div>

      {/* Pinned takeaways indicator strip */}
      {pinnedTakeaways.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-[#F8FAFF] px-4 py-2 text-xs">
          <span className="text-[#374151]">
            <span className="font-mono font-semibold text-[#1E40AF] tabular-nums">
              {pinnedTakeaways.length}
            </span>{' '}
            {pinnedTakeaways.length === 1 ? 'takeaway' : 'takeaways'} pinned for your social posts
          </span>
          <button
            type="button"
            onClick={onGoToPostStudio}
            className="font-semibold text-[#1E40AF] hover:underline whitespace-nowrap shrink-0"
          >
            Open Post Studio
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200/80 bg-white p-3.5 sm:p-4"
      >
        {quotedPassage && (
          <div className="mb-2.5 flex items-start justify-between gap-2 rounded-xl bg-[#EFF6FF] px-3 py-2 text-xs text-[#1E3A8A]">
            <p className="line-clamp-2 leading-relaxed">
              <span className="font-semibold">Quoting: </span>“{quotedPassage}”
            </p>
            <button
              type="button"
              onClick={onClearQuotedPassage}
              aria-label="Remove quoted passage"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-blue-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Share your view or ask Gemini about this story…"
            className="max-h-32 min-h-[46px] flex-1 resize-none rounded-xl border border-slate-300 bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label="Stop response"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#11161D] text-white transition-colors hover:bg-slate-800"
            >
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#1E40AF] text-white transition-colors hover:bg-[#1E3A8A] disabled:bg-slate-200 disabled:text-slate-400 active:scale-[0.98]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
