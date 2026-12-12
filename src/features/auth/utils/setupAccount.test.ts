import { describe, expect, it, vi } from 'vitest';

import { ensureSetup, syncStepKind, type Invoke, type SetupInput } from './setupAccount';

const input: SetupInput = {
  locale: 'fr',
  country: 'FR',
  profile: { name: 'Admin', pin: null, avatarStyle: 'bottts', avatarSeed: 'abc' },
  source: { name: 'Box', url: 'http://x', username: 'u', password: 'p' },
  categories: { live: ['1'], vod: [], series: ['3'] },
};

function fakeBackend(failOnce?: string) {
  let failed = false;
  const calls: string[] = [];
  const call = vi.fn(async (command: string) => {
    calls.push(command);
    if (command === failOnce && !failed) {
      failed = true;
      throw 'boom';
    }
    if (command === 'setup_admin') return { id: 7, avatar_seed: null };
    if (command === 'update_profile') return { id: 7, avatar_seed: 'abc' };
    if (command === 'create_source') return { id: 3 };
    return null;
  }) as unknown as Invoke;
  return { call, calls };
}

describe('ensureSetup', () => {
  it('creates everything, with the chosen avatar', async () => {
    const { call, calls } = fakeBackend();
    const result = await ensureSetup({}, input, call);
    expect(result).toEqual({ profile: { id: 7, avatar_seed: 'abc' }, sourceId: 3 });
    expect(calls.filter((c) => c === 'set_active_categories')).toHaveLength(3);
  });

  it('resumes after a failure without re-creating the admin', async () => {
    const { call, calls } = fakeBackend('create_source');
    const progress = {};
    await expect(ensureSetup(progress, input, call)).rejects.toBe('boom');
    await ensureSetup(progress, input, call);
    expect(calls.filter((c) => c === 'setup_admin')).toHaveLength(1);
    expect(calls.filter((c) => c === 'create_source')).toHaveLength(2);
  });

  it('is a no-op once configured', async () => {
    const { call, calls } = fakeBackend();
    const progress = {};
    await ensureSetup(progress, input, call);
    const before = calls.length;
    await ensureSetup(progress, input, call);
    expect(calls).toHaveLength(before);
  });

  it('keeps the profile when saving the avatar fails', async () => {
    const { call } = fakeBackend('update_profile');
    const result = await ensureSetup({}, input, call);
    expect(result.profile).toEqual({ id: 7, avatar_seed: null });
  });
});

describe('syncStepKind', () => {
  it('maps backend step labels', () => {
    expect(syncStepKind('sync.step.live_streams')).toBe('live');
    expect(syncStepKind('sync.step.vod_categories')).toBe('vod');
    expect(syncStepKind('sync.step.series_list')).toBe('series');
    expect(syncStepKind('sync.step.other')).toBeNull();
  });
});
