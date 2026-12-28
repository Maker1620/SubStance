import { NewsArticle, SubstackDraft } from '../types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 56) || 'substack-draft'
  );
}

export function formatSubstackMarkdown(draft: SubstackDraft, article: NewsArticle): string {
  const lines: string[] = [
    `# ${draft.title}`,
    '',
    `*${draft.subtitle}*`,
    '',
    draft.lede,
    '',
  ];

  for (const section of draft.sections) {
    lines.push(`## ${section.heading}`, '');
    for (const para of section.paragraphs) {
      lines.push(para, '');
    }
  }

  if (draft.pullQuote) {
    lines.push(`> ${draft.pullQuote}`, '');
  }

  if (draft.keyTakeaways.length > 0) {
    lines.push('## Key Takeaways', '');
    for (const item of draft.keyTakeaways) {
      lines.push(`- ${item}`);
    }
    lines.push('');
  }

  lines.push('---', '');

  if (draft.closingPrompt) {
    lines.push(`**Over to you:** ${draft.closingPrompt}`, '');
  }

  const credit = article.sourceUrl
    ? `*Inspired by [${article.title}](${article.sourceUrl}) (${article.source}).*`
    : `*${draft.sourceCredit || `Inspired by “${article.title}” (${article.source}).`}*`;
  lines.push(credit);

  return lines.join('\n').trim() + '\n';
}

export function formatSubstackHtmlBody(draft: SubstackDraft, article: NewsArticle): string {
  const parts: string[] = [
    `<h1>${escapeHtml(draft.title)}</h1>`,
    `<p><em>${escapeHtml(draft.subtitle)}</em></p>`,
    `<p>${escapeHtml(draft.lede)}</p>`,
  ];

  for (const section of draft.sections) {
    parts.push(`<h2>${escapeHtml(section.heading)}</h2>`);
    for (const para of section.paragraphs) {
      parts.push(`<p>${escapeHtml(para)}</p>`);
    }
  }

  if (draft.pullQuote) {
    parts.push(`<blockquote><p>${escapeHtml(draft.pullQuote)}</p></blockquote>`);
  }

  if (draft.keyTakeaways.length > 0) {
    parts.push('<h2>Key Takeaways</h2>');
    parts.push(
      `<ul>${draft.keyTakeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`
    );
  }

  parts.push('<hr />');

  if (draft.closingPrompt) {
    parts.push(`<p><strong>Over to you:</strong> ${escapeHtml(draft.closingPrompt)}</p>`);
  }

  if (article.sourceUrl) {
    parts.push(
      `<p><em>Inspired by <a href="${escapeHtml(article.sourceUrl)}">${escapeHtml(article.title)}</a> (${escapeHtml(article.source)}).</em></p>`
    );
  } else {
    parts.push(
      `<p><em>${escapeHtml(draft.sourceCredit || `Inspired by “${article.title}” (${article.source}).`)}</em></p>`
    );
  }

  return parts.join('\n');
}

export function formatStandaloneSubstackHtml(draft: SubstackDraft, article: NewsArticle): string {
  const body = formatSubstackHtmlBody(draft, article);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(draft.title)}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 680px; margin: 48px auto; padding: 0 20px; color: #1a1a1a; line-height: 1.7; }
    h1 { font-size: 2.1rem; line-height: 1.2; margin-bottom: 0.4rem; }
    h2 { font-size: 1.35rem; margin-top: 2rem; }
    blockquote { margin: 1.75rem 0; padding: 0.5rem 1.25rem; border-left: 3px solid #1e40af; font-style: italic; color: #334155; }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 2rem 0; }
  </style>
</head>
<body>
${body}
</body>
</html>
`;
}

export function markdownToSimpleHtml(markdown: string): string {
  const blocks = markdown
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      if (block === '---') return '<hr />';
      if (block.startsWith('# ')) return `<h1>${escapeHtml(block.slice(2).trim())}</h1>`;
      if (block.startsWith('## ')) return `<h2>${escapeHtml(block.slice(3).trim())}</h2>`;
      if (block.startsWith('### ')) return `<h3>${escapeHtml(block.slice(4).trim())}</h3>`;
      if (block.startsWith('> ')) {
        return `<blockquote><p>${escapeHtml(block.slice(2).trim())}</p></blockquote>`;
      }
      const lines = block.split('\n');
      if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
        const items = lines
          .map((l) => `<li>${escapeHtml(l.trim().replace(/^[-*]\s+/, ''))}</li>`)
          .join('');
        return `<ul>${items}</ul>`;
      }
      const formatted = escapeHtml(block)
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return `<p>${formatted}</p>`;
    })
    .join('\n');
}

export async function copyRichSubstackDraft(html: string, plainText: string): Promise<'rich' | 'plain'> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof ClipboardItem !== 'undefined' &&
    typeof navigator.clipboard.write === 'function'
  ) {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return 'rich';
    } catch {
      // Fall back to plain text below
    }
  }
  await navigator.clipboard.writeText(plainText);
  return 'plain';
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
