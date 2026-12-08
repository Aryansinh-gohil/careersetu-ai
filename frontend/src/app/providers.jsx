import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { Navigate, Outlet } from 'react-router-dom';
import { apiClient } from '../services/apiClient.js';
import { useAuthStore } from '../stores/authStore.js';
import { applyThemeToDom, useUiStore } from '../stores/uiStore.js';
import { LoadingSkeleton } from '../components/feedback/FeedbackStates.jsx';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppProviders({ children }) {
  const { theme } = useUiStore();
  const { setAuthSession, clearAuthSession, accessToken } = useAuthStore();

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    async function bootstrapSession() {
      if (!accessToken) {
        useAuthStore.getState().setInitialized(true);
        return;
      }
      try {
        const res = await apiClient.get('/auth/me');
        if (mounted) {
          setAuthSession(res.data.data);
        }
      } catch {
        if (mounted) {
          clearAuthSession();
        }
      }
    }
    bootstrapSession();
    return () => {
      mounted = false;
    };
  }, [accessToken, setAuthSession, clearAuthSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster position="bottom-right" richColors closeButton />
      </MotionConfig>
    </QueryClientProvider>
  );
}

export function ProtectedRoute() {
  const { user, initialized, accessToken } = useAuthStore();

  if (!initialized && accessToken) {
    return (
      <div className="min-h-screen bg-background p-8 max-w-2xl mx-auto">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
