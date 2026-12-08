import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Landmark,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ThemeToggle } from '../../components/shared/StatusHelpers.jsx';

const FEATURES = [
  {
    icon: Briefcase,
    title: 'Intelligent IT Job Discovery',
    desc: 'Discover verified Gujarat and remote tech vacancies from public ATS boards and official career pages with explainable skill matching.',
  },
  {
    icon: Landmark,
    title: 'Government Recruitment Intelligence',
    desc: 'Track OJAS, GPSC, GSSSB, and official portals with deterministic eligibility evaluation, cutoff dates, and lifecycle milestones.',
  },
  {
    icon: Bot,
    title: 'Personal AI Agents',
    desc: 'Create recurring daily monitors in plain language that shortlist opportunities, track deadlines, and prepare drafts automatically.',
  },
  {
    icon: MailCheck,
    title: 'Approval-Bound Gmail Applications',
    desc: 'Generate personalized email drafts grounded in your real projects and approve exact content before anything is sent via Gmail.',
  },
  {
    icon: Sparkles,
    title: 'Persistent Personal Memory',
    desc: 'Your career goals, preferred cities, and confirmed skills stay available across conversations—always editable and deletable.',
  },
  {
    icon: ShieldCheck,
    title: 'Source Transparency & Safety',
    desc: 'Every vacancy cites its official origin and verification timestamp. No fabricated listings, guessed emails, or hidden sends.',
  },
];

const PIPELINE = ['Discover', 'Verify', 'Match', 'Prepare', 'Track'];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-ink flex flex-col">
      <header className="border-b border-border bg-surface/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-semibold text-sm tracking-tight">CareerSetu AI</span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary hover:text-ink hover:bg-surface-hover"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-14 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-ink-secondary mb-6">
            <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
            AI-First Career Operating System for Gujarat & India
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-ink max-w-3xl mx-auto leading-tight">
            Your next opportunity starts with a conversation.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-ink-secondary max-w-2xl mx-auto leading-relaxed">
            Discover Gujarat IT jobs, monitor official government recruitment, prepare personalized
            applications, and manage your career with intelligent AI agents.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:bg-surface-hover"
            >
              Explore Features
            </a>
          </div>

          {/* Pipeline Strip */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-xs text-ink-secondary">
            {PIPELINE.map((step, idx) => (
              <div key={step} className="flex items-center gap-2 sm:gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 font-medium text-ink">
                  <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  {step}
                </span>
                {idx < PIPELINE.length - 1 && <span className="text-ink-muted">→</span>}
              </div>
            ))}
          </div>

          {/* Honest Workspace Preview */}
          <div className="mt-12 rounded-2xl border border-border bg-surface p-5 text-left max-w-3xl mx-auto">
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <span className="text-xs font-medium text-ink-secondary">
                Workspace Preview (Example Prompt)
              </span>
              <span className="text-[11px] rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-ink-muted">
                Agent Mode
              </span>
            </div>
            <div className="space-y-3 text-sm">
              <div className="rounded-xl bg-surface-elevated px-4 py-2.5 text-ink">
                &ldquo;Find Java and Spring Boot fresher jobs in Ahmedabad, match them with my resume,
                and prepare drafts for approval.&rdquo;
              </div>
              <div className="rounded-xl border border-border bg-background px-4 py-3 space-y-2">
                <p className="text-xs font-medium text-accent">
                  Skills activated: it-job-discovery · job-matching · application-drafting
                </p>
                <p className="text-xs text-ink-secondary">
                  Verified vacancies are matched deterministically against your confirmed skills and
                  queued in your Application Approval Center—emails are never sent without your
                  explicit approval.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-14 border-t border-border">
          <div className="max-w-xl mb-8">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
              Built for real career execution
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Every module combines deterministic rules, verified recruitment sources, and human-in-the-loop safety.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-xl border border-border bg-surface p-5 space-y-2.5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface-elevated text-accent">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-ink">{f.title}</h3>
                  <p className="text-xs text-ink-secondary leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <p>CareerSetu AI — Your Career. Your AI Agent. Your Future.</p>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-ink">Sign In</Link>
            <Link to="/register" className="hover:text-ink">Register</Link>
            <span>Powered by Gemini &amp; Official Recruitment Portals</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
