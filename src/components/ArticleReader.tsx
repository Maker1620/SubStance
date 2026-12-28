import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, MessageSquareQuote } from 'lucide-react';
import { NewsArticle } from '../types';
import { EditorialImage } from './EditorialImage';

interface ArticleReaderProps {
  article: NewsArticle;
  onQuoteParagraph: (paragraph: string) => void;
  compactOnMobile?: boolean;
}

export function ArticleReader({
  article,
  onQuoteParagraph,
  compactOnMobile = false,
}: ArticleReaderProps) {
  const [expandedMobile, setExpandedMobile] = useState(!compactOnMobile);

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white">
      {/* Compact mobile toggle header when embedded above discussion/studio */}
      {compactOnMobile && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 lg:hidden">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#1E40AF] truncate">
              {article.source} · {article.readTime}
            </p>
            <h2 className="font-editorial text-sm font-semibold text-[#11161D] truncate">
              {article.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setExpandedMobile((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-medium text-[#11161D] whitespace-nowrap shrink-0"
          >
            <span>{expandedMobile ? 'Hide Article' : 'Read Article'}</span>
            {expandedMobile ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      )}

      <div className={expandedMobile ? 'block' : 'hidden lg:block'}>
        <div className="aspect-[16/9] w-full overflow-hidden">
          <EditorialImage
            src={article.imageUrl}
            alt={article.imageAlt || article.title}
            category={article.category}
            title={article.title}
            className="h-full w-full"
          />
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
            <span className="font-semibold text-[#1E40AF]">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>{article.source}</span>
            <span aria-hidden="true">·</span>
            <span>{article.publishedAt}</span>
            <span aria-hidden="true">·</span>
            <span>{article.readTime}</span>
          </div>

          <h1 className="font-editorial mt-3 text-2xl font-semibold leading-snug text-[#11161D]">
            {article.title}
          </h1>

          <p className="mt-2 text-xs text-[#64748B]">By {article.author}</p>

          <p className="mt-4 rounded-xl bg-[#F7F8FA] p-4 text-[14.5px] font-medium leading-relaxed text-[#1F2937]">
            {article.summary}
          </p>

          <div className="mt-5 space-y-4">
            <p className="text-xs font-medium text-[#64748B]">
              Tap any paragraph to quote it directly into your Gemini discussion.
            </p>
            {article.paragraphs.map((paragraph, idx) => (
              <div
                key={idx}
                className="group relative rounded-xl p-2 -mx-2 transition-colors hover:bg-[#F7F8FA]"
              >
                <p className="max-w-[68ch] text-[15px] leading-[1.68] text-[#1F2937]">
                  {paragraph}
                </p>
                <div className="mt-2 flex justify-end opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => onQuoteParagraph(paragraph)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-[#1E40AF] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Discuss this passage</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(article.sourceUrl || (article.citations && article.citations.length > 0)) && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-[#11161D]">Sources</p>
              <ul className="mt-2 space-y-1.5">
                {article.sourceUrl && (
                  <li>
                    <a
                      href={article.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#1E40AF] hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{article.sourceUrl}</span>
                    </a>
                  </li>
                )}
                {article.citations?.map((c, idx) => (
                  <li key={`${c.url}-${idx}`}>
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#1E40AF] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{c.title || c.url}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
