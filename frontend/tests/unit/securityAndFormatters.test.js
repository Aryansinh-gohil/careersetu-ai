import { describe, it, expect, beforeEach } from 'vitest';
import { safeHref } from '../../src/utils/security.js';
import { formatSalaryDisplay, groupConversationsByDate } from '../../src/utils/formatters.js';
import { normalizeApiError } from '../../src/services/apiClient.js';
import { useAuthStore } from '../../src/stores/authStore.js';
import { useUiStore } from '../../src/stores/uiStore.js';

describe('Frontend Security, Formatters, API Error & Stores', () => {
  beforeEach(() => {
    useAuthStore.getState().clearAuthSession();
  });

  it('blocks unsafe URL protocols and permits http/https URLs', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHref('not-a-url')).toBeNull();
    expect(safeHref('https://ojas.gujarat.gov.in/')).toBe('https://ojas.gujarat.gov.in/');
  });

  it('never displays missing salary as zero', () => {
    expect(formatSalaryDisplay(null)).toBe('Not disclosed');
    expect(formatSalaryDisplay({})).toBe('Not disclosed');
    expect(formatSalaryDisplay({ min: 400000, max: 600000, currency: 'INR' })).toContain('4,00,000');
  });

  it('normalizes API errors cleanly without leaking raw objects', () => {
    const err = {
      response: {
        status: 400,
        data: { error: { code: 'VALIDATION_ERROR', message: 'Invalid email', details: [] } },
      },
    };
    expect(normalizeApiError(err)).toEqual({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid email',
      details: [],
    });
  });

  it('groups conversations by date buckets and clears auth session on logout', () => {
    const now = new Date();
    const grouped = groupConversationsByDate([
      { _id: '1', lastMessageAt: now.toISOString() },
      { _id: '2', lastMessageAt: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString() },
      { _id: '3', lastMessageAt: new Date('2025-01-01T00:00:00Z').toISOString() },
    ]);
    expect(grouped.today).toHaveLength(1);
    expect(grouped.yesterday).toHaveLength(1);
    expect(grouped.older).toHaveLength(1);

    useAuthStore.getState().setAuthSession({ user: { id: 'u1', name: 'Aryan' }, accessToken: 'tok-123' });
    expect(useAuthStore.getState().user.name).toBe('Aryan');
    useAuthStore.getState().clearAuthSession();
    expect(useAuthStore.getState().user).toBeNull();
    expect(localStorage.getItem('cs_access_token')).toBeNull();

    useUiStore.getState().setComposerDraft('conv-1', 'Draft text');
    expect(useUiStore.getState().composerDrafts['conv-1']).toBe('Draft text');
  });
});
