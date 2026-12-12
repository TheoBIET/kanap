import { describe, expect, it } from 'vitest';

import { parseInline, parseReleaseNotes } from './notesMarkdown';

describe('parseInline', () => {
  it('splits bold and code from plain text', () => {
    expect(parseInline('**Kanap.** Run `adb install` now')).toEqual([
      { kind: 'bold', text: 'Kanap.' },
      { kind: 'text', text: ' Run ' },
      { kind: 'code', text: 'adb install' },
      { kind: 'text', text: ' now' },
    ]);
  });

  it('keeps a lone asterisk as text', () => {
    expect(parseInline('5 * 3')).toEqual([{ kind: 'text', text: '5 * 3' }]);
  });
});

describe('parseReleaseNotes', () => {
  it('reads headings, bullets, wrapped bullets and paragraphs', () => {
    const notes = [
      '### New',
      '',
      '- **Android TV.** Kanap installs on Android TV',
      '  and is driven with the remote.',
      '- Search ignores accents.',
      '',
      'Thanks for watching.',
    ].join('\n');

    expect(parseReleaseNotes(notes)).toEqual([
      { kind: 'heading', text: [{ kind: 'text', text: 'New' }] },
      {
        kind: 'list',
        items: [
          [
            { kind: 'bold', text: 'Android TV.' },
            { kind: 'text', text: ' Kanap installs on Android TV and is driven with the remote.' },
          ],
          [{ kind: 'text', text: 'Search ignores accents.' }],
        ],
      },
      { kind: 'paragraph', text: [{ kind: 'text', text: 'Thanks for watching.' }] },
    ]);
  });

  it('gives nothing for empty notes', () => {
    expect(parseReleaseNotes('  \n\n')).toEqual([]);
  });
});
