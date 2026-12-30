import {
  BarChart3, Boxes, Building2, CalendarClock, CalendarDays, ClipboardCheck, ClipboardList, FileText, Gauge, HardHat, Heart, Home, Layers, LineChart, MapPinned,
  Megaphone, MessagesSquare, PackageCheck, ParkingSquare, QrCode, ShieldCheck, ShoppingBag, ShoppingCart, Sparkles, Store, Tag, Truck, Users, Wallet, Wrench, Hammer,
  Siren, UsersRound, type LucideIcon,
} from 'lucide-react';
import type { ProductLine, RoleId } from '@/domain/types';

export interface NavItem { to: string; label: string; icon: LucideIcon; roles?: RoleId[]; end?: boolean }

export const HOME_BOTTOM: NavItem[] = [
  { to: '/home', label: 'Inicio', icon: Home, end: true },
  { to: '/home/hogar', label: 'Mi hogar', icon: Building2 },
  { to: '/home/edificio', label: 'Edificio', icon: CalendarDays },
  { to: '/home/comunidad', label: 'Comunidad', icon: UsersRound },
  { to: '/home/asistente', label: 'Asistente', icon: Sparkles },
];
const PRO_ALL: RoleId[] = ['desarrolladora', 'supervisor', 'inspector', 'administracion', 'seguridad', 'superadmin'];
export const PRO_NAV: NavItem[] = [
  { to: '/pro', label: 'Resumen', icon: Gauge, end: true, roles: PRO_ALL },
  { to: '/pro/avance', label: 'Mapa de avance', icon: HardHat, roles: ['desarrolladora', 'supervisor', 'inspector', 'administracion', 'superadmin'] },
  { to: '/pro/entregas', label: 'Entregas y checklist', icon: ClipboardCheck, roles: ['desarrolladora', 'supervisor', 'inspector', 'administracion', 'superadmin'] },
  { to: '/pro/mudanzas', label: 'Mudanzas', icon: Truck, roles: ['administracion', 'seguridad', 'superadmin'] },
  { to: '/pro/accesos', label: 'Accesos QR', icon: QrCode, roles: ['seguridad', 'administracion', 'superadmin'] },
  { to: '/pro/parqueos', label: 'Parqueos de visita', icon: ParkingSquare, roles: ['seguridad', 'administracion', 'superadmin'] },
  { to: '/pro/amenidades', label: 'Amenidades', icon: CalendarClock, roles: ['administracion', 'superadmin'] },
  { to: '/pro/incidentes', label: 'Incidentes', icon: Siren, roles: ['administracion', 'desarrolladora', 'seguridad', 'superadmin'] },
  { to: '/pro/anuncios', label: 'Anuncios', icon: Megaphone, roles: ['administracion', 'desarrolladora', 'superadmin'] },
  { to: '/pro/chat', label: 'Chat y moderación', icon: MessagesSquare, roles: ['administracion', 'superadmin'] },
];
export const MARKET_NAV: NavItem[] = [
  { to: '/market', label: 'Catálogo', icon: ShoppingBag, end: true },
  { to: '/market/recomendaciones', label: 'Para tu apartamento', icon: Sparkles, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin'] },
  { to: '/market/proveedores', label: 'Proveedores', icon: Store },
  { to: '/market/colectivas', label: 'Compras colectivas', icon: Tag },
  { to: '/market/vecinos', label: 'Entre vecinos', icon: Users, roles: ['propietario', 'inquilino', 'superadmin', 'administracion'] },
  { to: '/market/favoritos', label: 'Favoritos', icon: Heart, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin'] },
  { to: '/market/carrito', label: 'Carrito', icon: ShoppingCart, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin'] },
  { to: '/market/ordenes', label: 'Mis órdenes', icon: PackageCheck, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin'] },
  { to: '/market/proveedor', label: 'Portal proveedor', icon: Boxes, roles: ['proveedor', 'superadmin'] },
];
export const SERVICES_NAV: NavItem[] = [
  { to: '/services', label: 'Contratar', icon: Wrench, end: true, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin', 'coordinador_servicios'] },
  { to: '/services/solicitudes', label: 'Mis solicitudes', icon: ClipboardList, roles: ['comprador_preentrega', 'propietario', 'inquilino', 'superadmin'] },
  { to: '/services/coordinacion', label: 'Coordinación', icon: Layers, roles: ['coordinador_servicios', 'superadmin'] },
  { to: '/services/agenda', label: 'Agenda técnica', icon: CalendarDays, roles: ['coordinador_servicios', 'tecnico', 'superadmin'] },
  { to: '/services/tecnico', label: 'Mi jornada', icon: Hammer, roles: ['tecnico', 'superadmin'] },
];
export const INTEL_NAV: NavItem[] = [
  { to: '/intelligence', label: 'Inteligencia comercial', icon: LineChart, end: true, roles: ['desarrolladora', 'superadmin'] },
  { to: '/intelligence/segmentos', label: 'Segmentación', icon: Users, roles: ['desarrolladora', 'superadmin'] },
  { to: '/intelligence/residentes', label: 'Residentes', icon: Building2, roles: ['desarrolladora', 'administracion', 'superadmin'] },
  { to: '/intelligence/construccion', label: 'Construcción', icon: HardHat, roles: ['desarrolladora', 'superadmin'] },
  { to: '/intelligence/proveedores', label: 'Proveedores', icon: Store, roles: ['desarrolladora', 'superadmin', 'coordinador_servicios'] },
  { to: '/intelligence/servicios', label: 'Servicios técnicos', icon: Wrench, roles: ['coordinador_servicios', 'desarrolladora', 'superadmin'] },
  { to: '/intelligence/operacion', label: 'Operación residencial', icon: BarChart3, roles: ['administracion', 'desarrolladora', 'superadmin'] },
];
export const LINE_NAV: Record<Exclude<ProductLine, 'home'>, NavItem[]> = { pro: PRO_NAV, market: MARKET_NAV, services: SERVICES_NAV, intelligence: INTEL_NAV };
export function visibleNav(items: NavItem[], role: RoleId): NavItem[] {
  return items.filter((i) => !i.roles || i.roles.includes(role));
}
export { FileText, MapPinned, ShieldCheck, Wallet };
