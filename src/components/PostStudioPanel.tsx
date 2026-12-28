import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Share2,
  Wand2,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  NewsArticle,
  PerspectiveItem,
  PostTone,
  SocialPlatform,
  SocialPostsBundle,
  SubstackDraft,
} from '../types';
import {
  extractUserStance,
  generateSocialPosts,
  generateSubstackDraft,
  refineSinglePost,
} from '../services/geminiClient';
import {
  copyRichSubstackDraft,
  downloadTextFile,
  formatStandaloneSubstackHtml,
  formatSubstackHtmlBody,
  formatSubstackMarkdown,
  markdownToSimpleHtml,
  slugifyFilename,
} from '../utils/substackExport';

interface PostStudioPanelProps {
  article: NewsArticle;
  messages: ChatMessage[];
  adoptedPerspectives: PerspectiveItem[];
  pinnedTakeaways: string[];
  stanceStatement: string;
  onChangeStance: (val: string) => void;
  onAddTakeaway: (val: string) => void;
  onRemoveTakeaway: (idx: number) => void;
  onReplaceTakeaways: (items: string[]) => void;
  postsBundle: SocialPostsBundle | null;
  onUpdateBundle: (bundle: SocialPostsBundle | null) => void;
  onSaveDraft: (platform: SocialPlatform, content: string) => void;
  onNotify: (msg: string) => void;
}

const TONES: PostTone[] = [
  'Sharp & Analytical',
  'Conversational',
  'Bold & Persuasive',
  'Measured & Balanced',
];

const PLATFORMS: Array<{ id: SocialPlatform; label: string; limit?: number }> = [
  { id: 'x', label: 'X / Twitter', limit: 280 },
  { id: 'linkedin', label: 'LinkedIn', limit: 3000 },
  { id: 'threads', label: 'Threads', limit: 500 },
  { id: 'quote', label: 'Quote Card' },
  { id: 'substack', label: 'Substack' },
];

