export interface Citation {
  url: string;
  title?: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  source: string;
  author: string;
  publishedAt: string;
  category: string;
  readTime: string;
  imageUrl?: string;
  imageAlt?: string;
  summary: string;
  paragraphs: string[];
  starterQuestions: string[];
  sourceUrl?: string;
  citations?: Citation[];
  isCustom?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  quotedPassage?: string;
  timestamp: string;
}

export interface PerspectiveItem {
  id: string;
  label: string;
  headline: string;
  reasoning: string;
  tradeoff: string;
  discussionPrompt: string;
}

export interface PerspectivesAnalysis {
  centralQuestion: string;
  keyFacts: string[];
  perspectives: PerspectiveItem[];
}

export interface QuoteCardData {
  quote: string;
  attribution: string;
  caption: string;
}

export interface SubstackSection {
  heading: string;
  paragraphs: string[];
}

export interface SubstackDraft {
  title: string;
  subtitle: string;
  lede: string;
  sections: SubstackSection[];
  pullQuote: string;
  keyTakeaways: string[];
  closingPrompt: string;
  sourceCredit: string;
}

export interface SocialPostsBundle {
  summaryTakeaways: string[];
  xSingle: string;
  xThread: string[];
  linkedIn: string;
  threads: string;
  quoteCard: QuoteCardData;
  substackDraft?: SubstackDraft;
}

export type PostTone = 'Sharp & Analytical' | 'Conversational' | 'Bold & Persuasive' | 'Measured & Balanced';

export type SocialPlatform = 'x' | 'linkedin' | 'threads' | 'quote' | 'substack';

export interface SavedPostDraft {
  id: string;
  articleId: string;
  articleTitle: string;
  platform: SocialPlatform;
  content: string;
  createdAt: string;
}

export type ActiveTab = 'feed' | 'discuss' | 'perspectives' | 'posts';
