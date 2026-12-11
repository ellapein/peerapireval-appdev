import { Link } from 'react-router-dom';

const HEART_ORBIT_PATH =
  'M 110 38 C 114 14, 158 6, 184 26 C 210 46, 210 92, 186 128 C 166 158, 136 182, 110 206 C 84 182, 54 158, 34 128 C 10 92, 10 46, 36 26 C 62 6, 106 14, 110 38 Z';

export default function AuthShell({ children, orbitLogo = false }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand" aria-label="PeerApirEval introduction">
        <Link
          className={`auth-logo-link${orbitLogo ? ' has-orbit' : ''}`}
          to="/"
          aria-label="Return to PeerApirEval landing page"
        >
          <span className={`auth-logo-stage${orbitLogo ? ' has-orbit' : ''}`}>
            {orbitLogo && (
              <svg
                className="auth-logo-orbit"
                viewBox="0 0 220 220"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="auth-orbit-grad" x1="15%" y1="10%" x2="90%" y2="85%">
                    <stop offset="0%" stopColor="#ff1e68" />
                    <stop offset="55%" stopColor="#ff3b86" />
                    <stop offset="100%" stopColor="#ff7eb3" />
                  </linearGradient>
                  <filter id="auth-orbit-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="4.5" />
                  </filter>
                </defs>
                <path
                  d={HEART_ORBIT_PATH}
                  stroke="rgba(255, 116, 168, 0.28)"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <path
                  className="auth-heart-trace auth-heart-glow"
                  d={HEART_ORBIT_PATH}
                  pathLength="100"
                  stroke="#ff1f6d"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.52"
                  filter="url(#auth-orbit-glow)"
                />
                <path
                  className="auth-heart-trace"
                  d={HEART_ORBIT_PATH}
                  pathLength="100"
                  stroke="url(#auth-orbit-grad)"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  className="auth-heart-trace auth-heart-core"
                  d={HEART_ORBIT_PATH}
                  pathLength="100"
                  stroke="#ffd6e7"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.78"
                />
              </svg>
            )}
            <img className="auth-logo" src="/sorsu.png" alt="Sorsogon State University crest" />
          </span>
        </Link>
        <h1>PeerApirEval</h1>
        <p className="auth-sub">Capstone Peer Evaluation · SorSU Bulan Campus</p>
        <p className="auth-note">
          Evaluate your teammates honestly and constructively. Your feedback stays private—teammates can never read what you wrote about them.
        </p>
      </section>
      <main id="main" className="auth-panel">
        <div className="auth-card">
          {children}
          <footer className="auth-foot">
            <span>PeerApirEval · IT Capstone Evaluation</span>
            <span>SorSU CICT Bulan Campus</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