export function PostStudioPanel({
  article,
  messages,
  adoptedPerspectives,
  pinnedTakeaways,
  stanceStatement,
  onChangeStance,
  onAddTakeaway,
  onRemoveTakeaway,
  onReplaceTakeaways,
  postsBundle,
  onUpdateBundle,
  onSaveDraft,
  onNotify,
}: PostStudioPanelProps) {
  const [tone, setTone] = useState<PostTone>('Sharp & Analytical');
  const [includeHashtags, setIncludeHashtags] = useState(false);
  const [activePlatform, setActivePlatform] = useState<SocialPlatform>('x');
  const [xMode, setXMode] = useState<'single' | 'thread'>('single');
  const [substackView, setSubstackView] = useState<'preview' | 'markdown'>('preview');
  const [substackMarkdownEdit, setSubstackMarkdownEdit] = useState<string>('');
  const [newTakeawayInput, setNewTakeawayInput] = useState('');

  const [extracting, setExtracting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingSubstack, setGeneratingSubstack] = useState(false);
  const [refining, setRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Clear stale error when article changes
  useEffect(() => {
    setError(null);
    setSubstackMarkdownEdit('');
  }, [article.id]);

  // Sync markdown editor text whenever a fresh Substack draft is stored on the bundle
  useEffect(() => {
    if (postsBundle?.substackDraft) {
      setSubstackMarkdownEdit(formatSubstackMarkdown(postsBundle.substackDraft, article));
    } else {
      setSubstackMarkdownEdit('');
    }
  }, [postsBundle?.substackDraft, article]);

  async function handleExtractStance() {
    setExtracting(true);
    setError(null);
    try {
      const result = await extractUserStance({
        article,
        messages,
        adoptedPerspectives,
      });
      if (result.stanceStatement) {
        onChangeStance(result.stanceStatement);
      }
      if (Array.isArray(result.takeaways) && result.takeaways.length > 0) {
        onReplaceTakeaways(result.takeaways);
      }
      onNotify('Synthesized your stance and takeaways from the discussion.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to extract stance.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleGeneratePosts() {
    setGenerating(true);
    setError(null);
    try {
      const bundle = await generateSocialPosts({
        article,
        messages,
        stanceStatement,
        takeaways: pinnedTakeaways,
        adoptedPerspectives,
        tone,
        includeHashtags,
      });
      onUpdateBundle(bundle);
      if (pinnedTakeaways.length === 0 && bundle.summaryTakeaways?.length) {
        onReplaceTakeaways(bundle.summaryTakeaways);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate social posts.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerateSubstackDraft(seedPost?: string) {
    if (!postsBundle) return;
    setActivePlatform('substack');
    setGeneratingSubstack(true);
    setError(null);
    try {
      const draft: SubstackDraft = await generateSubstackDraft({
        article,
        messages,
        stanceStatement,
        takeaways: pinnedTakeaways,
        adoptedPerspectives,
        seedPost,
        tone,
      });
      onUpdateBundle({ ...postsBundle, substackDraft: draft });
      setSubstackMarkdownEdit(formatSubstackMarkdown(draft, article));
      setSubstackView('preview');
      onNotify('Substack draft article ready to export.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate Substack draft.');
    } finally {
      setGeneratingSubstack(false);
    }
  }

  async function handleCopyForSubstack() {
    if (!postsBundle?.substackDraft) return;
    const isCustomMd =
      substackView === 'markdown' ||
      substackMarkdownEdit.trim() !==
        formatSubstackMarkdown(postsBundle.substackDraft, article).trim();
    const plain = substackMarkdownEdit || formatSubstackMarkdown(postsBundle.substackDraft, article);
    const html = isCustomMd
      ? markdownToSimpleHtml(plain)
      : formatSubstackHtmlBody(postsBundle.substackDraft, article);
    try {
      const mode = await copyRichSubstackDraft(html, plain);
      setCopiedKey('substack-rich');
      onNotify(
        mode === 'rich'
          ? 'Copied rich draft — paste straight into Substack.'
          : 'Copied Markdown draft to clipboard.'
      );
      window.setTimeout(
        () => setCopiedKey((prev) => (prev === 'substack-rich' ? null : prev)),
        2000
      );
    } catch {
      onNotify('Unable to copy draft—try downloading the .md file instead.');
    }
  }

  function handleDownloadSubstackMarkdown() {
    if (!postsBundle?.substackDraft) return;
    const md = substackMarkdownEdit || formatSubstackMarkdown(postsBundle.substackDraft, article);
    const slug = slugifyFilename(postsBundle.substackDraft.title);
    downloadTextFile(`${slug}-substack-draft.md`, md, 'text/markdown;charset=utf-8');
    onNotify('Downloaded Substack Markdown draft (.md).');
  }

  function handleDownloadSubstackHtml() {
    if (!postsBundle?.substackDraft) return;
    const isCustomMd =
      substackMarkdownEdit.trim() !==
      formatSubstackMarkdown(postsBundle.substackDraft, article).trim();
    const html = isCustomMd
      ? `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${postsBundle.substackDraft.title}</title></head><body>${markdownToSimpleHtml(substackMarkdownEdit)}</body></html>`
      : formatStandaloneSubstackHtml(postsBundle.substackDraft, article);
    const slug = slugifyFilename(postsBundle.substackDraft.title);
    downloadTextFile(`${slug}-substack-draft.html`, html, 'text/html;charset=utf-8');
    onNotify('Downloaded Substack HTML draft (.html).');
  }

  function getActiveEditableText(): string {
    if (!postsBundle) return '';
    if (activePlatform === 'x') {
      return xMode === 'single' ? postsBundle.xSingle : postsBundle.xThread.join('\n\n---\n\n');
    }
    if (activePlatform === 'linkedin') return postsBundle.linkedIn;
    if (activePlatform === 'threads') return postsBundle.threads;
    if (activePlatform === 'substack') {
      if (substackMarkdownEdit) return substackMarkdownEdit;
      return postsBundle.substackDraft
        ? formatSubstackMarkdown(postsBundle.substackDraft, article)
        : '';
    }
    return `${postsBundle.quoteCard.quote}\n\n${postsBundle.quoteCard.caption}`;
  }

  function updateActiveText(newText: string) {
    if (!postsBundle) return;
    if (activePlatform === 'x') {
      if (xMode === 'single') {
        onUpdateBundle({ ...postsBundle, xSingle: newText });
      } else {
        const parts = newText.split(/\n*---\n*/).map((s) => s.trim());
        onUpdateBundle({ ...postsBundle, xThread: parts });
      }
    } else if (activePlatform === 'linkedin') {
      onUpdateBundle({ ...postsBundle, linkedIn: newText });
    } else if (activePlatform === 'threads') {
      onUpdateBundle({ ...postsBundle, threads: newText });
    } else if (activePlatform === 'substack') {
      setSubstackMarkdownEdit(newText);
    }
  }

  async function handleRefine(instruction: string) {
    if (!postsBundle) return;
    setRefining(true);
    setError(null);
    try {
      const targetText =
        activePlatform === 'quote' ? postsBundle.quoteCard.caption : getActiveEditableText();
      const revised = await refineSinglePost({
        platform: activePlatform === 'x' && xMode === 'thread' ? 'x-thread' : activePlatform,
        currentText: targetText,
        instruction,
        articleTitle: article.title,
        stanceStatement,
      });
      if (activePlatform === 'quote') {
        onUpdateBundle({
          ...postsBundle,
          quoteCard: { ...postsBundle.quoteCard, caption: revised },
        });
      } else {
        updateActiveText(revised);
      }
      onNotify(`Refined draft: ${instruction}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refine post.');
    } finally {
      setRefining(false);
    }
  }

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Copied to clipboard.');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onNotify('Copy failed—select the text manually to copy.');
    }
  }

  async function handleShare(text: string) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: article.title,
          text,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await handleCopy(text, 'share-fallback');
  }

  function handleDownloadQuoteCard() {
    if (!postsBundle) return;
    const canvas = document.createElement('canvas');
    const size = 1080;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#11161D';
    ctx.fillRect(0, 0, size, size);

    // Subtle top rule
    ctx.fillStyle = '#1E40AF';
    ctx.fillRect(96, 112, 96, 8);

    // Category / Source header
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${article.category}  ·  ${article.source}`, 96, 176);

    // Wrapped editorial quote
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 54px "Fraunces", Georgia, serif';
    const quoteText = `“${postsBundle.quoteCard.quote}”`;
    const maxWidth = size - 192;
    const words = quoteText.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    let y = 310;
    const lineHeight = 76;
    for (const line of lines.slice(0, 7)) {
      ctx.fillText(line, 96, y);
      y += lineHeight;
    }

    // Bottom divider + attribution
    ctx.fillStyle = '#334155';
    ctx.fillRect(96, size - 210, size - 192, 2);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(postsBundle.quoteCard.attribution || 'My Takeaway', 96, size - 148);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 24px "Plus Jakarta Sans", system-ui, sans-serif';
    const truncatedTitle =
      article.title.length > 68 ? `${article.title.slice(0, 65)}…` : article.title;
    ctx.fillText(truncatedTitle, 96, size - 102);

    const link = document.createElement('a');
    link.download = `stance-quote-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('Downloaded 1080×1080 quote card PNG.');
  }

  function handleAddManualTakeaway(e: React.FormEvent) {
    e.preventDefault();
    if (!newTakeawayInput.trim()) return;
    onAddTakeaway(newTakeawayInput.trim());
    setNewTakeawayInput('');
  }

  const activePlatformMeta = PLATFORMS.find((p) => p.id === activePlatform);
  const currentDraftText = getActiveEditableText();
  const charCount =
    activePlatform === 'x' && xMode === 'thread' && postsBundle
      ? Math.max(...postsBundle.xThread.map((t) => t.length), 0)
      : currentDraftText.length;
  const overLimit = activePlatformMeta?.limit ? charCount > activePlatformMeta.limit : false;

  return (
    <div className="space-y-5">
      {/* Step 1: Shape Your Opinion & Takeaways */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#11161D]">
              Your Stance &amp; Key Takeaways
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Shape the core opinion you want your social posts to amplify.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExtractStance}
            disabled={extracting}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-[#F8FAFF] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {extracting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{extracting ? 'Synthesizing…' : 'Extract from Discussion'}</span>
          </button>
        </div>

        <div className="mt-4">
          <label htmlFor="stance-input" className="block text-xs font-semibold text-[#11161D]">
            Your Core Opinion
          </label>
          <textarea
            id="stance-input"
            rows={2}
            value={stanceStatement}
            onChange={(e) => onChangeStance(e.target.value)}
            placeholder="e.g., Dynamic congestion pricing works only if revenue immediately upgrades outer-ring transit and protects shift workers…"
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-[#F9FAFB] px-3.5 py-2.5 text-sm leading-relaxed text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Pinned Perspectives Context */}
        {adoptedPerspectives.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <p className="text-xs font-semibold text-[#64748B]">
              Pinned Perspectives Included ({adoptedPerspectives.length})
            </p>
            <ul className="mt-2 space-y-1.5">
              {adoptedPerspectives.map((p) => (
                <li key={p.id} className="text-xs text-[#374151]">
                  <span className="font-semibold text-[#1E40AF]">{p.label}:</span> {p.headline}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Editable Key Takeaways */}
        <div className="mt-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold text-[#11161D]">Key Takeaways to Emphasize</p>
          {pinnedTakeaways.length > 0 ? (
            <ul className="mt-2.5 space-y-2">
              {pinnedTakeaways.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3.5 py-2.5 text-xs leading-relaxed text-[#1F2937]"
                >
                  <span>
                    <span className="mr-1.5 font-mono font-semibold text-[#1E40AF] tabular-nums">
                      0{idx + 1}.
                    </span>
                    {item}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveTakeaway(idx)}
                    aria-label="Remove takeaway"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-200 hover:text-[#11161D]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-xs text-[#64748B]">
              Pin insights during your Gemini chat, tap “Extract from Discussion”, or add one below.
            </p>
          )}

          <form onSubmit={handleAddManualTakeaway} className="mt-3 flex gap-2">
            <input
              type="text"
              value={newTakeawayInput}
              onChange={(e) => setNewTakeawayInput(e.target.value)}
              placeholder="Add a key point you want highlighted…"
              className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#11161D] placeholder:text-slate-400 focus:border-[#1E40AF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newTakeawayInput.trim()}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#11161D] hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Tone & Generate Bar */}
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold text-[#11161D]">Voice &amp; Tone</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TONES.map((t) => {
              const active = tone === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTone(t)}
                  className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                    active
                      ? 'border-[#1E40AF] bg-[#EFF6FF] text-[#1E40AF]'
                      : 'border-slate-200 bg-white text-[#4B5563] hover:text-[#11161D]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-medium text-[#374151]">
              <input
                type="checkbox"
                checked={includeHashtags}
                onChange={(e) => setIncludeHashtags(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#1E40AF] focus:ring-[#1E40AF]"
              />
              <span>Include relevant hashtags</span>
            </label>

            <button
              type="button"
              onClick={handleGeneratePosts}
              disabled={generating}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A8A] disabled:opacity-60 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {generating
                  ? 'Drafting Posts…'
                  : postsBundle
                    ? 'Regenerate Posts'
                    : 'Generate Ready-to-Share Posts'}
              </span>
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </p>
        )}
      </section>

      {/* Step 2: Generated Social Media Posts */}
      {postsBundle && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
          {/* Platform Tabs */}
          <div className="border-b border-slate-100 p-3 sm:px-5">
            <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 sm:grid sm:grid-cols-5">
              {PLATFORMS.map((platform) => {
                const active = activePlatform === platform.id;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => setActivePlatform(platform.id)}
                    className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-2 sm:truncate ${
                      active
                        ? 'bg-white text-[#11161D] shadow-xs'
                        : 'text-[#4B5563] hover:text-[#11161D]'
                    }`}
                  >
                    {platform.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {/* X Single vs Thread toggle */}
            {activePlatform === 'x' && (
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setXMode('single')}
                    className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      xMode === 'single' ? 'bg-white text-[#11161D] shadow-xs' : 'text-[#4B5563]'
                    }`}
                  >
                    Single Post
                  </button>
                  <button
                    type="button"
                    onClick={() => setXMode('thread')}
                    className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      xMode === 'thread' ? 'bg-white text-[#11161D] shadow-xs' : 'text-[#4B5563]'
                    }`}
                  >
                    3-Post Thread
                  </button>
                </div>

                <span
                  className={`font-mono text-xs tabular-nums ${
                    overLimit ? 'font-semibold text-red-700' : 'text-[#64748B]'
                  }`}
                >
                  {xMode === 'thread' ? 'Longest post: ' : ''}
                  {charCount} / 280 · {overLimit ? 'Over limit' : 'Ready'}
                </span>
              </div>
            )}

            {/* Character Counter for LinkedIn & Threads */}
            {(activePlatform === 'linkedin' || activePlatform === 'threads') &&
              activePlatformMeta?.limit && (
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#11161D]">Editable Post Draft</span>
                  <span
                    className={`font-mono tabular-nums ${
                      overLimit ? 'font-semibold text-red-700' : 'text-[#64748B]'
                    }`}
                  >
                    {charCount} / {activePlatformMeta.limit} · {overLimit ? 'Over limit' : 'Ready'}
                  </span>
                </div>
              )}

            {/* Platform Content Area */}
            {activePlatform === 'substack' ? (
              <div className="space-y-4">
                {generatingSubstack ? (
                  <div className="rounded-2xl border border-slate-100 bg-[#F7F8FA] p-6 text-center">
                    <Loader2
                      className="mx-auto h-6 w-6 animate-spin text-[#1E40AF]"
                      aria-hidden="true"
                    />
                    <p className="font-editorial mt-3 text-lg font-semibold text-[#11161D]">
                      Drafting Your Substack Article
                    </p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Expanding your stance and takeaways into a structured newsletter essay…
                    </p>
                  </div>
                ) : !postsBundle.substackDraft ? (
                  <div className="rounded-2xl border border-slate-200/80 bg-[#F9FAFB] p-6 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1E40AF]">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-editorial mt-3 text-lg font-semibold text-[#11161D]">
                      Turn Your Take into a Substack Draft
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#4B5563]">
                      Expand your stance, discussion highlights, and takeaways into a formatted Substack article ready to paste into Substack’s editor or export as Markdown and HTML.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleGenerateSubstackDraft(postsBundle.linkedIn || postsBundle.xSingle)}
                      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E3A8A] active:scale-[0.98]"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      <span>Generate Substack Draft Article</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Preview / Edit Markdown bar + word count */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-lg bg-slate-100 p-1">
                        <button
                          type="button"
                          onClick={() => setSubstackView('preview')}
                          className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            substackView === 'preview'
                              ? 'bg-white text-[#11161D] shadow-xs'
                              : 'text-[#4B5563]'
                          }`}
                        >
                          Newsletter Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubstackView('markdown')}
                          className={`min-h-[36px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                            substackView === 'markdown'
                              ? 'bg-white text-[#11161D] shadow-xs'
                              : 'text-[#4B5563]'
                          }`}
                        >
                          Edit Markdown
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                          {
                            (substackMarkdownEdit || formatSubstackMarkdown(postsBundle.substackDraft, article))
                              .trim()
                              .split(/\s+/)
                              .filter(Boolean).length
                          }{' '}
                          words ·{' '}
                          {Math.max(
                            2,
                            Math.round(
                              (substackMarkdownEdit || formatSubstackMarkdown(postsBundle.substackDraft, article))
                                .trim()
                                .split(/\s+/)
                                .filter(Boolean).length / 220
                            )
                          )}{' '}
                          min read
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleGenerateSubstackDraft(postsBundle.linkedIn || postsBundle.xSingle)
                          }
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-[#4B5563] hover:bg-slate-50 hover:text-[#11161D] whitespace-nowrap shrink-0"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          <span>Redraft</span>
                        </button>
                      </div>
                    </div>

                    {substackView === 'preview' ? (
                      <article className="rounded-2xl border border-slate-200/80 bg-[#FCFDFF] p-5 sm:p-7 space-y-5">
                        <header className="border-b border-slate-200/70 pb-4">
                          <p className="text-xs font-medium text-[#64748B]">
                            Substack Draft · {article.category}
                          </p>
                          <h3 className="font-editorial mt-2 text-2xl font-semibold leading-tight text-[#11161D]">
                            {postsBundle.substackDraft.title}
                          </h3>
                          <p className="mt-2 text-[15px] leading-relaxed text-[#4B5563]">
                            {postsBundle.substackDraft.subtitle}
                          </p>
                        </header>

                        <p className="text-[15px] leading-[1.7] text-[#1F2937]">
                          {postsBundle.substackDraft.lede}
                        </p>

                        {postsBundle.substackDraft.sections.map((sec, sIdx) => (
                          <div key={sIdx} className="space-y-2.5">
                            <h4 className="font-editorial text-lg font-semibold text-[#11161D]">
                              {sec.heading}
                            </h4>
                            {sec.paragraphs.map((para, pIdx) => (
                              <p key={pIdx} className="text-[15px] leading-[1.7] text-[#1F2937]">
                                {para}
                              </p>
                            ))}
                          </div>
                        ))}

                        {postsBundle.substackDraft.pullQuote && (
                          <blockquote className="rounded-xl bg-[#F3F5F9] px-5 py-4 font-editorial text-base italic leading-relaxed text-[#11161D]">
                            “{postsBundle.substackDraft.pullQuote}”
                          </blockquote>
                        )}

                        {postsBundle.substackDraft.keyTakeaways.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <h4 className="font-editorial text-base font-semibold text-[#11161D]">
                              Key Takeaways
                            </h4>
                            <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-[#1F2937] marker:text-[#1E40AF]">
                              {postsBundle.substackDraft.keyTakeaways.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <footer className="space-y-2 border-t border-slate-200/70 pt-4 text-sm text-[#374151]">
                          <p>
                            <strong className="font-semibold text-[#11161D]">Over to you: </strong>
                            {postsBundle.substackDraft.closingPrompt}
                          </p>
                          <p className="text-xs italic text-[#64748B]">
                            {postsBundle.substackDraft.sourceCredit}
                          </p>
                        </footer>
                      </article>
                    ) : (
                      <textarea
                        rows={16}
                        value={substackMarkdownEdit}
                        onChange={(e) => setSubstackMarkdownEdit(e.target.value)}
                        aria-label="Substack draft Markdown editor"
                        className="w-full rounded-xl border border-slate-200 bg-[#F9FAFB] p-4 font-mono text-xs leading-relaxed text-[#11161D] focus:border-[#1E40AF] focus:bg-white focus:outline-none"
                      />
                    )}
                  </>
                )}
              </div>
            ) : activePlatform === 'quote' ? (
              <div className="space-y-4">
                {/* Visual Editorial Quote Card */}
                <div className="rounded-2xl bg-[#11161D] p-6 text-white sm:p-8">
                  <div className="h-1 w-10 bg-[#3B82F6]" />
                  <p className="mt-4 text-xs font-medium text-slate-400">
                    {article.category} · {article.source}
                  </p>
                  <blockquote className="font-editorial mt-4 text-xl font-semibold leading-snug text-white sm:text-2xl">
                    “{postsBundle.quoteCard.quote}”
                  </blockquote>
                  <div className="mt-6 border-t border-slate-800 pt-4">
                    <p className="text-xs font-semibold text-slate-200">
                      {postsBundle.quoteCard.attribution}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">{article.title}</p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="quote-caption"
                    className="block text-xs font-semibold text-[#11161D]"
                  >
                    Accompanying Caption
                  </label>
                  <textarea
                    id="quote-caption"
                    rows={3}
                    value={postsBundle.quoteCard.caption}
                    onChange={(e) =>
                      onUpdateBundle({
                        ...postsBundle,
                        quoteCard: { ...postsBundle.quoteCard, caption: e.target.value },
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F9FAFB] p-3.5 text-sm leading-relaxed text-[#11161D] focus:border-[#1E40AF] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ) : activePlatform === 'x' && xMode === 'thread' ? (
              <div className="space-y-3">
                {postsBundle.xThread.map((tweet, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-[#F9FAFB] p-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-xs text-[#64748B]">
                      <span className="font-semibold text-[#11161D]">
                        Post {idx + 1} of {postsBundle.xThread.length}
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          tweet.length > 280 ? 'font-semibold text-red-700' : ''
                        }`}
                      >
                        {tweet.length} / 280
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={tweet}
                      onChange={(e) => {
                        const next = [...postsBundle.xThread];
                        next[idx] = e.target.value;
                        onUpdateBundle({ ...postsBundle, xThread: next });
                      }}
                      className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#11161D] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <textarea
                rows={activePlatform === 'linkedin' ? 8 : 5}
                value={currentDraftText}
                onChange={(e) => updateActiveText(e.target.value)}
                aria-label={`${activePlatformMeta?.label} post draft`}
                className="w-full rounded-xl border border-slate-200 bg-[#F9FAFB] p-4 text-[14.5px] leading-relaxed text-[#11161D] focus:border-[#1E40AF] focus:bg-white focus:outline-none"
              />
            )}

            {/* Quick Refinement Buttons (for short-form social platforms) */}
            {activePlatform !== 'substack' && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[#64748B] mr-1">Refine:</span>
                {['Make it punchier', 'Add more nuance', 'Sharpen opening hook'].map((instruction) => (
                  <button
                    key={instruction}
                    type="button"
                    disabled={refining}
                    onClick={() => handleRefine(instruction)}
                    className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:border-[#1E40AF]/50 hover:text-[#1E40AF] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {instruction}
                  </button>
                ))}
                {refining && (
                  <Loader2 className="h-4 w-4 animate-spin text-[#1E40AF]" aria-hidden="true" />
                )}
              </div>
            )}

            {/* Action Bar */}
            {activePlatform === 'substack' ? (
              postsBundle.substackDraft && !generatingSubstack && (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyForSubstack}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#11161D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] active:scale-[0.98] whitespace-nowrap shrink-0"
                    >
                      {copiedKey === 'substack-rich' ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Copied for Substack</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Copy for Substack</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadSubstackMarkdown}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                      <span>Download .md</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadSubstackHtml}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                    >
                      <FileCode2 className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                      <span>Download .html</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSaveDraft('substack', currentDraftText)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                    >
                      <Bookmark className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                      <span>Save Draft</span>
                    </button>

                    <a
                      href="https://substack.com/publish/post"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#1E40AF]/30 bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-blue-100 active:scale-[0.98] whitespace-nowrap shrink-0"
                    >
                      <span>Open Substack Editor</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Tip: Tap <span className="font-medium text-[#11161D]">Copy for Substack</span>, then open Substack’s editor and paste to keep headings, quotes, and bullet points intact.
                  </p>
                </div>
              )
            ) : (
              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => handleShare(currentDraftText)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#11161D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B] active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Share Post</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(currentDraftText, activePlatform)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  {copiedKey === activePlatform ? (
                    <>
                      <Check className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy Text</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSaveDraft(activePlatform, currentDraftText)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <Bookmark className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                  <span>Save Draft</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerateSubstackDraft(currentDraftText)}
                  disabled={generatingSubstack}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#1E40AF]/30 bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#1E40AF] transition-colors hover:bg-blue-100 disabled:opacity-60 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>Export as Substack Draft</span>
                </button>

                {activePlatform === 'quote' && (
                  <button
                    type="button"
                    onClick={handleDownloadQuoteCard}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                    <span>Download PNG</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
