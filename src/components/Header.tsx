import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Home, LogOut, Menu, Pencil, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import ProfileAccountModal from './ProfileAccountModal';

type NavItem = { to: string; label: string; end?: boolean };

const STUDENT_LINKS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/my-evaluations', label: 'My Evaluations' },
  { to: '/team', label: 'My Team' },
  { to: '/profile', label: 'Profile' },
  { to: '/guide', label: 'Guide' },
];

const ADVISER_LINKS: NavItem[] = [
  { to: '/adviser', label: 'Results', end: true },
  { to: '/adviser/grades', label: 'Grades' },
  { to: '/adviser/teams', label: 'Manage Teams' },
  { to: '/adviser/audit-log', label: 'Audit Log' },
  { to: '/guide', label: 'Guide' },
];

export default function Header() {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const links = profile?.role === 'adviser' ? ADVISER_LINKS : STUDENT_LINKS;

  const signOut = async () => {
    setOpen(false);
    await logout();
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link
          className="brand"
          to={profile ? (profile.role === 'adviser' ? '/adviser' : '/dashboard') : '/'}
          onClick={() => setOpen(false)}
        >
          <img
            src="/sorsu.png"
            alt="Sorsogon State University logo"
            className="brand-logo"
            width={34}
            height={34}
          />
          <span>PeerApirEval</span>
        </Link>

        {profile && (
          <>
            <button
              className="nav-toggle"
              type="button"
              aria-expanded={open}
              aria-controls="main-nav"
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X size={16} strokeWidth={1.75} aria-hidden="true" /> : <Menu size={16} strokeWidth={1.75} aria-hidden="true" />}
              <span>{open ? 'Close' : 'Menu'}</span>
            </button>

            <nav className={`nav ${open ? 'open' : ''}`} id="main-nav" aria-label="Main navigation">
              <ul>
                {links.map((l) => (
                  <li key={l.to}>
                    <NavLink to={l.to} end={l.end ?? false} onClick={() => setOpen(false)}>
                      {l.label}
                    </NavLink>
                  </li>
                ))}
              </ul>

              <div className="user-chip">
                <button
                  type="button"
                  className="user-profile-trigger"
                  onClick={() => {
                    setOpen(false);
                    setProfileOpen(true);
                  }}
                  title="Edit name and profile picture"
                  aria-label="Edit your name and profile picture"
                >
                  <Avatar name={profile.name} photoUrl={profile.photoUrl} size="sm" />
                  <span className="who">
                    <strong>{profile.name.split(' ')[0]}</strong>
                    <small>{profile.role === 'adviser' ? 'Adviser' : 'Student'}</small>
                  </span>
                  <Pencil size={13} strokeWidth={1.75} className="muted" aria-hidden="true" />
                </button>
                <div className="user-actions">
                  <Link
                    className="btn ghost sm"
                    to="/"
                    onClick={() => setOpen(false)}
                    title="Return to Landing Page"
                  >
                    <Home size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Landing Page</span>
                  </Link>
                  <button className="btn ghost sm" type="button" onClick={signOut}>
                    <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>
            </nav>
          </>
        )}
      </div>
      <ProfileAccountModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </header>
  );
}
