// Roles simulados y permisos. No es autenticación: solo decide qué experiencias y acciones se muestran.
import type { ProductLine, RoleId } from './types';

export interface RoleDef {
  id: RoleId; label: string; short: string; description: string; lines: ProductLine[]; home: string;
  needsUnit: 'resident' | 'buyer' | null; group: 'residente' | 'obra' | 'operacion' | 'comercio' | 'servicios' | 'plataforma';
}

export const ROLES: RoleDef[] = [
  { id: 'comprador_preentrega', label: 'Comprador en pre-entrega', short: 'Comprador', description: 'Sigue pagos, avance de obra y entrega de su apartamento.', lines: ['home', 'market', 'services'], home: '/home', needsUnit: 'buyer', group: 'residente' },
  { id: 'propietario', label: 'Propietario', short: 'Propietario', description: 'Vive o administra su apartamento: mudanza, accesos, amenidades y mantenimiento.', lines: ['home', 'market', 'services'], home: '/home', needsUnit: 'resident', group: 'residente' },
  { id: 'inquilino', label: 'Inquilino', short: 'Inquilino', description: 'Usa el edificio, reserva amenidades, reporta incidentes y contrata servicios.', lines: ['home', 'market', 'services'], home: '/home', needsUnit: 'resident', group: 'residente' },
  { id: 'desarrolladora', label: 'Desarrolladora', short: 'Desarrolladora', description: 'Ve avance, entregas, posventa e inteligencia de proyectos.', lines: ['pro', 'intelligence'], home: '/pro', needsUnit: null, group: 'obra' },
  { id: 'supervisor', label: 'Supervisor de construcción', short: 'Supervisor', description: 'Actualiza el avance por partida y publica hitos.', lines: ['pro'], home: '/pro/avance', needsUnit: null, group: 'obra' },
  { id: 'inspector', label: 'Inspector de calidad', short: 'Inspector', description: 'Ejecuta el checklist de entrega y las reinspecciones.', lines: ['pro'], home: '/pro/entregas', needsUnit: null, group: 'obra' },
  { id: 'administracion', label: 'Administración', short: 'Administración', description: 'Opera el edificio: mudanzas, amenidades, anuncios, chat e incidentes.', lines: ['pro', 'intelligence'], home: '/pro', needsUnit: null, group: 'operacion' },
  { id: 'seguridad', label: 'Seguridad y recepción', short: 'Seguridad', description: 'Valida pases QR y actualiza parqueos de visita.', lines: ['pro'], home: '/pro/accesos', needsUnit: null, group: 'operacion' },
  { id: 'proveedor', label: 'Proveedor', short: 'Proveedor', description: 'Gestiona catálogo, órdenes y comisiones de su empresa.', lines: ['market'], home: '/market/proveedor', needsUnit: null, group: 'comercio' },
  { id: 'coordinador_servicios', label: 'Coordinador de servicios técnicos', short: 'Coordinación', description: 'Revisa solicitudes, cotiza, asigna técnicos y agenda.', lines: ['services', 'intelligence'], home: '/services/coordinacion', needsUnit: null, group: 'servicios' },
  { id: 'tecnico', label: 'Técnico', short: 'Técnico', description: 'Ve su jornada, ejecuta órdenes y sube evidencia.', lines: ['services'], home: '/services/tecnico', needsUnit: null, group: 'servicios' },
  { id: 'superadmin', label: 'Superadministrador ROOMI', short: 'Superadmin', description: 'Acceso completo a las cinco líneas para demostración.', lines: ['home', 'pro', 'market', 'services', 'intelligence'], home: '/pro', needsUnit: null, group: 'plataforma' },
];

export const LINE_INFO: Record<ProductLine, { label: string; tagline: string; path: string }> = {
  home: { label: 'ROOMI Home', tagline: 'Tu propiedad, entregas y vida diaria', path: '/home' },
  pro: { label: 'ROOMI Pro', tagline: 'Obra, entrega y administración del edificio', path: '/pro' },
  market: { label: 'ROOMI Market', tagline: 'Catálogo, compras y vecinos', path: '/market' },
  services: { label: 'ROOMI Services', tagline: 'Instalaciones, reparaciones y mantenimiento', path: '/services' },
  intelligence: { label: 'ROOMI Intelligence', tagline: 'Datos para decidir mejor', path: '/intelligence' },
};

export type Permission =
  | 'moves.request' | 'moves.manage' | 'access.create' | 'access.validate' | 'amenity.book' | 'amenity.manage'
  | 'parking.update' | 'progress.update' | 'checklist.inspect' | 'checklist.sign' | 'incident.report' | 'incident.manage'
  | 'announce.manage' | 'chat.resident' | 'chat.moderate' | 'listing.create' | 'listing.moderate' | 'service.request'
  | 'service.coordinate' | 'service.execute' | 'supplier.manage' | 'shop' | 'prebuy.view' | 'groupbuy.manage' | 'reset';

const P: Record<Permission, RoleId[]> = {
  'moves.request': ['propietario', 'inquilino', 'superadmin'],
  'moves.manage': ['administracion', 'superadmin'],
  'access.create': ['propietario', 'inquilino', 'superadmin'],
  'access.validate': ['seguridad', 'administracion', 'superadmin'],
  'amenity.book': ['propietario', 'inquilino', 'superadmin'],
  'amenity.manage': ['administracion', 'superadmin'],
  'parking.update': ['seguridad', 'administracion', 'superadmin'],
  'progress.update': ['supervisor', 'superadmin'],
  'checklist.inspect': ['inspector', 'supervisor', 'superadmin'],
  'checklist.sign': ['comprador_preentrega', 'propietario', 'superadmin'],
  'incident.report': ['propietario', 'inquilino', 'comprador_preentrega', 'superadmin'],
  'incident.manage': ['administracion', 'superadmin'],
  'announce.manage': ['administracion', 'superadmin'],
  'chat.resident': ['propietario', 'inquilino', 'superadmin'],
  'chat.moderate': ['administracion', 'superadmin'],
  'listing.create': ['propietario', 'inquilino', 'superadmin'],
  'listing.moderate': ['administracion', 'superadmin'],
  'service.request': ['propietario', 'inquilino', 'comprador_preentrega', 'superadmin'],
  'service.coordinate': ['coordinador_servicios', 'superadmin'],
  'service.execute': ['tecnico', 'superadmin'],
  'supplier.manage': ['proveedor', 'superadmin'],
  'shop': ['propietario', 'inquilino', 'comprador_preentrega', 'superadmin'],
  'prebuy.view': ['comprador_preentrega', 'superadmin'],
  'groupbuy.manage': ['administracion', 'superadmin', 'proveedor'],
  'reset': ['superadmin', 'administracion', 'desarrolladora', 'propietario', 'inquilino', 'comprador_preentrega', 'supervisor', 'inspector', 'seguridad', 'proveedor', 'coordinador_servicios', 'tecnico'],
};

export function can(role: RoleId, perm: Permission): boolean {
  return P[perm].includes(role);
}
export function roleDef(id: RoleId): RoleDef {
  return ROLES.find((r) => r.id === id)!;
}
export function canAccessLine(role: RoleId, line: ProductLine): boolean {
  return roleDef(role).lines.includes(line);
}
export function isResidentRole(role: RoleId): boolean {
  return role === 'propietario' || role === 'inquilino' || role === 'comprador_preentrega';
}
