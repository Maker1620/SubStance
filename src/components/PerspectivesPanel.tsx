import { Check, MessageSquare, Plus, RefreshCw, Scale } from 'lucide-react';
import { PerspectiveItem, PerspectivesAnalysis } from '../types';

interface PerspectivesPanelProps {
  analysis: PerspectivesAnalysis | null;
  loading: boolean;
  error: string | null;
  adoptedIds: string[];
  onLoadPerspectives: () => void;
  onToggleAdopt: (item: PerspectiveItem) => void;
  onAskPerspective: (prompt: string) => void;
  onGoToPosts: () => void;
}

export function PerspectivesPanel({
  analysis,
  loading,
  error,
  adoptedIds,
  onLoadPerspectives,
  onToggleAdopt,
  onAskPerspective,
  onGoToPosts,
}: PerspectivesPanelProps) {
  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#11161D]">
              Mapping Perspectives
            </h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Google Gemini is unpacking the competing viewpoints and trade-offs in this story.
            </p>
          </div>
          <RefreshCw className="h-5 w-5 animate-spin text-[#1E40AF]" aria-hidden="true" />
        </div>

        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="rounded-xl border border-slate-100 bg-[#F7F8FA] p-4 animate-pulse">
              <div className="h-3 w-28 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-full rounded bg-slate-200/70" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6">
        <h2 className="font-editorial text-lg font-semibold text-[#11161D]">
          Unable to load perspectives
        </h2>
        <p className="mt-2 text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={onLoadPerspectives}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#11161D] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E293B]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1E40AF]">
          <Scale className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-editorial mt-4 text-xl font-semibold text-[#11161D]">
          Explore Multiple Perspectives
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#4B5563]">
          Have Gemini break this article down into distinct stakeholder arguments, blind spots, and factual stakes—then pin the angles that resonate with your view.
        </p>
        <button
          type="button"
          onClick={onLoadPerspectives}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E40AF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] active:scale-[0.98]"
        >
          <span>Analyze Viewpoints with Gemini</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Central Question + Grounded Key Facts */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#1E40AF]">Central Debate</p>
            <h2 className="font-editorial mt-1 text-xl font-semibold leading-snug text-[#11161D]">
              {analysis.centralQuestion}
            </h2>
          </div>
          <button
            type="button"
            onClick={onLoadPerspectives}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#4B5563] hover:bg-slate-50 hover:text-[#11161D] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>

        {analysis.keyFacts?.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold text-[#64748B]">Grounded Facts from the Article</h3>
            <ul className="mt-2.5 space-y-2">
              {analysis.keyFacts.map((fact, idx) => (
                <li key={idx} className="flex gap-2.5 text-sm leading-relaxed text-[#374151]">
                  <span className="font-mono text-xs font-medium text-[#1E40AF] tabular-nums pt-0.5">
                    0{idx + 1}.
                  </span>
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Stakeholder Viewpoint Cards */}
      <section aria-label="Stakeholder perspectives" className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-editorial text-lg font-semibold text-[#11161D]">
            Competing Angles
          </h3>
          {adoptedIds.length > 0 && (
            <button
              type="button"
              onClick={onGoToPosts}
              className="text-xs font-semibold text-[#1E40AF] hover:underline whitespace-nowrap shrink-0"
            >
              Use <span className="font-mono tabular-nums">{adoptedIds.length}</span> pinned in Post Studio
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4">
          {analysis.perspectives.map((item, idx) => {
            const isAdopted = adoptedIds.includes(item.id);
            return (
              <div
                key={item.id || idx}
                className={`rounded-2xl border bg-white p-5 transition-colors ${
                  isAdopted ? 'border-[#1E40AF] bg-[#F8FAFF]' : 'border-slate-200/90'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#1E40AF]">
                    0{idx + 1}. {item.label}
                  </span>
                  {isAdopted && (
                    <span className="text-xs font-medium text-[#1E40AF]">
                      Added to your stance
                    </span>
                  )}
                </div>

                <h4 className="font-editorial mt-2 text-lg font-semibold leading-snug text-[#11161D]">
                  {item.headline}
                </h4>

                <p className="mt-2 text-sm leading-relaxed text-[#374151]">
                  {item.reasoning}
                </p>

                <p className="mt-3 rounded-xl bg-[#F7F8FA] px-3.5 py-2.5 text-xs leading-relaxed text-[#4B5563]">
                  <span className="font-semibold text-[#11161D]">Key trade-off: </span>
                  {item.tradeoff}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleAdopt(item)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors active:scale-[0.98] whitespace-nowrap shrink-0 ${
                      isAdopted
                        ? 'bg-[#1E40AF] text-white hover:bg-[#1E3A8A]'
                        : 'border border-slate-200 bg-white text-[#11161D] hover:bg-slate-50'
                    }`}
                  >
                    {isAdopted ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pinned to Stance</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Include in My Stance</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onAskPerspective(item.discussionPrompt)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-slate-50 hover:text-[#11161D] active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#1E40AF]" aria-hidden="true" />
                    <span>Discuss with Gemini</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
