import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog, Icon, Logo } from '../components/ui';
import { NAVIGATION } from '../routes/navigation';
import { ROLE_LABEL } from '../utils/format';

const ROLE_ICON = { FARMER: 'sprout', DISTRIBUTOR: 'truck', RETAILER: 'store', ADMIN: 'shieldCheck' };

function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
}

/** Longest navigation entry that matches the current path, used for the top-bar title. */
function currentItem(items, pathname) {
  return [...items]
    .filter((i) => (i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

function SidebarContent({ user, onLogout }) {
  const items = NAVIGATION[user.role] || [];
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5 lg:h-[4.5rem]">
        <Link to="/app" aria-label="Dashboard home"><Logo light /></Link>
      </div>
      <div className="mx-4 mb-5 flex items-center gap-3 rounded-2xl bg-white/[0.07] p-3 ring-1 ring-inset ring-white/10">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-leaf-400/20 text-sm font-bold text-leaf-300">{initials(user.fullName)}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{user.fullName}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-brand-100/70">
            <Icon name={ROLE_ICON[user.role]} className="h-3.5 w-3.5" /> {ROLE_LABEL[user.role]}
          </p>
        </div>
      </div>
      <p className="px-6 pb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-100/45">Workspace</p>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Dashboard">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `group relative flex min-h-[2.75rem] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive ? 'bg-white text-brand-800 shadow-sm' : 'text-brand-50/80 hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            {({ isActive }) => (
              <>
                <Icon name={item.icon} className={`h-5 w-5 shrink-0 ${isActive ? 'text-brand-600' : 'text-brand-100/60 group-hover:text-white'}`} />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/10 p-3">
        <Link to="/scan" className="flex min-h-[2.75rem] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-50/80 hover:bg-white/[0.08] hover:text-white">
          <Icon name="scan" className="h-5 w-5 text-brand-100/60" /> Verify a product
        </Link>
        <button type="button" onClick={onLogout} className="flex min-h-[2.75rem] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-brand-50/80 hover:bg-white/[0.08] hover:text-white">
          <Icon name="logout" className="h-5 w-5 text-brand-100/60" /> Log out
        </button>
      </div>
    </div>
  );
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-xl p-1 pr-2 transition hover:bg-slate-100"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
      >
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-700 text-xs font-bold text-white">{initials(user.fullName)}</span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-[10rem] truncate text-sm font-semibold text-slate-800">{user.fullName}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABEL[user.role]}</span>
        </span>
        <Icon name="chevronDown" className="hidden h-4 w-4 text-slate-400 sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-soft animate-fade-up">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user.fullName}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <Link role="menuitem" to="/app/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
            <Icon name="user" className="h-4 w-4 text-slate-400" /> Profile &amp; security
          </Link>
          <Link role="menuitem" to="/scan" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
            <Icon name="scan" className="h-4 w-4 text-slate-400" /> Verify a product
          </Link>
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onLogout(); }} className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
            <Icon name="logout" className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const esc = (e) => e.key === 'Escape' && setMobileOpen(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [mobileOpen]);

  const doLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const active = currentItem(NAVIGATION[user.role] || [], location.pathname);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[17rem] bg-brand-900 lg:block">
        <SidebarContent user={user} onLogout={() => setConfirmLogout(true)} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button type="button" className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-brand-900 shadow-2xl">
            <SidebarContent user={user} onLogout={() => setConfirmLogout(true)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[17rem]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:h-[4.5rem] lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Icon name="menu" className="h-6 w-6" />
            </button>
            <div className="min-w-0">
              <p className="hidden text-xs font-medium text-slate-400 sm:block">{ROLE_LABEL[user.role]} workspace</p>
              <p className="truncate font-display text-base font-bold text-slate-900">{active?.label || 'Dashboard'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/scan" className="btn-ghost hidden md:inline-flex"><Icon name="scan" className="h-4 w-4" /> Verify</Link>
            <UserMenu user={user} onLogout={() => setConfirmLogout(true)} />
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl animate-fade-up" key={location.pathname}><Outlet /></div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        onConfirm={doLogout}
        title="Log out?"
        message="You will need to sign in again to manage batches and transfers."
        confirmLabel="Log out"
      />
    </div>
  );
}
