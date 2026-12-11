import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Lock,
  Menu,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CRITERIA } from '../lib/peer';

const HERO_IMAGE = '/assets/aistudio/image_bea2f188.png';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Adviser creates teams',
    body: 'Set up capstone groups, assign project titles, and generate a unique uppercase team code such as CAP-ALPHA.',
  },
  {
    num: '02',
    title: 'Students join with a code',
    body: 'Sign in with Google or email, enter your Student ID and team code, and confirm your project role.',
  },
  {
    num: '03',
    title: 'Private peer evaluation',
    body: 'Score every teammate from 1 to 5 across six criteria and record constructive strengths and improvements.',
  },
  {
    num: '04',
    title: 'Adviser review and export',
    body: 'Track submission progress, compare class-wide team averages on live charts, and export CSV or print reports.',
  },
];

const METRICS = [
  { value: '6 Criteria', detail: 'Contribution, quality, communication, teamwork, reliability, and initiative' },
  { value: '2 Terms', detail: 'Separate Midterm and Final evaluation checkpoints per academic term' },
  { value: '100% Private', detail: 'Database rules block students from reading evaluations written about them' },
  { value: '1–5 Scale', detail: 'Standardized rubric paired with mandatory written peer feedback' },
];

const FAQS = [
  {
    q: 'Can my teammates see the ratings or comments I give them?',
    a: 'No. Row Level Security rules in the database restrict each evaluation so only you (the author) and your assigned capstone adviser can read it.',
  },
  {
    q: 'How do I sign in without configuring a password?',
    a: 'Use Continue with Google on the sign-in page. On your first sign-in, PeerApirEval guides you through choosing Student or Adviser and entering your team code.',
  },
  {
    q: 'How do students join an existing capstone team?',
    a: 'Ask your adviser or team leader for your team code, then enter it during onboarding or on the My Team page.',
  },
  {
    q: 'Can I update an evaluation after submitting it?',
    a: 'Yes. Open My Evaluations or select the teammate again for that term to revise your scores or written comments before grading closes.',
  },
];

