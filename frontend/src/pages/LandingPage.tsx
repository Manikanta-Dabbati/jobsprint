import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CalendarDays,
  BarChart3,
  Clock,
  ShieldCheck,
  Kanban,
  ArrowRight,
  CheckCircle2,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const FEATURES = [
  {
    icon: Kanban,
    title: 'Table & Kanban Application Tracker',
    description:
      'Switch seamlessly between a filterable server-sorted table and an accessible drag-and-drop Kanban board with full status history.',
  },
  {
    icon: CalendarDays,
    title: 'Multi-Round Interview Scheduling',
    description:
      'Track every interview round with preparation checklists, meeting links, outcomes, and preserved IANA time zones.',
  },
  {
    icon: Clock,
    title: 'Follow-ups & Idempotent Reminders',
    description:
      'Never miss a thank-you note or recruiter check-in with due-today, upcoming, and overdue queues plus in-app and email notifications.',
  },
  {
    icon: BarChart3,
    title: 'Real Hiring Funnel Analytics',
    description:
      'Inspect conversion rates, application velocity, sources, and work-mode distributions calculated transparently from your own history.',
  },
  {
    icon: Briefcase,
    title: 'Structured Notes & Safe CSV Export',
    description:
      'Keep company research, salary details, and interview notes per role, and export filtered applications safely to CSV.',
  },
  {
    icon: ShieldCheck,
    title: 'Security-First Account Architecture',
    description:
      'HttpOnly rotating refresh cookies, CSRF protection, BCrypt password hashing, strict ownership checks, and full account deletion.',
  },
];

// Clearly labeled sample preview data — never mixed with live user database records
const SAMPLE_APPLICATIONS = [
  { company: 'Northstar Cloud', role: 'Senior Full-Stack Engineer', status: 'Interview Scheduled', mode: 'Remote', tone: 'warning' as const },
  { company: 'Helios FinTech', role: 'Staff Backend Engineer', status: 'Offer Received', mode: 'Hybrid', tone: 'success' as const },
  { company: 'Verdant BioSystems', role: 'Platform Engineer', status: 'Under Review', mode: 'Hybrid', tone: 'brand' as const },
  { company: 'SignalCraft Labs', role: 'Product Engineer', status: 'Applied', mode: 'Remote', tone: 'info' as const },
];

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink-primary">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-canvas-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
              JS
            </div>
            <span className="text-lg font-bold tracking-tight text-ink-primary">JobSprint</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-secondary md:flex">
            <a href="#features" className="hover:text-ink-primary">
              Features
            </a>
            <a href="#preview" className="hover:text-ink-primary">
              Dashboard Preview
            </a>
            <a href="#security" className="hover:text-ink-primary">
              Security
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'LIGHT' : 'DARK')}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-ink-secondary hover:bg-canvas-subtle hover:text-ink-primary"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button>
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Log in</Button>
                </Link>
                <Link to="/register">
                  <Button>Get started</Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-ink-secondary hover:bg-canvas-subtle md:hidden"
            onClick={() => setMobileMenu((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenu && (
          <div className="space-y-3 border-t border-line bg-canvas-surface px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <a href="#features" onClick={() => setMobileMenu(false)} className="py-1.5 text-ink-secondary">
                Features
              </a>
              <a href="#preview" onClick={() => setMobileMenu(false)} className="py-1.5 text-ink-secondary">
                Dashboard Preview
              </a>
              <a href="#security" onClick={() => setMobileMenu(false)} className="py-1.5 text-ink-secondary">
                Security
              </a>
            </div>
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  <Button className="w-full">Open Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="secondary" className="w-full">
                      Log in
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button className="w-full">Create free account</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-canvas-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="brand" className="mb-4">
              Your job search, organized.
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl">
              Manage every application, interview, and follow-up from one focused workspace.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-ink-secondary sm:text-lg">
              Replace scattered spreadsheets and sticky notes with a structured job-search system. Track status history,
              prepare for multi-round interviews, schedule timely follow-ups, and measure your hiring funnel with real data.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  <Button size="lg">
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/register">
                    <Button size="lg">
                      Start tracking your search
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link to="/login">
                    <Button variant="secondary" size="lg">
                      Sign in to your account
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Sample Dashboard Preview */}
      <section id="preview" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="neutral">Sample Data Preview</Badge>
            <h2 className="mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
              Clarity across your entire pipeline
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Illustrative preview using clearly labeled sample figures. Your live workspace updates automatically from your database records.
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-canvas-surface shadow-elevated">
          <div className="flex items-center justify-between border-b border-line bg-canvas-subtle px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
              <span className="ml-2 text-xs font-medium text-ink-secondary">JobSprint Workspace — Sample Preview</span>
            </div>
            <Badge tone="warning">Sample Data</Badge>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {[
                { label: 'Submitted (Sample)', value: '18' },
                { label: 'Under Review (Sample)', value: '6' },
                { label: 'Upcoming Interviews (Sample)', value: '3' },
                { label: 'Offers Received (Sample)', value: '1' },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-line bg-canvas p-4">
                  <p className="text-xs font-medium text-ink-secondary">{stat.label}</p>
                  <p className="mt-1.5 text-2xl font-bold text-ink-primary">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas-subtle text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Work Mode</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {SAMPLE_APPLICATIONS.map((row) => (
                    <tr key={row.company}>
                      <td className="px-4 py-3 font-medium text-ink-primary">{row.company}</td>
                      <td className="px-4 py-3 text-ink-secondary">{row.role}</td>
                      <td className="px-4 py-3 text-ink-secondary">{row.mode}</td>
                      <td className="px-4 py-3">
                        <Badge tone={row.tone}>{row.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section id="features" className="border-t border-line bg-canvas-surface py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-ink-primary sm:text-3xl">
              Built for disciplined, end-to-end job searches
            </h2>
            <p className="mt-2 text-sm text-ink-secondary sm:text-base">
              Every module is designed to work together without manual duplication.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="rounded-xl border border-line bg-canvas p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-ink-primary">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Privacy */}
      <section id="security" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-line bg-canvas-surface p-8 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-2xl font-bold text-ink-primary">Designed with practical security controls</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Your job search data is personal. JobSprint isolates every user’s records at the database query boundary and avoids storing auth tokens in browser localStorage.
              </p>
            </div>
            <ul className="space-y-3 text-sm text-ink-primary">
              {[
                'Short-lived access tokens & rotating refresh tokens in HttpOnly cookies',
                'Double-submit CSRF protection and per-endpoint authentication rate limits',
                'Spreadsheet formula injection escaping on CSV exports',
                'Full self-service password change and permanent account deletion',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-canvas-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-ink-secondary sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ink-primary">JobSprint</span>
            <span>· Your job search, organized.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#features" className="hover:text-ink-primary">
              Features
            </a>
            <a href="#preview" className="hover:text-ink-primary">
              Preview
            </a>
            <Link to="/login" className="hover:text-ink-primary">
              Log in
            </Link>
            <Link to="/register" className="hover:text-ink-primary">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
