import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, registerSchema } from '@careersetu/shared';
import { Compass, Eye, EyeOff, Info } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, API_BASE_URL, normalizeApiError } from '../../services/apiClient.js';
import { useAuthStore } from '../../stores/authStore.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input, Select } from '../../components/ui/Input.jsx';
import { Card, CardContent } from '../../components/ui/Card.jsx';
import { ThemeToggle } from '../../components/shared/StatusHelpers.jsx';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-background text-ink flex flex-col justify-center px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md mx-auto space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold tracking-tight">CareerSetu AI</span>
          </Link>
          <h1 className="text-xl font-semibold text-ink">{title}</h1>
          <p className="text-xs text-ink-secondary">{subtitle}</p>
        </div>
        <Card>
          <CardContent className="pt-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { setAuthSession, capabilities } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await apiClient.post('/auth/login', values);
      const { user, accessToken } = res.data.data;
      setAuthSession({ user, accessToken });

      // Hydrate profile & onboarding state
      const me = await apiClient.get('/auth/me');
      setAuthSession(me.data.data);

      toast.success('Signed in to CareerSetu AI');
      if (me.data.data?.profile?.onboardingCompleted) {
        navigate('/app/chat');
      } else {
        navigate('/onboarding');
      }
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue to your AI Career Assistant">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
            {serverError}
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="relative">
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-7 text-ink-muted hover:text-ink"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <div className="flex items-center justify-end text-xs">
          <Link to="/forgot-password" className="text-accent hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>

        {capabilities?.googleOAuthConfigured ? (
          <a
            href={`${API_BASE_URL}/auth/google`}
            className="w-full inline-flex h-9 items-center justify-center rounded-lg border border-border bg-surface-elevated px-4 text-sm font-medium text-ink hover:bg-surface-hover"
          >
            Continue with Google
          </a>
        ) : (
          <p className="text-[11px] text-center text-ink-muted">
            Google Sign-In unavailable until Google OAuth credentials are configured on backend.
          </p>
        )}

        <p className="text-center text-xs text-ink-secondary pt-2">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="text-accent font-medium hover:underline">
            Create account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { setAuthSession } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', preferredLanguage: 'en' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await apiClient.post('/auth/register', values);
      const { user, accessToken } = res.data.data;
      setAuthSession({ user, accessToken });
      const me = await apiClient.get('/auth/me');
      setAuthSession(me.data.data);
      toast.success('Account created! Let us configure your profile.');
      navigate('/onboarding');
    } catch (err) {
      setServerError(normalizeApiError(err).message);
    }
  };

  return (
    <AuthShell
      title="Create your CareerSetu AI account"
      subtitle="Personal AI agents, Gujarat IT jobs, and deterministic government eligibility"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
            {serverError}
          </div>
        )}

        <Input
          label="Full name"
          placeholder="e.g., Aryan Gohil"
          required
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="relative">
          <Input
            label="Password (minimum 8 characters)"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Create a strong password"
            required
            error={errors.password?.message}
            {...register('password')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-7 text-ink-muted hover:text-ink"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        <Select label="Preferred language" {...register('preferredLanguage')}>
          <option value="en">English</option>
          <option value="gu">Gujarati (ગુજરાતી)</option>
          <option value="hi">Hindi (हिन्दी)</option>
        </Select>

        <Button type="submit" className="w-full" loading={isSubmitting}>
          Create Account
        </Button>

        <p className="text-center text-xs text-ink-secondary pt-2">
          Already have an account?{' '}
          <Link to="/login" className="text-accent font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Password Reset"
      subtitle="Account recovery configuration status"
    >
      <div className="space-y-4 text-sm">
        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-elevated p-3 text-xs text-ink-secondary">
          <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <p>
            Self-service email password reset requires an active SMTP provider configured on the
            backend (<code>SMTP_HOST</code>). Until configured, contact your system administrator
            or sign in with your configured credentials.
          </p>
        </div>
        <Link to="/login" className="block text-center text-xs text-accent hover:underline">
          Return to Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
