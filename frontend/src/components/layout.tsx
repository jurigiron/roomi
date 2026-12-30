import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LayoutGrid, Menu, UserCog, X } from 'lucide-react';
import { LINE_INFO, canAccessLine } from '@/domain/roles';
import { relativeTime } from '@/domain/format';
import type { ProductLine } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useNow, useSession, useUnreadCount, visibleNotifications } from '@/stores/hooks';
import { Isotipo, Logo } from './brand';
import { HOME_BOTTOM, LINE_NAV, visibleNav, type NavItem } from './nav';
import { ROLE_ICON, RolePicker } from './RolePicker';
import { Badge, Button, EmptyState, Modal, Toaster, cx } from './ui';

export function DemoBadge({ className }: { className?: string }) {
  return <span className={cx('items-center gap-1.5 rounded-full bg-sand-soft px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-coffee', !/hidden|inline-flex/.test(className ?? '') && 'inline-flex', className)} title="Prototipo con datos sintéticos. Sin pagos ni autenticación reales."><span className="size-1.5 rounded-full bg-terracotta" />Demo</span>;
}

export function NotificationsList({ onNavigate }: { onNavigate?: () => void }) {
  const s = useSession();
  const notifications = useApp((x) => x.notifications);
  const markRead = useApp((x) => x.markNotificationRead);
  const nav = useNavigate();
  const now = useNow();
  const list = useMemo(() => visibleNotifications(notifications, s).sort((a, b) => b.at.localeCompare(a.at)), [notifications, s]);
  if (!list.length) return <EmptyState icon={<Bell />} title="Todo al día" text="No tienes notificaciones por ahora." />;
  return (
    <ul className="divide-y divide-line">
      {list.map((n) => {
        const unread = !n.readBy.includes(s.actor.key);
        return (
          <li key={n.id}>
            <button type="button" className="flex w-full items-start gap-3 py-3 text-left" onClick={() => { markRead(n.id); if (n.link) { nav(n.link); onNavigate?.(); } }}>
              <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', unread ? 'bg-terracotta' : 'bg-transparent')} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2"><span className="eyebrow">{n.kind}</span><span className="text-xs text-muted">{relativeTime(n.at, now)}</span></span>
                <span className={cx('block text-sm', unread ? 'font-bold' : 'font-medium')}>{n.title}</span>
                <span className="block text-[13px] text-muted">{n.body}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BellButton() {
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const markAll = useApp((x) => x.markAllNotificationsRead);
  return (
    <>
      <button type="button" aria-label={`Notificaciones${unread ? `, ${unread} sin leer` : ''}`} onClick={() => setOpen(true)} className="relative inline-flex size-10 items-center justify-center rounded-full hover:bg-forest/8">
        <Bell size={20} />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold leading-4 text-white">{unread}</span>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} side title="Notificaciones" footer={<Button variant="ghost" size="sm" onClick={markAll}>Marcar todo como leído</Button>}>
        <NotificationsList onNavigate={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function RoleButton() {
  const s = useSession();
  const [open, setOpen] = useState(false);
  const Icon = ROLE_ICON[s.roleId];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="role-button" aria-label="Cambiar de rol" className="flex h-10 max-w-[13rem] items-center gap-2 rounded-full border border-line bg-paper pl-2 pr-3 text-left hover:border-forest/40">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sage-soft"><Icon size={15} /></span>
        <span className="hidden min-w-0 leading-tight sm:block"><span className="block truncate text-[13px] font-bold">{s.role.short}</span><span className="block truncate text-[11px] text-muted">{s.unit ? `Apto. ${s.unit.number}` : s.project.name}</span></span>
        <ChevronDown size={14} className="shrink-0 text-muted" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} wide title="Explorar como…"><RolePicker compact onPicked={(home) => { setOpen(false); navigateHome(home); }} /></Modal>
    </>
  );
}
let navigateHome: (to: string) => void = () => {};

function LineSwitcher() {
  const s = useSession();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  const lines = (Object.keys(LINE_INFO) as ProductLine[]).filter((l) => canAccessLine(s.roleId, l));
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Cambiar de línea de producto" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-forest/8"><LayoutGrid size={20} /></button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-72 rounded-2xl border border-line bg-ivory p-2 shadow-xl anim-pop">
          {lines.map((l) => (
            <Link key={l} to={LINE_INFO[l].path} className="block rounded-xl px-3 py-2.5 hover:bg-forest/6">
              <span className="block font-heading text-sm font-bold">{LINE_INFO[l].label}</span><span className="text-xs text-muted">{LINE_INFO[l].tagline}</span>
            </Link>
          ))}
          <Link to="/" className="mt-1 block rounded-xl border-t border-line px-3 py-2.5 text-sm font-semibold hover:bg-forest/6">Pantalla de acceso al prototipo</Link>
        </div>
      )}
    </div>
  );
}

function HeaderControls() {
  const nav = useNavigate();
  navigateHome = (to) => nav(to);
  return (
    <div className="flex items-center gap-1">
      <DemoBadge className="mr-1 hidden xs:inline-flex" />
      <LineSwitcher />
      <BellButton />
      <RoleButton />
    </div>
  );
}

function ProjectChip() {
  const s = useSession();
  return <span className="hidden truncate text-sm text-muted md:inline">{s.project.name} · {s.project.zone}</span>;
}

function Loading() {
  return <div className="flex min-h-[40vh] items-center justify-center"><Isotipo size={40} className="animate-pulse" /></div>;
}

// ───── Home: móvil primero, navegación inferior ─────
export function HomeShell() {
  const s = useSession();
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-ivory/92 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Link to="/home" className="flex items-center gap-3" aria-label="ROOMI Home"><Logo height={26} /><span className="hidden border-l border-line pl-3 text-sm font-semibold sm:block">Home</span></Link>
          <HeaderControls />
        </div>
      </header>
      <nav aria-label="Navegación principal" className="sticky top-14 z-20 hidden border-b border-line bg-ivory/92 backdrop-blur md:block">
        <div className="mx-auto flex max-w-5xl gap-1 px-4 py-1.5">
          {HOME_BOTTOM.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold', isActive ? 'bg-forest text-ivory' : 'hover:bg-forest/8')}><n.icon size={16} />{n.label}</NavLink>)}
          <span className="ml-auto self-center"><ProjectChip /></span>
        </div>
      </nav>
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:pb-12 md:pt-8"><Suspense fallback={<Loading />}><Outlet key={s.unitId ?? 'x'} /></Suspense></main>
      <nav aria-label="Navegación inferior" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/96 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <ul className="mx-auto flex max-w-md">
          {HOME_BOTTOM.map((n) => (
            <li key={n.to} className="flex-1">
              <NavLink to={n.to} end={n.end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold', isActive ? 'text-forest' : 'text-muted')}>
                {({ isActive }) => (<><span className={cx('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-sand')}><n.icon size={19} /></span>{n.label}</>)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <Toaster />
    </div>
  );
}

// ───── Pro: sidebar de escritorio ─────
export function ProShell() {
  const s = useSession();
  const items = visibleNav(LINE_NAV.pro, s.roleId);
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  useEffect(() => { setDrawer(false); }, [loc.pathname]);
  const side = (
    <div className="flex h-full flex-col bg-forest text-ivory">
      <div className="flex h-16 items-center justify-between px-5"><Link to="/pro" aria-label="ROOMI Pro"><Logo inverse height={28} /></Link><Badge tone="sand" className="!bg-ivory/12 !text-ivory">Pro</Badge></div>
      <div className="px-5 pb-3 text-xs text-ivory/60">{s.project.name}<br />{s.project.municipality} · {s.project.zone}</div>
      <nav aria-label="Navegación de ROOMI Pro" className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4 scroll-thin">
        {items.map((n) => <SideLink key={n.to} n={n} />)}
      </nav>
      <div className="border-t border-ivory/10 p-4 text-xs text-ivory/60"><DemoBadge className="!bg-ivory/12 !text-ivory" /> <span className="ml-1">Datos sintéticos</span></div>
    </div>
  );
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh lg:block">{side}</aside>
      {drawer && <div className="fixed inset-0 z-50 lg:hidden"><div className="absolute inset-0 bg-forest/45" onClick={() => setDrawer(false)} /><div className="relative h-full w-72 anim-slide">{side}<button className="absolute right-3 top-4 text-ivory" aria-label="Cerrar menú" onClick={() => setDrawer(false)}><X size={20} /></button></div></div>}
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-ivory/92 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-2"><button className="inline-flex size-10 items-center justify-center rounded-full hover:bg-forest/8 lg:hidden" aria-label="Abrir menú" onClick={() => setDrawer(true)}><Menu size={20} /></button><span className="text-sm font-semibold">{s.role.label}</span><ProjectChip /></div>
          <HeaderControls />
        </header>
        <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8 lg:py-8"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      </div>
      <Toaster />
    </div>
  );
}
function SideLink({ n }: { n: NavItem }) {
  return <NavLink to={n.to} end={n.end} className={({ isActive }) => cx('flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors', isActive ? 'bg-ivory text-forest' : 'text-ivory/80 hover:bg-ivory/10')}><n.icon size={18} />{n.label}</NavLink>;
}

// ───── Market, Services, Intelligence: navegación por pestañas ─────
export function TabShell({ line }: { line: Exclude<ProductLine, 'home' | 'pro'> }) {
  const s = useSession();
  const items = visibleNav(LINE_NAV[line], s.roleId);
  const info = LINE_INFO[line];
  const dark = line === 'intelligence';
  return (
    <div className={cx('min-h-dvh', dark && 'bg-ivory')}>
      <header className={cx('sticky top-0 z-30 border-b backdrop-blur', dark ? 'border-forest-deep bg-forest text-ivory' : 'border-line bg-ivory/92')}>
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-2 px-4 lg:px-8">
          <Link to={info.path} className="flex items-center gap-3" aria-label={info.label}><Logo inverse={dark} height={26} /><span className={cx('hidden border-l pl-3 text-sm font-semibold sm:block', dark ? 'border-ivory/25' : 'border-line')}>{info.label.replace('ROOMI ', '')}</span></Link>
          <div className={dark ? '[&_button]:text-ivory [&_button:hover]:bg-ivory/10 [&_.rounded-full.border]:border-ivory/25 [&_.rounded-full.border]:bg-ivory/10 [&_.text-muted]:text-ivory/60' : ''}><HeaderControls /></div>
        </div>
        <nav aria-label={`Navegación de ${info.label}`} className={cx('border-t', dark ? 'border-ivory/10' : 'border-line')}>
          <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4 py-1.5 scroll-thin lg:px-8">
            {items.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cx('inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold', dark ? (isActive ? 'bg-ivory text-forest' : 'text-ivory/80 hover:bg-ivory/10') : isActive ? 'bg-forest text-ivory' : 'hover:bg-forest/8')}>
                <n.icon size={15} />{n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8 lg:py-8"><Suspense fallback={<Loading />}><Outlet /></Suspense></main>
      <Toaster />
    </div>
  );
}
export function Gate({ line, children }: { line: ProductLine; children: ReactNode }) {
  const s = useSession();
  const nav = useNavigate();
  if (canAccessLine(s.roleId, line)) return <>{children}</>;
  return (
    <div className="mx-auto max-w-lg px-4 py-20">
      <EmptyState icon={<UserCog size={28} />} title={`Tu rol no incluye ${LINE_INFO[line].label}`} text="Los permisos de este prototipo son simulados. Cambia de rol para explorar esta experiencia."
        action={<Button onClick={() => nav('/')}>Elegir otro rol</Button>} />
    </div>
  );
}
