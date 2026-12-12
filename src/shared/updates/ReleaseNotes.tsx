import { useMemo } from 'react';

import { type Inline, parseReleaseNotes } from './notesMarkdown';

function InlineText({ parts }: { parts: Inline[] }) {
  return parts.map((part, index) => {
    const key = `${index}-${part.kind}`;
    if (part.kind === 'bold')
      return (
        <strong key={key} className="font-semibold text-text-primary">
          {part.text}
        </strong>
      );
    if (part.kind === 'code')
      return (
        <code key={key} className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[0.85em]">
          {part.text}
        </code>
      );
    return <span key={key}>{part.text}</span>;
  });
}

/** A release's notes (CHANGELOG.md Markdown), as text: never through innerHTML. */
export function ReleaseNotes({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => parseReleaseNotes(markdown), [markdown]);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-text-secondary">
      {blocks.map((block, index) => {
        const key = `${index}-${block.kind}`;
        if (block.kind === 'heading')
          return (
            <h3 key={key} className="pt-1 text-xs font-semibold tracking-wider text-text-muted uppercase">
              <InlineText parts={block.text} />
            </h3>
          );
        if (block.kind === 'list')
          return (
            <ul key={key} className="list-disc space-y-1.5 pl-5 marker:text-accent">
              {block.items.map((item, itemIndex) => (
                // oxlint-disable-next-line react/no-array-index-key -- static notes, never reordered
                <li key={itemIndex}>
                  <InlineText parts={item} />
                </li>
              ))}
            </ul>
          );
        return (
          <p key={key}>
            <InlineText parts={block.text} />
          </p>
        );
      })}
    </div>
  );
}
