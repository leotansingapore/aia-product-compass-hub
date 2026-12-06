import { describe, expect, it, vi } from 'vitest';
import { VIEW_AS_KEY, isBlockedWrite } from './viewAsReadOnly';

const SB = 'https://hgdbflprrficdoyxmdxe.supabase.co';

describe('isBlockedWrite (view as a person)', () => {
  it('lets reads through', () => {
    expect(isBlockedWrite(`${SB}/rest/v1/profiles?select=*`, 'GET')).toBe(false);
    expect(isBlockedWrite(`${SB}/rest/v1/profiles`, 'HEAD')).toBe(false);
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/get_learning_leaderboard`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/get_learner_leaderboard`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/get_learner_completed_items`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/storage/v1/object/sign/videos/a.mp4`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/functions/v1/aia-training-directory`, 'POST')).toBe(false);
  });

  it('blocks table writes by method, including a bodyless delete with select=', () => {
    expect(isBlockedWrite(`${SB}/rest/v1/video_progress`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/rest/v1/video_progress?id=eq.1&select=id`, 'PATCH')).toBe(true);
    expect(isBlockedWrite(`${SB}/rest/v1/concept_cards?id=eq.1&select=id`, 'DELETE')).toBe(true);
    expect(isBlockedWrite(`${SB}/rest/v1/notes`, 'put')).toBe(true);
  });

  it('blocks write RPCs, uploads and edge functions that act', () => {
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/update_roleplay_session`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/create_roleplay_session`, 'POST')).toBe(true);
    // A read-sounding name is not enough: only known read RPCs pass.
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/check_and_award_achievements`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/rest/v1/rpc/get_or_create_thread`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/storage/v1/object/avatars/me.png`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/functions/v1/chat-with-assistant`, 'POST')).toBe(true);
    expect(isBlockedWrite(`${SB}/functions/v1/notify-assignment-submitted`, 'POST')).toBe(true);
  });

  it('keeps token refresh and sign-out, blocks email or password changes', () => {
    expect(isBlockedWrite(`${SB}/auth/v1/token?grant_type=refresh_token`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/auth/v1/logout?scope=local`, 'POST')).toBe(false);
    expect(isBlockedWrite(`${SB}/auth/v1/user`, 'PUT')).toBe(true);
  });

  it('leaves other hosts alone', () => {
    expect(isBlockedWrite('https://academy.finternship.com/ingest/e', 'POST')).toBe(false);
    expect(isBlockedWrite('/api/thing', 'POST')).toBe(false);
  });
});

describe('fetch guard', () => {
  it('blocks in a tab that loaded before viewing started (it shares the session)', async () => {
    const real = vi.fn(async () => new Response('{}'));
    window.fetch = real as typeof fetch;
    localStorage.removeItem(VIEW_AS_KEY);
    vi.resetModules();
    await import('./viewAsReadOnly');

    await window.fetch(`${SB}/rest/v1/notes`, { method: 'POST' });
    expect(real).toHaveBeenCalledTimes(1);

    localStorage.setItem(
      VIEW_AS_KEY,
      JSON.stringify({ admin: { access_token: 'a', refresh_token: 'r' }, userId: 'u', name: 'N', returnTo: '/' }),
    );
    const res = await window.fetch(`${SB}/rest/v1/notes`, { method: 'POST' });
    expect(res.status).toBe(403);
    await window.fetch(`${SB}/rest/v1/notes?select=*`);
    expect(real).toHaveBeenCalledTimes(2);

    localStorage.removeItem(VIEW_AS_KEY);
  });
});
