import { Check, Copy, Download, Share2, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { SavedPostDraft } from '../types';
import { downloadTextFile, slugifyFilename } from '../utils/substackExport';

interface SavedDraftsSheetProps {
  open: boolean;
  drafts: SavedPostDraft[];
  onClose: () => void;
  onDeleteDraft: (id: string) => void;
  onNotify: (msg: string) => void;
}

const PLATFORM_LABELS: Record<string, string> = {
  x: 'X / Twitter',
  linkedin: 'LinkedIn',
  threads: 'Threads',
  quote: 'Quote Card',
  substack: 'Substack Draft',
};

export function SavedDraftsSheet({
  open,
  drafts,
  onClose,
  onDeleteDraft,
  onNotify,
}: SavedDraftsSheetProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  async function handleCopy(draft: SavedPostDraft) {
    try {
      await navigator.clipboard.writeText(draft.content);
      setCopiedId(draft.id);
      onNotify('Draft copied to clipboard.');
      window.setTimeout(() => setCopiedId((prev) => (prev === draft.id ? null : prev)), 1600);
    } catch {
      onNotify('Unable to copy draft.');
    }
  }

  async function handleShare(draft: SavedPostDraft) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: draft.articleTitle, text: draft.content });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await handleCopy(draft);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saved-drafts-title"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="pt-3 sm:hidden">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="saved-drafts-title" className="font-editorial text-xl font-semibold text-[#11161D]">
              Saved Social Drafts
            </h2>
            <p className="text-xs text-[#64748B] font-mono tabular-nums">
              {drafts.length} {drafts.length === 1 ? 'post' : 'posts'} saved on this device
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved drafts"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#4B5563] hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-3 overflow-y-auto p-5">
          {drafts.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">
              No saved posts yet. Generate a post in Post Studio and tap Save Draft.
            </p>
          ) : (
            drafts.map((draft) => (
              <article
                key={draft.id}
                className="rounded-2xl border border-slate-200/90 bg-[#F9FAFB] p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="font-semibold text-[#1E40AF]">
                    {PLATFORM_LABELS[draft.platform] || draft.platform}
                  </span>
                  <span className="font-mono tabular-nums">{draft.createdAt}</span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#4B5563] truncate">
                  {draft.articleTitle}
                </p>
                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-[#11161D]">
                  {draft.content}
                </p>
                <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleShare(draft)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#11161D] px-3 text-xs font-semibold text-white hover:bg-[#1E293B]"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(draft)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#11161D] hover:bg-slate-50"
                    >
                      {copiedId === draft.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    {draft.platform === 'substack' && (
                      <button
                        type="button"
                        onClick={() => {
                          downloadTextFile(
                            `${slugifyFilename(draft.articleTitle)}-substack-draft.md`,
                            draft.content,
                            'text/markdown;charset=utf-8'
                          );
                          onNotify('Downloaded Substack Markdown draft (.md).');
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#1E40AF] hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>.md</span>
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    aria-label="Delete draft"
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#64748B] hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
