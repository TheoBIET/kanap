import { describe, expect, it } from 'vitest';

import { accessRedirect, toError } from './guards';

describe('accessRedirect', () => {
  it('sends visitors without a profile to the profile picker', () => {
    expect(accessRedirect(null, 'profile')).toBe('/profiles');
    expect(accessRedirect(null, 'admin')).toBe('/profiles');
  });

  it('lets any profile into the app', () => {
    expect(accessRedirect({ is_admin: false }, 'profile')).toBeNull();
  });

  it('keeps non-admin profiles out of the admin screens', () => {
    expect(accessRedirect({ is_admin: false }, 'admin')).toBe('/home');
    expect(accessRedirect({ is_admin: true }, 'admin')).toBeNull();
  });
});

describe('toError', () => {
  it('wraps the strings Tauri rejects with', () => {
    const error = toError('Admin profile already exists');
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Admin profile already exists');
  });

  it('keeps real errors and serializes the rest', () => {
    const original = new Error('boom');
    expect(toError(original)).toBe(original);
    expect(toError({ code: 1 }).message).toBe('{"code":1}');
  });
});
