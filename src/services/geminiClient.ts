import {
  ChatMessage,
  NewsArticle,
  PerspectiveItem,
  PerspectivesAnalysis,
  PostTone,
  SocialPostsBundle,
  SubstackDraft,
} from '../types';

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = await res.json();
    return data?.error || `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export async function streamDiscussion(params: {
  article: NewsArticle;
  messages: ChatMessage[];
  userMessage: string;
  focusPassage?: string;
  onDelta: (chunk: string) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const res = await fetch('/api/gemini/discuss', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      article: {
        title: params.article.title,
        source: params.article.source,
        author: params.article.author,
        publishedAt: params.article.publishedAt,
        category: params.article.category,
        summary: params.article.summary,
        paragraphs: params.article.paragraphs,
      },
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      userMessage: params.userMessage,
      focusPassage: params.focusPassage,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Unable to read streaming response.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const rawEvent of events) {
      const line = rawEvent
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const payload = JSON.parse(jsonStr) as { delta?: string; done?: boolean; error?: string };
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (payload.delta) {
        fullText += payload.delta;
        params.onDelta(payload.delta);
      }
    }
  }

  return fullText;
}

export async function fetchPerspectives(article: NewsArticle): Promise<PerspectivesAnalysis> {
  const res = await fetch('/api/gemini/perspectives', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      article: {
        title: article.title,
        source: article.source,
        publishedAt: article.publishedAt,
        category: article.category,
        summary: article.summary,
        paragraphs: article.paragraphs,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return res.json();
}

export async function extractUserStance(params: {
  article: NewsArticle;
  messages: ChatMessage[];
  adoptedPerspectives: PerspectiveItem[];
}): Promise<{ stanceStatement: string; takeaways: string[]; suggestedHook: string }> {
  const res = await fetch('/api/gemini/extract-stance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      article: {
        title: params.article.title,
        source: params.article.source,
        category: params.article.category,
        summary: params.article.summary,
        paragraphs: params.article.paragraphs,
      },
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      adoptedPerspectives: params.adoptedPerspectives.map((p) => ({
        label: p.label,
        headline: p.headline,
      })),
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return res.json();
}

export async function generateSocialPosts(params: {
  article: NewsArticle;
  messages: ChatMessage[];
  stanceStatement: string;
  takeaways: string[];
  adoptedPerspectives: PerspectiveItem[];
  tone: PostTone;
  includeHashtags: boolean;
}): Promise<SocialPostsBundle> {
  const res = await fetch('/api/gemini/social-posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      article: {
        title: params.article.title,
        source: params.article.source,
        category: params.article.category,
        summary: params.article.summary,
        paragraphs: params.article.paragraphs,
      },
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      stanceStatement: params.stanceStatement,
      takeaways: params.takeaways,
      adoptedPerspectives: params.adoptedPerspectives.map((p) => ({
        label: p.label,
        headline: p.headline,
      })),
      tone: params.tone,
      includeHashtags: params.includeHashtags,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  return res.json();
}

export async function refineSinglePost(params: {
  platform: string;
  currentText: string;
  instruction: string;
  articleTitle: string;
  stanceStatement: string;
}): Promise<string> {
  const res = await fetch('/api/gemini/refine-post', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = await res.json();
  return data.revisedText;
}

export async function generateSubstackDraft(params: {
  article: NewsArticle;
  messages: ChatMessage[];
  stanceStatement: string;
  takeaways: string[];
  adoptedPerspectives: PerspectiveItem[];
  seedPost?: string;
  tone: PostTone;
}): Promise<SubstackDraft> {
  const res = await fetch('/api/gemini/substack-draft', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      article: {
        title: params.article.title,
        source: params.article.source,
        category: params.article.category,
        summary: params.article.summary,
        paragraphs: params.article.paragraphs,
        sourceUrl: params.article.sourceUrl,
      },
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      stanceStatement: params.stanceStatement,
      takeaways: params.takeaways,
      adoptedPerspectives: params.adoptedPerspectives.map((p) => ({
        label: p.label,
        headline: p.headline,
      })),
      seedPost: params.seedPost,
      tone: params.tone,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = await res.json();
  return data.substackDraft;
}

export async function importLiveArticle(params: {
  mode: 'url' | 'topic';
  url?: string;
  topic?: string;
}): Promise<NewsArticle> {
  const res = await fetch('/api/gemini/import-article', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = await res.json();
  const a = data.article;
  return {
    id: `custom-${Date.now()}`,
    title: a.title,
    source: a.source,
    author: a.author || 'Staff Reporting',
    publishedAt: a.publishedAt || 'Latest',
    category: a.category || 'Current Affairs',
    readTime: a.readTime || '4 min read',
    summary: a.summary || '',
    paragraphs: a.paragraphs || [],
    sourceUrl: a.sourceUrl,
    citations: a.citations || [],
    starterQuestions: [
      'What are the core stakes in this story?',
      'What perspective is getting overlooked here?',
      'Help me sharpen my opinion on this issue',
    ],
    isCustom: true,
  };
}
