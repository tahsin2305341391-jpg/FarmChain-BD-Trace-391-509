import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon, Logo } from '../components/ui';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
  { to: '/scan', label: 'Verify Product' },
];

function FooterColumn({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-brand-200">{title}</h3>
      <ul className="mt-4 space-y-2.5 text-sm text-brand-50/75">{children}</ul>
    </div>
  );
}

export default function PublicLayout() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkCls = ({ isActive }) => `relative rounded-lg px-3 py-2 text-sm font-semibold transition ${
    isActive ? 'text-brand-700' : 'text-slate-600 hover:text-slate-900'
  }`;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">
        Skip to content
      </a>
      <header className={`sticky top-0 z-40 border-b bg-white/90 backdrop-blur-md transition-shadow ${scrolled ? 'border-slate-200 shadow-soft' : 'border-transparent'}`}>
        <div className="container-page flex h-16 items-center justify-between gap-4 lg:h-[4.5rem]">
          <Link to="/" aria-label="FarmChain Trace home"><Logo /></Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{l.label}</NavLink>)}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? (
              <Link to="/app" className="btn-primary">Open dashboard <Icon name="arrowRight" className="h-4 w-4" /></Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">Log in</Link>
                <Link to="/register" className="btn-primary">Get started</Link>
              </>
            )}
          </div>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>
            <Icon name={open ? 'x' : 'menu'} className="h-6 w-6" />
          </button>
        </div>
        {open && (
          <div className="border-t border-slate-100 bg-white shadow-soft md:hidden">
            <nav className="container-page flex flex-col gap-1 py-4" aria-label="Mobile">
              {LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `rounded-xl px-3 py-3 text-base font-semibold ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-50'}`}>
                  {l.label}
                </NavLink>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2">
                {isAuthenticated ? (
                  <Link to="/app" className="btn-primary col-span-2">Open dashboard</Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary">Log in</Link>
                    <Link to="/register" className="btn-primary">Get started</Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main" className="flex-1"><Outlet /></main>

      <footer className="bg-brand-950 text-white">
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-50/70">
              Farm-to-table traceability for Bangladesh&apos;s agricultural supply chain. Every hand-over from farmer to
              retailer is accepted, recorded and linked with SHA-256 hashes so consumers can check a product&apos;s journey.
            </p>
            <Link to="/scan" className="btn-light mt-6"><Icon name="scan" className="h-4 w-4" /> Verify a product</Link>
          </div>
          <div className="lg:col-span-2">
            <FooterColumn title="Platform">
              <li><Link className="hover:text-white" to="/how-it-works">How it works</Link></li>
              <li><Link className="hover:text-white" to="/scan">Scan a QR code</Link></li>
              <li><Link className="hover:text-white" to="/about">About the project</Link></li>
              <li><Link className="hover:text-white" to="/credits">Photo credits</Link></li>
            </FooterColumn>
          </div>
          <div className="lg:col-span-2">
            <FooterColumn title="Partners">
              <li><Link className="hover:text-white" to="/register">Join as a farmer</Link></li>
              <li><Link className="hover:text-white" to="/register">Join as a distributor</Link></li>
              <li><Link className="hover:text-white" to="/register">Join as a retailer</Link></li>
              <li><Link className="hover:text-white" to="/login">Partner login</Link></li>
            </FooterColumn>
          </div>
          <div className="lg:col-span-3">
            <FooterColumn title="Project">
              <li>Daffodil International University</li>
              <li>Taskin Tanisha Tahsin</li>
              <li>Joya</li>
            </FooterColumn>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col gap-2 py-5 text-xs text-brand-50/55 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} FarmChain Trace. Academic software engineering project. Photographs: Wikimedia Commons contributors, CC BY / CC BY-SA (<Link to="/credits" className="underline hover:text-white">credits</Link>).</p>
            <p>Hash-linked records detect changes to stored history; they do not by themselves prove physical product quality.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
