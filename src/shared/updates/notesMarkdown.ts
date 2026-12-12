/**
 * The small Markdown subset of CHANGELOG.md entries, which become the release notes in `latest.json`: `###` headings,
 * `-` bullets, paragraphs, `**bold**` and `` `code` ``. Parsed into blocks rendered as React elements, so the notes
 * never go through innerHTML.
 */
export type Inline = { kind: 'text' | 'bold' | 'code'; text: string };

export type Block =
  | { kind: 'heading'; text: Inline[] }
  | { kind: 'list'; items: Inline[][] }
  | { kind: 'paragraph'; text: Inline[] };

export function parseInline(source: string): Inline[] {
  const parts: Inline[] = [];
  const pattern = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  for (const match of source.matchAll(pattern)) {
    if (match.index > last) parts.push({ kind: 'text', text: source.slice(last, match.index) });
    const [whole, bold, code] = match;
    // One of the two groups matched: the other is undefined at runtime, whatever the types say.
    if (whole.startsWith('**')) parts.push({ kind: 'bold', text: bold });
    else parts.push({ kind: 'code', text: code });
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push({ kind: 'text', text: source.slice(last) });
  return parts;
}

export function parseReleaseNotes(markdown: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;

  const flush = () => {
    if (paragraph.length > 0) blocks.push({ kind: 'paragraph', text: parseInline(paragraph.join(' ')) });
    if (list) blocks.push({ kind: 'list', items: list.map(parseInline) });
    paragraph = [];
    list = null;
  };

  for (const raw of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      blocks.push({ kind: 'heading', text: parseInline(heading[1]) });
    } else if (bullet) {
      if (paragraph.length > 0) flush();
      list ??= [];
      list.push(bullet[1]);
    } else if (list && raw.startsWith(' ')) {
      // A bullet wrapped onto the next line.
      list[list.length - 1] += ` ${line}`;
    } else {
      if (list) flush();
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}
