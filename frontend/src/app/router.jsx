import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell.jsx';
import { ProtectedRoute } from './providers.jsx';
import { ErrorBoundary, LoadingSkeleton } from '../components/feedback/FeedbackStates.jsx';

const LandingPage = lazy(() => import('../features/landing/LandingPage.jsx'));
const LoginPage = lazy(() =>
  import('../features/auth/AuthPages.jsx').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../features/auth/AuthPages.jsx').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../features/auth/AuthPages.jsx').then((m) => ({ default: m.ForgotPasswordPage }))
);
const OnboardingPage = lazy(() => import('../features/onboarding/OnboardingPage.jsx'));
const ChatWorkspacePage = lazy(() => import('../features/chat/ChatWorkspacePage.jsx'));
const OverviewPage = lazy(() => import('../features/dashboard/OverviewPage.jsx'));
const AdminPage = lazy(() => import('../features/dashboard/AdminPage.jsx'));
const AgentsPage = lazy(() =>
  import('../features/agents/AgentsPages.jsx').then((m) => ({ default: m.AgentsPage }))
);
const CreateAgentPage = lazy(() =>
  import('../features/agents/AgentsPages.jsx').then((m) => ({ default: m.CreateAgentPage }))
);
const AgentDetailPage = lazy(() =>
  import('../features/agents/AgentsPages.jsx').then((m) => ({ default: m.AgentDetailPage }))
);
const ItJobsPage = lazy(() =>
  import('../features/it-jobs/ItJobsPages.jsx').then((m) => ({ default: m.ItJobsPage }))
);
const ItJobDetailPage = lazy(() =>
  import('../features/it-jobs/ItJobsPages.jsx').then((m) => ({ default: m.ItJobDetailPage }))
);
const SavedJobsPage = lazy(() => import('../features/it-jobs/SavedJobsPage.jsx'));
const GovernmentJobsPage = lazy(() =>
  import('../features/government-jobs/GovernmentJobsPages.jsx').then((m) => ({
    default: m.GovernmentJobsPage,
  }))
);
const GovernmentJobDetailPage = lazy(() =>
  import('../features/government-jobs/GovernmentJobsPages.jsx').then((m) => ({
    default: m.GovernmentJobDetailPage,
  }))
);
const CompaniesPage = lazy(() =>
  import('../features/companies/CompaniesPages.jsx').then((m) => ({ default: m.CompaniesPage }))
);
const CompanyDetailPage = lazy(() =>
  import('../features/companies/CompaniesPages.jsx').then((m) => ({
    default: m.CompanyDetailPage,
  }))
);
const ApplicationsPage = lazy(() => import('../features/applications/ApplicationsPage.jsx'));
const ApprovalsPage = lazy(() => import('../features/approvals/ApprovalsPage.jsx'));
const ResumesPage = lazy(() => import('../features/resumes/ResumesPage.jsx'));
const MemoryPage = lazy(() => import('../features/memory/MemoryPage.jsx'));
const CalendarPage = lazy(() => import('../features/calendar/CalendarPage.jsx'));
const SkillInsightsPage = lazy(() => import('../features/skill-insights/SkillInsightsPage.jsx'));
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage.jsx'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage.jsx'));

function PageFallback() {
  return (
    <div className="max-w-4xl mx-auto p-6">
      <LoadingSkeleton rows={4} />
    </div>
  );
}

export function AppRouter() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ForgotPasswordPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/onboarding" element={<OnboardingPage />} />

            <Route path="/app" element={<AppShell />}>
              <Route index element={<Navigate to="/app/chat" replace />} />
              <Route path="chat" element={<ChatWorkspacePage />} />
              <Route path="chat/:conversationId" element={<ChatWorkspacePage />} />
              <Route path="overview" element={<OverviewPage />} />

              <Route path="agents" element={<AgentsPage />} />
              <Route path="agents/new" element={<CreateAgentPage />} />
              <Route path="agents/:agentId" element={<AgentDetailPage />} />

              <Route path="jobs" element={<ItJobsPage />} />
              <Route path="jobs/:jobId" element={<ItJobDetailPage />} />
              <Route path="saved" element={<SavedJobsPage />} />

              <Route path="government" element={<GovernmentJobsPage />} />
              <Route path="government/:jobId" element={<GovernmentJobDetailPage />} />

              <Route path="companies" element={<CompaniesPage />} />
              <Route path="companies/:companyId" element={<CompanyDetailPage />} />

              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="approvals" element={<ApprovalsPage />} />

              <Route path="resumes" element={<ResumesPage />} />
              <Route path="resumes/:resumeId" element={<ResumesPage />} />

              <Route path="calendar" element={<CalendarPage />} />
              <Route path="skills" element={<SkillInsightsPage />} />
              <Route path="memory" element={<MemoryPage />} />
              <Route path="notifications" element={<NotificationsPage />} />

              <Route path="settings" element={<Navigate to="/app/settings/profile" replace />} />
              <Route path="settings/:section" element={<SettingsPage />} />

              <Route path="admin" element={<AdminPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
