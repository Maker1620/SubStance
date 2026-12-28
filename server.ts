import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw Object.assign(
      new Error('Gemini API key is not configured. Please check your key in Settings > Secrets.'),
      { status: 500, code: 'MISSING_API_KEY' }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatApiError(err: unknown): { status: number; message: string; code?: string } {
  const anyErr = err as { status?: number; code?: string | number; message?: string };
  const rawMessage = anyErr?.message || 'Unexpected error communicating with Google Gemini.';
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 500;

  if (anyErr?.code === 'MISSING_API_KEY') {
    return { status: 500, message: rawMessage, code: 'MISSING_API_KEY' };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key was rejected. Please verify your Gemini API key in Settings > Secrets.',
      code: 'API_KEY_ERROR',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again, or check your quota in Settings > Secrets.',
      code: 'RATE_LIMITED',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

interface ArticlePayload {
  title: string;
  source: string;
  author?: string;
  publishedAt?: string;
  category?: string;
  summary: string;
  paragraphs: string[];
}

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

function buildArticleContext(article: ArticlePayload): string {
  const body = (article.paragraphs || []).join('\n\n');
  return [
    `TITLE: ${article.title}`,
    `SOURCE: ${article.source}${article.publishedAt ? ` (${article.publishedAt})` : ''}`,
    `CATEGORY: ${article.category || 'News'}`,
    `SUMMARY: ${article.summary}`,
    '',
    'FULL ARTICLE:',
    body,
  ].join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Streaming multi-turn discussion with Gemini about the article
  app.post('/api/gemini/discuss', async (req, res) => {
    try {
      const { article, messages, userMessage, focusPassage } = req.body as {
        article?: ArticlePayload;
        messages?: ChatTurn[];
        userMessage?: string;
        focusPassage?: string;
      };

      if (!article?.title || !userMessage?.trim()) {
        res.status(400).json({ error: 'Article context and user message are required.' });
        return;
      }

      const ai = getAiClient();

      const systemInstruction = `You are Google Gemini acting as an insightful, fair-minded editorial discussion partner inside an Android news app called Stance.
Your role:
1. Help the reader deeply understand the news article below, verify what the reporting actually says, and unpack the real-world stakes.
2. Surface counterarguments, blind spots, and stakeholder viewpoints thoughtfully without lecturing or being preachy.
3. Help the user sharpen and articulate their own opinion so they can later share a compelling, well-grounded perspective on social media.
4. Keep responses crisp, conversational, and mobile-friendly (typically 2-3 short paragraphs or concise bullet points under 190 words unless the user asks for deep detail). End occasionally with one sharp follow-up question that nudges the reader to refine their stance.
5. Never invent facts outside the article unless clearly framing them as broader context.

${buildArticleContext(article)}`;

      const recentHistory = (messages || []).slice(-10);
      const transcriptLines = recentHistory.map((m) =>
        `${m.role === 'user' ? 'Reader' : 'Gemini'}: ${m.content}`
      );
      if (focusPassage?.trim()) {
        transcriptLines.push(`Reader highlighted passage from article: "${focusPassage.trim()}"`);
      }
      transcriptLines.push(`Reader: ${userMessage.trim()}`);
      transcriptLines.push('Gemini:');

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await ai.interactions.create({
        model: MODEL,
        input: transcriptLines.join('\n\n'),
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const formatted = formatApiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
      } else {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  // 2. Explore distinct stakeholder perspectives on the article
  app.post('/api/gemini/perspectives', async (req, res) => {
    try {
      const { article } = req.body as { article?: ArticlePayload };
      if (!article?.title) {
        res.status(400).json({ error: 'Article is required.' });
        return;
      }

      const ai = getAiClient();
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `Analyze this news article and produce 4 distinct, fair-minded stakeholder perspectives that represent the genuine tension in the issue. Also identify 3 core factual takeaways and 1 central debate question.\n\n${buildArticleContext(article)}`,
        system_instruction:
          'You are an expert news analyst who maps complex current affairs into clear, balanced, non-caricatured stakeholder viewpoints. Keep language concise, specific, and free of clichés.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              centralQuestion: {
                type: 'string',
                description: 'One sharp question capturing the core debate in the article.',
              },
              keyFacts: {
                type: 'array',
                items: { type: 'string' },
                description: '3 concise factual takeaways grounded in the article.',
              },
              perspectives: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    label: {
                      type: 'string',
                      description: 'Short stakeholder or viewpoint name, 2-4 words (e.g. Urban Commuter, Transit Economist).',
                    },
                    headline: {
                      type: 'string',
                      description: 'A punchy 1-sentence thesis capturing this viewpoint.',
                    },
                    reasoning: {
                      type: 'string',
                      description: '2-3 crisp sentences explaining the core argument and evidence.',
                    },
                    tradeoff: {
                      type: 'string',
                      description: '1 sentence naming the main risk, cost, or blind spot of this position.',
                    },
                    discussionPrompt: {
                      type: 'string',
                      description: 'A thoughtful question the reader can click to discuss this perspective with Gemini.',
                    },
                  },
                  required: ['id', 'label', 'headline', 'reasoning', 'tradeoff', 'discussionPrompt'],
                },
              },
            },
            required: ['centralQuestion', 'keyFacts', 'perspectives'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 3. Synthesize user's opinion and key takeaways from discussion + selected angles
  app.post('/api/gemini/extract-stance', async (req, res) => {
    try {
      const { article, messages, adoptedPerspectives } = req.body as {
        article?: ArticlePayload;
        messages?: ChatTurn[];
        adoptedPerspectives?: Array<{ label: string; headline: string }>;
      };

      if (!article?.title) {
        res.status(400).json({ error: 'Article is required.' });
        return;
      }

      const ai = getAiClient();
      const chatSummary = (messages || [])
        .map((m) => `${m.role === 'user' ? 'Reader' : 'Gemini'}: ${m.content}`)
        .join('\n');
      const angleSummary = (adoptedPerspectives || [])
        .map((p) => `- ${p.label}: ${p.headline}`)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: [
          buildArticleContext(article),
          '',
          'ADOPTED PERSPECTIVES BY READER:',
          angleSummary || '(None explicitly pinned yet)',
          '',
          'DISCUSSION TRANSCRIPT:',
          chatSummary || '(No discussion yet—propose a thoughtful initial angle grounded in the article)',
          '',
          "Synthesize the reader's clear opinion statement and 3 sharp takeaways that amplify their point of view for social sharing.",
        ].join('\n'),
        system_instruction:
          'You synthesize a reader’s news discussion into a crisp, authentic personal stance and supporting takeaways written in first-person voice, ready to guide social media posts. Never invent opinions the reader opposed; if no discussion occurred yet, offer an incisive, open-minded starting takeaway based on the article.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              stanceStatement: {
                type: 'string',
                description: '1-2 sentence crisp statement of the reader’s core opinion.',
              },
              takeaways: {
                type: 'array',
                items: { type: 'string' },
                description: '3 sharp, share-worthy key takeaways supporting this opinion.',
              },
              suggestedHook: {
                type: 'string',
                description: 'An attention-grabbing opening line for a social post.',
              },
            },
            required: ['stanceStatement', 'takeaways', 'suggestedHook'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 4. Generate ready-to-share social media posts amplifying the user's opinion
  app.post('/api/gemini/social-posts', async (req, res) => {
    try {
      const { article, messages, stanceStatement, takeaways, adoptedPerspectives, tone, includeHashtags } =
        req.body as {
          article?: ArticlePayload;
          messages?: ChatTurn[];
          stanceStatement?: string;
          takeaways?: string[];
          adoptedPerspectives?: Array<{ label: string; headline: string }>;
          tone?: string;
          includeHashtags?: boolean;
        };

      if (!article?.title) {
        res.status(400).json({ error: 'Article is required.' });
        return;
      }

      const ai = getAiClient();
      const chatContext = (messages || [])
        .slice(-10)
        .map((m) => `${m.role === 'user' ? 'Reader' : 'Gemini'}: ${m.content}`)
        .join('\n');

      const prompt = [
        buildArticleContext(article),
        '',
        `REQUESTED VOICE / TONE: ${tone || 'Sharp & Analytical'}`,
        `INCLUDE HASHTAGS: ${includeHashtags ? 'Yes (1-3 highly relevant hashtags max)' : 'No hashtags'}`,
        `READER STANCE: ${stanceStatement?.trim() || 'Synthesize the strongest informed perspective from the discussion and article.'}`,
        takeaways?.length ? `KEY TAKEAWAYS TO AMPLIFY:\n${takeaways.map((t) => `- ${t}`).join('\n')}` : '',
        adoptedPerspectives?.length
          ? `PINNED ANGLES:\n${adoptedPerspectives.map((p) => `- ${p.label}: ${p.headline}`).join('\n')}`
          : '',
        chatContext ? `DISCUSSION HIGHLIGHTS:\n${chatContext}` : '',
        '',
        'Generate ready-to-publish social media posts that authentically amplify the reader’s opinion and key takeaways across X, LinkedIn, Threads/Bluesky, and an Instagram Quote Card.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: `You are an editorial social strategist helping an informed reader share their perspective on a news story.
Rules:
- Write like a real, thoughtful human—never robotic, never generic engagement-bait ("Let's dive in!", "In today's fast-paced world...", "Thoughts? 👇" clichés).
- Amplify the user's actual opinion and takeaways while staying factually grounded in the article.
- Strictly respect platform length norms:
  * xSingle: <= 265 characters (punchy, complete thought).
  * xThread: exactly 3 concise posts, each <= 265 characters.
  * linkedIn: 110-190 words with clean line breaks, strong opening line, concrete takeaways, and a substantive closing question.
  * threads: 280-450 characters, conversational and direct.
  * quoteCard: a bold 1-sentence pull quote (<= 140 chars) plus a concise caption (<= 280 chars) for visual sharing.`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summaryTakeaways: {
                type: 'array',
                items: { type: 'string' },
                description: '3 crisp takeaways distilled from the user stance and article.',
              },
              xSingle: { type: 'string' },
              xThread: {
                type: 'array',
                items: { type: 'string' },
              },
              linkedIn: { type: 'string' },
              threads: { type: 'string' },
              quoteCard: {
                type: 'object',
                properties: {
                  quote: { type: 'string' },
                  attribution: { type: 'string' },
                  caption: { type: 'string' },
                },
                required: ['quote', 'attribution', 'caption'],
              },
            },
            required: ['summaryTakeaways', 'xSingle', 'xThread', 'linkedIn', 'threads', 'quoteCard'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 5. Refine a single social post with a quick instruction
  app.post('/api/gemini/refine-post', async (req, res) => {
    try {
      const { platform, currentText, instruction, articleTitle, stanceStatement } = req.body as {
        platform?: string;
        currentText?: string;
        instruction?: string;
        articleTitle?: string;
        stanceStatement?: string;
      };

      if (!currentText?.trim() || !instruction?.trim()) {
        res.status(400).json({ error: 'Current post text and refinement instruction are required.' });
        return;
      }

      const ai = getAiClient();
      const charHint =
        platform === 'x'
          ? 'Keep strictly under 270 characters.'
          : platform === 'threads'
            ? 'Keep under 450 characters.'
            : 'Keep clean line breaks and crisp editorial voice.';

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `Article: ${articleTitle || 'News Story'}\nReader Stance: ${stanceStatement || ''}\nPlatform: ${platform || 'social'}\nRefinement Request: ${instruction}\n\nCurrent Draft:\n${currentText}\n\nReturn ONLY the revised post text with no preamble or quotes.`,
        system_instruction: `You are a sharp human copy editor refining a social media post. Preserve the reader's core opinion. ${charHint}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      res.json({ revisedText: (interaction.output_text || currentText).trim() });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 5b. Expand a post and user stance into a structured Substack draft article
  app.post('/api/gemini/substack-draft', async (req, res) => {
    try {
      const {
        article,
        messages,
        stanceStatement,
        takeaways,
        adoptedPerspectives,
        seedPost,
        tone,
      } = req.body as {
        article?: ArticlePayload & { sourceUrl?: string };
        messages?: ChatTurn[];
        stanceStatement?: string;
        takeaways?: string[];
        adoptedPerspectives?: Array<{ label: string; headline: string }>;
        seedPost?: string;
        tone?: string;
      };

      if (!article?.title) {
        res.status(400).json({ error: 'Article context is required.' });
        return;
      }

      const ai = getAiClient();
      const chatContext = (messages || [])
        .slice(-10)
        .map((m) => `${m.role === 'user' ? 'Reader' : 'Gemini'}: ${m.content}`)
        .join('\n');

      const prompt = [
        buildArticleContext(article),
        article.sourceUrl ? `ORIGINAL URL: ${article.sourceUrl}` : '',
        '',
        `VOICE & TONE: ${tone || 'Sharp & Analytical'}`,
        `READER STANCE: ${stanceStatement?.trim() || 'Articulate a clear, grounded point of view informed by the article.'}`,
        seedPost?.trim() ? `SOCIAL POST TO EXPAND INTO AN ESSAY:\n${seedPost.trim()}` : '',
        takeaways?.length ? `KEY TAKEAWAYS:\n${takeaways.map((t) => `- ${t}`).join('\n')}` : '',
        adoptedPerspectives?.length
          ? `PERSPECTIVES TO ENGAGE WITH:\n${adoptedPerspectives.map((p) => `- ${p.label}: ${p.headline}`).join('\n')}`
          : '',
        chatContext ? `DISCUSSION TRANSCRIPT:\n${chatContext}` : '',
        '',
        'Write a publication-ready Substack newsletter draft article (approx. 550-750 words) in the reader’s authentic voice that expands their opinion on this news story, fairly engages competing viewpoints, and closes with a thoughtful question for subscribers.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: `You are an accomplished Substack essay editor helping an informed reader turn their news discussion and social post into a crisp, publishable Substack draft article.
Guidelines:
- Sound like an incisive independent newsletter writer—clear, direct, grounded in reporting, never robotic or bloated.
- Avoid clichés like "In today's world", "Let's unpack this", or "Only time will tell".
- Structure cleanly: compelling title, punchy 1-sentence subtitle, engaging opening lede, 3 focused subheaded sections (each with 2 short, scannable paragraphs), 1 memorable pull quote, 3-4 crisp key takeaways, a thoughtful closing question for Substack comments, and a clean source credit line.`,
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Compelling Substack essay headline.' },
              subtitle: { type: 'string', description: 'Crisp 1-sentence Substack deck/subtitle.' },
              lede: { type: 'string', description: 'Opening paragraph hooking the reader into the stakes.' },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    paragraphs: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                  required: ['heading', 'paragraphs'],
                },
              },
              pullQuote: { type: 'string', description: 'One bold, quotable sentence from the essay.' },
              keyTakeaways: {
                type: 'array',
                items: { type: 'string' },
              },
              closingPrompt: {
                type: 'string',
                description: 'A substantive question inviting Substack subscribers to reply in comments.',
              },
              sourceCredit: {
                type: 'string',
                description: 'Brief attribution citing the news article and publication.',
              },
            },
            required: [
              'title',
              'subtitle',
              'lede',
              'sections',
              'pullQuote',
              'keyTakeaways',
              'closingPrompt',
              'sourceCredit',
            ],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({ substackDraft: parsed });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 6. Import live news article by URL (url_context) or Topic Briefing (google_search)
  app.post('/api/gemini/import-article', async (req, res) => {
    try {
      const { mode, url, topic } = req.body as {
        mode?: 'url' | 'topic';
        url?: string;
        topic?: string;
      };

      const ai = getAiClient();

      if (mode === 'url') {
        if (!url?.trim()) {
          res.status(400).json({ error: 'Please provide a valid article URL.' });
          return;
        }
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(url.trim());
          if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
            throw new Error('Invalid protocol');
          }
        } catch {
          res.status(400).json({ error: 'Please enter a valid http:// or https:// URL.' });
          return;
        }

        const interaction = await ai.interactions.create({
          model: MODEL,
          input: `Read the news article at ${parsedUrl.toString()} and extract it into a clean, readable editorial article JSON object with keys: title, source, author, publishedAt, category, readTime, summary (2 sentences), and paragraphs (array of 4-6 well-structured paragraphs faithfully summarizing and detailing the reporting). Return ONLY valid JSON.`,
          tools: [{ type: 'url_context' }, { type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        const citations: Array<{ url: string; title?: string }> = [];
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url) {
                    citations.push({ url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }

        const data = extractJsonObject(interaction.output_text || '{}') as Record<string, unknown>;
        res.json({
          article: {
            title: String(data.title || 'Imported News Article'),
            source: String(data.source || parsedUrl.hostname.replace(/^www\./, '')),
            author: String(data.author || 'Staff Reporting'),
            publishedAt: String(data.publishedAt || 'Recent'),
            category: String(data.category || 'Current Affairs'),
            readTime: String(data.readTime || '4 min read'),
            summary: String(data.summary || ''),
            paragraphs: Array.isArray(data.paragraphs)
              ? data.paragraphs.map((p) => String(p))
              : [String(data.summary || '')],
            sourceUrl: parsedUrl.toString(),
            citations,
          },
        });
        return;
      }

      if (mode === 'topic') {
        if (!topic?.trim()) {
          res.status(400).json({ error: 'Please enter a news topic to research.' });
          return;
        }

        const interaction = await ai.interactions.create({
          model: MODEL,
          input: `Research the latest news developments on "${topic.trim()}" using Google Search and write a balanced, factual, multi-perspective editorial briefing formatted as a JSON object with keys: title (crisp newspaper headline), source ("Live News Brief"), author ("Synthesized via Google Search"), publishedAt ("Latest"), category (1-2 words), readTime ("4 min read"), summary (2 concise sentences), and paragraphs (array of 5 rich journalistic paragraphs covering what happened, key numbers/facts, competing viewpoints, and what happens next). Return ONLY valid JSON.`,
          tools: [{ type: 'google_search' }],
          generation_config: { thinking_level: 'low' },
          store: false,
        });

        const citationsMap = new Map<string, { url: string; title?: string }>();
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url && !citationsMap.has(ann.url)) {
                    citationsMap.set(ann.url, { url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }

        const data = extractJsonObject(interaction.output_text || '{}') as Record<string, unknown>;
        res.json({
          article: {
            title: String(data.title || `Latest Developments: ${topic.trim()}`),
            source: String(data.source || 'Live News Brief'),
            author: String(data.author || 'Grounded Reporting'),
            publishedAt: String(data.publishedAt || 'Latest'),
            category: String(data.category || 'World'),
            readTime: String(data.readTime || '4 min read'),
            summary: String(data.summary || ''),
            paragraphs: Array.isArray(data.paragraphs)
              ? data.paragraphs.map((p) => String(p))
              : [String(data.summary || '')],
            citations: Array.from(citationsMap.values()).slice(0, 5),
          },
        });
        return;
      }

      res.status(400).json({ error: 'Invalid import mode.' });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stance server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
