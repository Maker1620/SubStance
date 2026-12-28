import { useMemo, useState } from 'react';
import { ArrowRight, MessageSquare, Plus, Scale } from 'lucide-react';
import { NewsArticle } from '../types';
import { EditorialImage } from './EditorialImage';

interface ArticleFeedProps {
  articles: NewsArticle[];
  activeArticleId: string;
  onSelectArticle: (articleId: string, targetTab?: 'discuss' | 'perspectives' | 'posts') => void;
  onOpenImport: () => void;
  savedDraftCount: number;
  onOpenSavedDrafts: () => void;
}

export function ArticleFeed({
  articles,
  activeArticleId,
  onSelectArticle,
  onOpenImport,
  savedDraftCount,
  onOpenSavedDrafts,
}: ArticleFeedProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(articles.map((a) => a.category)));
    return ['All', ...unique];
  }, [articles]);

  const filteredArticles = useMemo(() => {
    if (selectedCategory === 'All') return articles;
    return articles.filter((a) => a.category === selectedCategory);
  }, [articles, selectedCategory]);

  const leadArticle = filteredArticles[0];
  const secondaryArticles = filteredArticles.slice(1);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8">
      {/* Editorial Intro + Category Filter Row */}
      <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-[#11161D] sm:text-4xl">
            Read the story. Sharpen your stance.
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4B5563]">
            Pick an article or import any news link to unpack the issue with Google Gemini, compare perspectives, and publish clear takeaways in your own voice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {savedDraftCount > 0 && (
            <button
              type="button"
              onClick={onOpenSavedDrafts}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Saved Posts (<span className="font-mono tabular-nums">{savedDraftCount}</span>)
            </button>
          )}
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A] active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Import URL or Topic</span>
          </button>
        </div>
      </div>

      {/* Interactive Category Segmented Filter */}
      <div
        className="mt-5 flex items-center gap-1 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Filter stories by topic"
      >
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 p-1">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-[#11161D] shadow-xs'
                    : 'text-[#4B5563] hover:text-[#11161D]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lead Story Feature (Balanced 2-Column Split on Desktop) */}
      {leadArticle && (
        <section aria-label="Featured story" className="mt-6">
          <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
            <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
              <div className="relative aspect-[16/9] lg:col-span-6 lg:aspect-auto">
                <EditorialImage
                  src={leadArticle.imageUrl}
                  alt={leadArticle.imageAlt || leadArticle.title}
                  category={leadArticle.category}
                  title={leadArticle.title}
                  className="h-full w-full lg:h-full"
                />
              </div>

              <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#1E40AF]">{leadArticle.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.source}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.readTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.publishedAt}</span>
                  </div>

                  <h2 className="font-editorial mt-3 text-2xl font-semibold leading-snug text-[#11161D] sm:text-[28px]">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(leadArticle.id, 'discuss')}
                      className="text-left transition-colors hover:text-[#1E40AF]"
                    >
                      {leadArticle.title}
                    </button>
                  </h2>

                  <p className="mt-3 text-[15px] leading-relaxed text-[#4B5563]">
                    {leadArticle.summary}
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => onSelectArticle(leadArticle.id, 'discuss')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#11161D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1E293B] active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    <span>Discuss with Gemini</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectArticle(leadArticle.id, 'perspectives')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-[#11161D] transition-colors hover:bg-slate-50 active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <Scale className="h-4 w-4 text-[#1E40AF]" aria-hidden="true" />
                    <span>Explore Perspectives</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Secondary Stories Grid */}
      {secondaryArticles.length > 0 && (
        <section aria-label="More stories" className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-[#11161D]">
              More Stories to Unpack
            </h2>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">
              {secondaryArticles.length} {secondaryArticles.length === 1 ? 'article' : 'articles'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {secondaryArticles.map((article) => {
              const isCurrent = article.id === activeArticleId;
              return (
                <article
                  key={article.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-colors ${
                    isCurrent ? 'border-[#1E40AF]/50' : 'border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectArticle(article.id, 'discuss')}
                    className="group relative aspect-[16/9] w-full overflow-hidden text-left"
                  >
                    <EditorialImage
                      src={article.imageUrl}
                      alt={article.imageAlt || article.title}
                      category={article.category}
                      title={article.title}
                      className="h-full w-full transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]">
                        <span className="font-semibold text-[#1E40AF]">{article.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.source}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.readTime}</span>
                      </div>

                      <h3 className="font-editorial mt-2.5 text-lg font-semibold leading-snug text-[#11161D]">
                        <button
                          type="button"
                          onClick={() => onSelectArticle(article.id, 'discuss')}
                          className="text-left transition-colors hover:text-[#1E40AF]"
                        >
                          {article.title}
                        </button>
                      </h3>

                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4B5563]">
                        {article.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                      <span className="text-xs text-[#64748B]">By {article.author}</span>
                      <button
                        type="button"
                        onClick={() => onSelectArticle(article.id, 'discuss')}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#1E40AF] transition-colors hover:text-[#1E3A8A] whitespace-nowrap shrink-0"
                      >
                        <span>Open Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
