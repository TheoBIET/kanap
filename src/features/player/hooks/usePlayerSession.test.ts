import { describe, expect, it } from 'vitest';

import type { Episode } from '@/shared/types/xtream';

import { playerErrorKey } from '../i18n';
import { findNextEpisode, resumePosition } from './usePlayerSession';

const episode = (id: string, season: number, episode_num: number) =>
  ({
    id,
    season,
    episode_num,
    title: '',
    container_extension: 'mkv',
    added: '',
  }) as unknown as Episode;

describe('resumePosition', () => {
  it('resumes a started, unfinished title', () => {
    expect(resumePosition({ progress: 600, duration: 3000 } as never)).toBe(600);
  });
  it('starts over when barely started or finished', () => {
    expect(resumePosition({ progress: 10, duration: 3000 } as never)).toBe(0);
    expect(resumePosition({ progress: 2900, duration: 3000 } as never)).toBe(0);
    expect(resumePosition(null)).toBe(0);
  });
});

describe('findNextEpisode', () => {
  const seasons = {
    '2': [episode('21', 2, 1)],
    '1': [episode('12', 1, 2), episode('11', 1, 1)],
  };
  it('follows season then episode order', () => {
    expect(findNextEpisode(seasons, 11)?.id).toBe('12');
    expect(findNextEpisode(seasons, 12)?.id).toBe('21');
  });
  it('returns null after the last episode', () => {
    expect(findNextEpisode(seasons, 21)).toBeNull();
  });
});

describe('playerErrorKey', () => {
  it('maps backend codes to messages', () => {
    expect(playerErrorKey('STREAM_UNAVAILABLE: 403')).toBe('player.error_stream_unavailable');
    expect(playerErrorKey(new Error('FFMPEG_MISSING'))).toBe('player.error_ffmpeg_missing');
    expect(playerErrorKey('boom')).toBe('player.error_generic');
  });
});
