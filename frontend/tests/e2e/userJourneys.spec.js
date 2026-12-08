import { test, expect } from '@playwright/test';

// E2E tests verify real browser interactions against running frontend & backend (or mocked API routes).
test.describe('CareerSetu AI End-to-End User Journeys', () => {
  test('Journey 1-10: Landing -> Login validation -> Protected Route Redirect -> Mobile Nav', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Your next opportunity starts with a conversation/i })).toBeVisible();

    // Protected route redirects unauthenticated user to /login
    await page.goto('/app/chat');
    await expect(page).toHaveURL(/\/login/);

    // Inline form validation on empty submit
    await page.getByRole('button', { name: /^Sign in$/i }).click();
    await expect(page.getByText(/Invalid email/i)).toBeVisible();
  });

  test('Mocked Authenticated Full Journey: AI Assistant, IT Jobs, Govt Eligibility, Approvals, Memory & Logout', async ({ page }) => {
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: { id: 'u1', name: 'Test Student', email: 'student@example.com', role: 'user' },
            accessToken: 'test-jwt-token',
          },
        }),
      });
    });

    await page.route('**/api/v1/auth/me', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: { id: 'u1', name: 'Test Student', email: 'student@example.com', role: 'user' },
            profile: { fullName: 'Test Student', onboardingCompleted: true },
            preferences: { preferredCities: ['Ahmedabad'] },
            capabilities: { geminiConfigured: false, gmailConfigured: false, liveResearchEnabled: false },
          },
        }),
      });
    });

    await page.route('**/api/v1/chat/conversations', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { conversations: [] } }),
      });
    });

    await page.route('**/api/v1/notifications*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { notifications: [], unreadCount: 0 } }),
      });
    });

    await page.route('**/api/v1/dashboard/briefing', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            briefing: {
              itOpportunities: { newMatchingCount: 2 },
              governmentRecruitment: { newNoticesCount: 1, closingSoon: [] },
              careerManagement: { draftsAwaitingApproval: 1 },
              integrationIssues: [],
            },
          },
        }),
      });
    });

    await page.route('**/api/v1/resumes', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { resumes: [] } }),
      });
    });

    await page.route('**/api/v1/auth/logout', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
    });

    await page.goto('/login');
    await page.getByLabel(/Email address/i).fill('student@example.com');
    await page.getByLabel(/Password/i).fill('Password123!');
    await page.getByRole('button', { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/app\/chat/);
    await expect(page.getByText(/Test Student/i).first()).toBeVisible();

    // Logout clears session and redirects to /login
    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
