export interface SelectionRange {
  start: number;
  end: number;
}

export type InlineFormat = 'bold' | 'italic' | 'underline' | 'strike' | 'highlight';

export type ListStyle = 'bullet' | 'checkbox' | 'number' | 'dash' | 'heart' | 'quote' | 'heading';

export interface FormatResult {
  text: string;
  selection: SelectionRange;
}

const INLINE_MARKERS: Record<InlineFormat, { open: string; close: string; placeholder: string }> = {
  bold: { open: '**', close: '**', placeholder: 'bold text' },
  italic: { open: '*', close: '*', placeholder: 'italic text' },
  underline: { open: '__', close: '__', placeholder: 'underline' },
  strike: { open: '~~', close: '~~', placeholder: 'strikethrough' },
  highlight: { open: '==', close: '==', placeholder: 'highlighted' },
};

export function applyInlineFormat(
  text: string,
  selection: SelectionRange,
  format: InlineFormat,
): FormatResult {
  const { open, close, placeholder } = INLINE_MARKERS[format];
  const start = Math.max(0, Math.min(selection.start, text.length));
  const end = Math.max(start, Math.min(selection.end, text.length));
  const selected = text.slice(start, end);

  // Unwrap if already wrapped directly outside the selection
  const hasBefore = start >= open.length && text.slice(start - open.length, start) === open;
  const hasAfter = text.slice(end, end + close.length) === close;
  if (hasBefore && hasAfter) {
    const next = text.slice(0, start - open.length) + selected + text.slice(end + close.length);
    return {
      text: next,
      selection: { start: start - open.length, end: end - open.length },
    };
  }

  // Unwrap if selected text itself includes the markers
  if (
    selected.length >= open.length + close.length &&
    selected.startsWith(open) &&
    selected.endsWith(close)
  ) {
    const inner = selected.slice(open.length, selected.length - close.length);
    const next = text.slice(0, start) + inner + text.slice(end);
    return {
      text: next,
      selection: { start, end: start + inner.length },
    };
  }

  if (selected.length > 0) {
    const next = text.slice(0, start) + open + selected + close + text.slice(end);
    return {
      text: next,
      selection: { start: start + open.length, end: end + open.length },
    };
  }

  const next = text.slice(0, start) + open + placeholder + close + text.slice(end);
  return {
    text: next,
    selection: { start: start + open.length, end: start + open.length + placeholder.length },
  };
}

function getLineBounds(text: string, pos: number): { lineStart: number; lineEnd: number } {
  const clamped = Math.max(0, Math.min(pos, text.length));
  const prevNl = text.lastIndexOf('\n', Math.max(0, clamped - 1));
  const lineStart = prevNl === -1 ? 0 : prevNl + 1;
  const nextNl = text.indexOf('\n', clamped);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  return { lineStart, lineEnd };
}

