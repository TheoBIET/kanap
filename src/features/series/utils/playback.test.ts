import { describe, expect, it } from 'vitest';

import type { Episode } from '@/shared/types/xtream';

import { episodeCode, orderedEpisodes, planPlayback } from './playback';

function episode(id: number, season: number, num: number): Episode {
  return {
    id: String(id),
    episode_num: num,
    title: `E${num}`,
    container_extension: 'mkv',
    season,
    added: '',
    info: { air_date: '', rating: 0, duration_secs: 0, duration: '', movie_image: '', bitrate: 0 },
  };
}

// Seasons out of order on purpose: "10" sorts before "2" as a string.
const seasons = {
  '2': [episode(21, 2, 1), episode(22, 2, 2)],
  '1': [episode(12, 1, 2), episode(11, 1, 1)],
  '10': [episode(101, 10, 1)],
};

describe('orderedEpisodes', () => {
  it('orders by season then episode number', () => {
    expect(orderedEpisodes(seasons).map((e) => e.id)).toEqual(['11', '12', '21', '22', '101']);
  });
});

describe('planPlayback', () => {
  it('starts at S1:E1 without history', () => {
    expect(planPlayback(seasons, null)).toMatchObject({ kind: 'start', episode: { id: '11' } });
  });

  it('resumes the last watched episode, whatever season is displayed', () => {
    const plan = planPlayback(seasons, { episode_id: 22, progress: 600, duration: 2400 });
    expect(plan).toMatchObject({ kind: 'resume', episode: { id: '22' } });
  });

  it('moves to the next episode once one is finished', () => {
    const plan = planPlayback(seasons, { episode_id: 12, progress: 2300, duration: 2400 });
    expect(plan).toMatchObject({ kind: 'next', episode: { id: '21' } });
  });

  it('starts over after the last episode, and ignores unknown episodes', () => {
    expect(planPlayback(seasons, { episode_id: 101, progress: 2400, duration: 2400 })).toMatchObject({
      kind: 'start',
      episode: { id: '11' },
    });
    expect(planPlayback(seasons, { episode_id: 999, progress: 10, duration: 100 })).toMatchObject({
      kind: 'start',
    });
  });

  it('returns null for a series without episodes', () => {
    expect(planPlayback({}, null)).toBeNull();
  });
});

describe('episodeCode', () => {
  it('formats season and episode', () => {
    expect(episodeCode({ season: 2, episode_num: 7 })).toBe('S2:E7');
  });
});
