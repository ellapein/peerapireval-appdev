import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';

export default function Layout() {
  const { pathname } = useLocation();

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main" className="app-main">
        <div key={pathname} className="container page-enter">
          <Outlet />
        </div>
      </main>
      <footer className="site-footer">
        <div className="container row between">
          <span>PeerApirEval · Peer Evaluation for IT Capstone Teams</span>
          <span>Sorsogon State University – CICT, Bulan Campus</span>
        </div>
      </footer>
    </>
  );
}