const PREFIX_STRIP_RE = /^(\s*)(?:\[(?: |x|X)\]\s+|•\s+|-\s+|—\s+|♡\s+|\d+\.\s+|>\s+|#\s+|##\s+)?/;

export function applyListPrefix(
  text: string,
  selection: SelectionRange,
  style: ListStyle,
): FormatResult {
  const { lineStart, lineEnd } = getLineBounds(text, selection.start);
  const currentLine = text.slice(lineStart, lineEnd);
  const indentMatch = currentLine.match(/^(\s*)/);
  const indent = indentMatch ? indentMatch[1] : '';
  const stripped = currentLine.replace(PREFIX_STRIP_RE, '$1');

  const prefixMap: Record<ListStyle, string> = {
    bullet: '• ',
    checkbox: '[ ] ',
    number: '1. ',
    dash: '— ',
    heart: '♡ ',
    quote: '> ',
    heading: '# ',
  };

  let targetPrefix = prefixMap[style];
  if (style === 'number') {
    // Auto-increment if previous line is numbered
    if (lineStart > 0) {
      const prevBounds = getLineBounds(text, lineStart - 1);
      const prevLine = text.slice(prevBounds.lineStart, prevBounds.lineEnd);
      const numMatch = prevLine.match(/^\s*(\d+)\.\s+/);
      if (numMatch) {
        targetPrefix = `${Number(numMatch[1]) + 1}. `;
      }
    }
  }

  // Toggle off if already using this prefix
  const withoutIndent = currentLine.slice(indent.length);
  const alreadyHasPrefix =
    (style === 'checkbox' && /^\[(?: |x|X)\]\s+/.test(withoutIndent)) ||
    (style === 'number' && /^\d+\.\s+/.test(withoutIndent)) ||
    withoutIndent.startsWith(targetPrefix);

  const nextLine = alreadyHasPrefix
    ? stripped
    : `${indent}${targetPrefix}${stripped.slice(indent.length)}`;

  const delta = nextLine.length - currentLine.length;
  const nextText = text.slice(0, lineStart) + nextLine + text.slice(lineEnd);
  const nextCursor = Math.max(lineStart, selection.end + delta);
  return {
    text: nextText,
    selection: { start: nextCursor, end: nextCursor },
  };
}

export function adjustIndent(
  text: string,
  selection: SelectionRange,
  direction: 'in' | 'out',
): FormatResult {
  const { lineStart, lineEnd } = getLineBounds(text, selection.start);
  const currentLine = text.slice(lineStart, lineEnd);
  let nextLine = currentLine;
  if (direction === 'in') {
    nextLine = `  ${currentLine}`;
  } else if (currentLine.startsWith('  ')) {
    nextLine = currentLine.slice(2);
  } else if (currentLine.startsWith(' ')) {
    nextLine = currentLine.slice(1);
  }
  const delta = nextLine.length - currentLine.length;
  const nextText = text.slice(0, lineStart) + nextLine + text.slice(lineEnd);
  const nextCursor = Math.max(lineStart, selection.end + delta);
  return {
    text: nextText,
    selection: { start: nextCursor, end: nextCursor },
  };
}

export function insertDivider(text: string, selection: SelectionRange): FormatResult {
  const pos = Math.max(0, Math.min(selection.end, text.length));
  const before = pos > 0 && text[pos - 1] !== '\n' ? '\n' : '';
  const snippet = `${before}---\n`;
  const nextText = text.slice(0, pos) + snippet + text.slice(pos);
  const nextCursor = pos + snippet.length;
  return { text: nextText, selection: { start: nextCursor, end: nextCursor } };
}

/**
 * Automatically continues bullet, checkbox, numbered, dash, and heart lists
 * when the user presses Enter. Pressing Enter on an empty list item exits the list.
 */
export function handleSmartNewline(prevText: string, nextText: string): string {
  if (nextText.length !== prevText.length + 1) return nextText;
  // Find where the newline was inserted
  let diffIdx = -1;
  for (let i = 0; i < nextText.length; i += 1) {
    if (prevText[i] !== nextText[i]) {
      diffIdx = i;
      break;
    }
  }
  if (diffIdx === -1 || nextText[diffIdx] !== '\n') return nextText;

  const lineStart = nextText.lastIndexOf('\n', Math.max(0, diffIdx - 1)) + 1;
  const line = nextText.slice(lineStart, diffIdx);

  const match = line.match(/^(\s*)(\[(?: |x|X)\]\s+|•\s+|—\s+|♡\s+|(\d+)\.\s+)(.*)$/);
  if (!match) return nextText;

  const indent = match[1];
  const marker = match[2];
  const numStr = match[3];
  const content = match[4];

  // Empty item → clear the marker to leave the list cleanly
  if (content.trim().length === 0) {
    return nextText.slice(0, lineStart) + indent + nextText.slice(diffIdx + 1);
  }

  let nextMarker = marker;
  if (/^\[(?: |x|X)\]\s+$/.test(marker)) {
    nextMarker = '[ ] ';
  } else if (numStr) {
    nextMarker = `${Number(numStr) + 1}. `;
  }

  return (
    nextText.slice(0, diffIdx + 1) +
    indent +
    nextMarker +
    nextText.slice(diffIdx + 1)
  );
}

export function toggleCheckboxLine(body: string, lineIndex: number): string {
  const lines = body.split('\n');
  const line = lines[lineIndex];
  if (line === undefined) return body;

  if (/^\s*\[ \]\s/.test(line)) {
    lines[lineIndex] = line.replace(/\[ \]/, '[x]');
  } else if (/^\s*\[[xX]\]\s/.test(line)) {
    lines[lineIndex] = line.replace(/\[[xX]\]/, '[ ]');
  }
  return lines.join('\n');
}

export interface InlineToken {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  highlight?: boolean;
}

const TOKEN_RE =
  /(\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|==[^=\n]+==|\*[^*\n]+\*)/g;

export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null = TOKEN_RE.exec(line);
  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ text: raw.slice(2, -2), bold: true });
    } else if (raw.startsWith('__') && raw.endsWith('__')) {
      tokens.push({ text: raw.slice(2, -2), underline: true });
    } else if (raw.startsWith('~~') && raw.endsWith('~~')) {
      tokens.push({ text: raw.slice(2, -2), strike: true });
    } else if (raw.startsWith('==') && raw.endsWith('==')) {
      tokens.push({ text: raw.slice(2, -2), highlight: true });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ text: raw.slice(1, -1), italic: true });
    }
    lastIndex = match.index + raw.length;
    match = TOKEN_RE.exec(line);
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex) });
  }
  return tokens;
}

export const JOURNAL_PROMPTS = [
  'One small moment worth keeping from today...',
  'Something I am grateful for right now...',
  'A goal I want to move toward this week...',
  'What gave me peace or energy today?',
  'Something I learned or noticed recently...',
  'A prayer, hope, or reminder for tomorrow...',
];
