import { describe, expect, it } from 'vitest';

import type { Profile } from '../types/profile';
import { reconcileActiveProfile } from './profileStore';

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 1,
    name: 'Alice',
    avatar: null,
    is_admin: true,
    has_pin: false,
    created_at: '2026-01-01',
    avatar_style: 'adventurer',
    avatar_seed: 'alice',
    hide_adult: false,
    accent_color: '#e50914',
    ...overrides,
  };
}

describe('reconcileActiveProfile', () => {
  it('returns null without an active profile', () => {
    expect(reconcileActiveProfile(null, [profile()])).toBeNull();
  });

  it('drops a profile that was deleted', () => {
    expect(reconcileActiveProfile(profile(), [profile({ id: 2 })])).toBeNull();
  });

  it('keeps the same object when nothing changed', () => {
    const active = profile();
    expect(reconcileActiveProfile(active, [profile()])).toBe(active);
  });

  it('picks up edits made elsewhere', () => {
    const fresh = profile({ hide_adult: true, name: 'Alice B' });
    expect(reconcileActiveProfile(profile(), [fresh])).toBe(fresh);
  });
});