export default function LandingPage() {
  const { authUser, profile } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const workspacePath = authUser ? '/workspace' : '/login';
  const primaryActionLabel = authUser
    ? profile?.role === 'adviser'
      ? 'Open Results'
      : 'Open Dashboard'
    : 'Sign in';

  return (
    <div className="landing-page min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      {/* 3-zone top bar */}
      <header className="site-header">
        <div className="container flex items-center justify-between gap-4 md:gap-8 min-h-16">
          <Link to="/" className="brand">
            <img
              src="/sorsu.png"
              alt="Sorsogon State University logo"
              className="brand-logo"
              width={34}
              height={34}
            />
            <span>PeerApirEval</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Landing sections">
            <a
              href="#how-it-works"
              className="text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)] no-underline hover:underline whitespace-nowrap shrink-0"
            >
              How it works
            </a>
            <a
              href="#criteria"
              className="text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)] no-underline hover:underline whitespace-nowrap shrink-0"
            >
              Criteria
            </a>
            <a
              href="#privacy"
              className="text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)] no-underline hover:underline whitespace-nowrap shrink-0"
            >
              Privacy
            </a>
            <a
              href="#faq"
              className="text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)] no-underline hover:underline whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              className="nav-toggle md:hidden"
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-nav"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? (
                <X size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Menu size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{menuOpen ? 'Close' : 'Menu'}</span>
            </button>
            <Link className="btn sm whitespace-nowrap shrink-0" to={workspacePath}>
              {primaryActionLabel}
            </Link>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="landing-mobile-nav"
            aria-label="Mobile sections"
            className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3 flex flex-col gap-1 page-enter"
          >
            <a
              href="#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-semibold text-[var(--text)] no-underline"
            >
              How it works
            </a>
            <a
              href="#criteria"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-semibold text-[var(--text)] no-underline"
            >
              Criteria
            </a>
            <a
              href="#privacy"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-semibold text-[var(--text)] no-underline"
            >
              Privacy
            </a>
            <a
              href="#faq"
              onClick={() => setMenuOpen(false)}
              className="py-2 text-sm font-semibold text-[var(--text)] no-underline"
            >
              FAQ
            </a>
          </nav>
        )}
      </header>

      <main id="main" className="flex-1">
        {/* Hero section */}
        <section className="py-10 sm:py-12 md:py-16 border-b border-[var(--border)] bg-[var(--surface)]">
          <div className="container hero-enter">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] mb-3">
                  <Building2 size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>SorSU CICT Bulan Campus · IT Capstone Evaluation</span>
                </p>
                <h1
                  className="text-[var(--text)] mb-4"
                  style={{
                    fontSize: 'clamp(2rem, 4vw, 3.25rem)',
                    lineHeight: 1.08,
                    letterSpacing: '-0.025em',
                    textWrap: 'balance',
                  }}
                >
                  Honest peer evaluation for IT capstone teams.
                </h1>
                <p className="text-[var(--muted)] text-base md:text-lg leading-relaxed max-w-xl mb-7">
                  Students evaluate teammates across six capstone criteria during Midterm and Final checkpoints.
                  Individual ratings stay private from peers while advisers review live completion and team performance.
                </p>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <Link className="btn whitespace-nowrap shrink-0" to={workspacePath}>
                    <span>{authUser ? 'Open your workspace' : 'Sign in to PeerApirEval'}</span>
                    <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  {!authUser && (
                    <Link
                      to="/register"
                      className="btn ghost sm whitespace-nowrap shrink-0"
                    >
                      Create an account
                    </Link>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="w-full overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface-2)] aspect-video lg:aspect-auto lg:min-h-[360px]">
                  {!imgError ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Sorsogon State University – Bulan Campus main entrance gate"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 text-center bg-[var(--surface-2)]">
                      <Users size={36} strokeWidth={1.75} className="text-[var(--primary)] mb-3" aria-hidden="true" />
                      <strong className="text-base text-[var(--text)]">Capstone Team Collaboration</strong>
                      <p className="text-sm text-[var(--muted)] mt-1 max-w-sm">
                        Structured peer reviews for Midterm and Final project milestones.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 4-column quantitative strip */}
            <div className="mt-10 pt-8 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {METRICS.map((m) => (
                <div key={m.value} className="pr-2">
                  <div
                    className="text-xl font-bold text-[var(--text)] tabular-nums mb-1"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {m.value}
                  </div>
                  <p className="text-sm text-[var(--muted)] mb-0 leading-snug">{m.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="py-12 sm:py-14 md:py-16">
          <div className="container">
            <div className="max-w-2xl mb-10">
              <h2 className="text-2xl md:text-3xl font-bold mb-2">How PeerApirEval works</h2>
              <p className="text-[var(--muted)] mb-0">
                A structured four-step workflow keeps capstone accountability clear from team formation through final
                defense.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 stagger-grid">
              {WORKFLOW_STEPS.map((step) => (
                <article key={step.num} className="card interactive flex flex-col p-6">
                  <span className="mono text-sm font-semibold text-[var(--primary)] mb-3">{step.num}.</span>
                  <h3 className="text-lg font-bold mb-2 text-[var(--text)]">{step.title}</h3>
                  <p className="text-sm text-[var(--muted)] mb-0 leading-relaxed">{step.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Criteria & Privacy Bento */}
        <section id="criteria" className="py-12 sm:py-14 md:py-16 border-y border-[var(--border)] bg-[var(--surface)]">
          <div className="container">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-7 bg-[var(--bg)] border border-[var(--border)] rounded-[var(--radius)] p-6 md:p-8">
                <div className="flex items-center gap-2 text-[var(--primary)] mb-2">
                  <ClipboardCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-bold">Evaluation Rubric</span>
                </div>
                <h2 className="text-2xl font-bold mb-2">Six standardized evaluation criteria</h2>
                <p className="text-sm text-[var(--muted)] mb-6">
                  Every teammate is rated on a 1–5 rubric paired with written strengths and areas to improve.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
                  {CRITERIA.map((c, idx) => (
                    <div key={c.id} className="pt-3 border-t border-[var(--border)]">
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="mono text-xs font-semibold text-[var(--primary)] tabular-nums">
                          0{idx + 1}
                        </span>
                        <h3 className="text-base font-bold mb-0">{c.label}</h3>
                      </div>
                      <p className="text-sm text-[var(--muted)] mb-0">{c.hint}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div
                id="privacy"
                className="lg:col-span-5 bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius)] p-6 md:p-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-[var(--primary)] mb-3">
                    <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-sm font-bold">Role-Based Access Control</span>
                  </div>
                  <h2 className="text-2xl font-bold mb-3">Strict privacy between teammates</h2>
                  <p className="text-sm text-[var(--muted)] leading-relaxed mb-6">
                    PeerApirEval enforces privacy at the database layer using Row Level Security (PostgreSQL)—not just hidden UI
                    screens.
                  </p>

                  <div className="space-y-4">
                    <div className="pt-3 border-t border-[var(--border)]">
                      <h3 className="text-base font-bold mb-1 flex items-center gap-2">
                        <Lock size={15} strokeWidth={1.75} className="text-[var(--primary)]" aria-hidden="true" />
                        <span>Student view</span>
                      </h3>
                      <p className="text-sm text-[var(--muted)] mb-0">
                        View your teammate roster and read or edit only the evaluations you personally authored. Incoming
                        ratings about you are never readable.
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--border)]">
                      <h3 className="text-base font-bold mb-1 flex items-center gap-2">
                        <UserCheck size={15} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
                        <span>Adviser view</span>
                      </h3>
                      <p className="text-sm text-[var(--muted)] mb-0">
                        Manage assigned teams, monitor Midterm and Final completion progress, inspect class-wide rating
                        distribution charts, and download CSV reports.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-8 pt-5 border-t border-[var(--border)]">
                  <Link className="btn block" to={workspacePath}>
                    {authUser ? 'Go to your workspace' : 'Sign in with Google or Email'}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="py-12 sm:py-14 md:py-16">
          <div className="container">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-5">
                <h2 className="text-2xl md:text-3xl font-bold mb-2">Frequently asked questions</h2>
                <p className="text-[var(--muted)] mb-6">
                  Everything students and capstone advisers need to know before submitting Midterm or Final reviews.
                </p>
                {!authUser && (
                  <Link className="btn secondary sm" to="/register">
                    Create a student or adviser account
                  </Link>
                )}
              </div>

              <div className="lg:col-span-7">
                {FAQS.map((item) => (
                  <details key={item.q}>
                    <summary>{item.q}</summary>
                    <p className="text-sm text-[var(--muted)] mt-2 mb-0 leading-relaxed">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container row between">
          <span>PeerApirEval · IT Capstone Peer Evaluation · SorSU CICT Bulan Campus</span>
          <div className="row" style={{ gap: '1.25rem' }}>
            <Link to="/login" className="text-[var(--muted)] hover:text-[var(--text)] no-underline">
              Sign in
            </Link>
            <Link to="/register" className="text-[var(--muted)] hover:text-[var(--text)] no-underline">
              Register
            </Link>
            {authUser && (
              <Link to="/guide" className="text-[var(--muted)] hover:text-[var(--text)] no-underline">
                Guide
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
