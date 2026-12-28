import { useState } from 'react';
import { FileText, Globe, Link2, Loader2, X } from 'lucide-react';
import { NewsArticle } from '../types';
import { importLiveArticle } from '../services/geminiClient';

interface ImportArticleSheetProps {
  open: boolean;
  onClose: () => void;
  onArticleImported: (article: NewsArticle) => void;
}

type ImportMode = 'url' | 'topic' | 'paste';

export function ImportArticleSheet({ open, onClose, onArticleImported }: ImportArticleSheetProps) {
  const [mode, setMode] = useState<ImportMode>('url');
  const [urlInput, setUrlInput] = useState('');
  const [topicInput, setTopicInput] = useState('');
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteSource, setPasteSource] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'paste') {
      if (!pasteTitle.trim() || !pasteBody.trim()) {
        setError('Please enter both an article headline and body text.');
        return;
      }
      const paragraphs = pasteBody
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      const wordCount = pasteBody.trim().split(/\s+/).length;
      const readMinutes = Math.max(1, Math.round(wordCount / 220));
      const article: NewsArticle = {
        id: `pasted-${Date.now()}`,
        title: pasteTitle.trim(),
        source: pasteSource.trim() || 'Pasted Article',
        author: 'Custom Import',
        publishedAt: 'Just now',
        category: 'Custom',
        readTime: `${readMinutes} min read`,
        summary: paragraphs[0]?.slice(0, 220) || pasteTitle.trim(),
        paragraphs,
        starterQuestions: [
          'What are the core stakes in this article?',
          'What counterarguments should I consider?',
          'Help me sharpen my opinion on this story',
        ],
        isCustom: true,
      };
      onArticleImported(article);
      resetAndClose();
      return;
    }

    setLoading(true);
    try {
      const article = await importLiveArticle(
        mode === 'url'
          ? { mode: 'url', url: urlInput.trim() }
          : { mode: 'topic', topic: topicInput.trim() }
      );
      onArticleImported(article);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to import article.');
    } finally {
      setLoading(false);
    }
  }

  function resetAndClose() {
    setError(null);
    setUrlInput('');
    setTopicInput('');
    setPasteTitle('');
    setPasteSource('');
    setPasteBody('');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-sheet-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        {/* Android bottom-sheet grab handle */}
        <div className="pt-3 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="import-sheet-title" className="font-editorial text-xl font-semibold text-[#11161D]">
            Add a News Story
          </h2>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close dialog"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4B5563] hover:bg-slate-100 hover:text-[#11161D]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-5">
          {/* Interactive Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('url');
                setError(null);
              }}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'url' ? 'bg-white text-[#11161D] shadow-xs' : 'text-[#4B5563] hover:text-[#11161D]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Article URL</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('topic');
                setError(null);
              }}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'topic' ? 'bg-white text-[#11161D] shadow-xs' : 'text-[#4B5563] hover:text-[#11161D]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Live Topic</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('paste');
                setError(null);
              }}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'paste' ? 'bg-white text-[#11161D] shadow-xs' : 'text-[#4B5563] hover:text-[#11161D]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Paste Text</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'url' && (
              <div>
                <label htmlFor="article-url" className="block text-xs font-semibold text-[#11161D]">
                  News Article Link
                </label>
                <p className="mt-1 text-xs text-[#64748B]">
                  Gemini reads the webpage and prepares a clean editorial view ready to discuss.
                </p>
                <input
                  id="article-url"
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.reuters.com/..."
                  className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
                />
              </div>
            )}

            {mode === 'topic' && (
              <div>
                <label htmlFor="news-topic" className="block text-xs font-semibold text-[#11161D]">
                  Current Issue or Breaking Topic
                </label>
                <p className="mt-1 text-xs text-[#64748B]">
                  Gemini researches live coverage via Google Search and writes a sourced briefing you can debate.
                </p>
                <input
                  id="news-topic"
                  type="text"
                  required
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="e.g., Global semiconductor tariffs, EV battery recycling rules"
                  className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
                />
              </div>
            )}

            {mode === 'paste' && (
              <div className="space-y-3.5">
                <div>
                  <label htmlFor="paste-title" className="block text-xs font-semibold text-[#11161D]">
                    Headline
                  </label>
                  <input
                    id="paste-title"
                    type="text"
                    required
                    value={pasteTitle}
                    onChange={(e) => setPasteTitle(e.target.value)}
                    placeholder="Enter the article headline"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="paste-source" className="block text-xs font-semibold text-[#11161D]">
                    Publication (optional)
                  </label>
                  <input
                    id="paste-source"
                    type="text"
                    value={pasteSource}
                    onChange={(e) => setPasteSource(e.target.value)}
                    placeholder="e.g., Financial Times, Local Gazette"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="paste-body" className="block text-xs font-semibold text-[#11161D]">
                    Article Text
                  </label>
                  <textarea
                    id="paste-body"
                    required
                    rows={5}
                    value={pasteBody}
                    onChange={(e) => setPasteBody(e.target.value)}
                    placeholder="Paste the news article paragraphs here..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-[#4B5563] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-60 active:scale-[0.98]"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {loading
                    ? mode === 'topic'
                      ? 'Researching...'
                      : 'Importing...'
                    : mode === 'paste'
                      ? 'Open in Reader'
                      : mode === 'topic'
                        ? 'Create News Brief'
                        : 'Import Article'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
