import { lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Gate, HomeShell, ProShell, TabShell } from './components/layout';
import { visibleNav, INTEL_NAV, PRO_NAV, MARKET_NAV, SERVICES_NAV } from './components/nav';
import { useSession } from './stores/hooks';
import Launcher from './pages/Launcher';

const Dashboard = lazy(() => import('./pages/home/Dashboard'));
const PreEntrega = lazy(() => import('./pages/home/PreEntrega'));
const Mudanza = lazy(() => import('./pages/home/Mudanza'));
const Accesos = lazy(() => import('./pages/home/Accesos'));
const Asistente = lazy(() => import('./pages/home/Asistente'));
const Hogar = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.HogarHub })));
const EdificioHub = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.EdificioHub })));
const ComunidadHub = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.ComunidadHub })));
const Notificaciones = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.Notificaciones })));
const Entrega = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.Entrega })));
const Pasaporte = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.Pasaporte })));
const Posventa = lazy(() => import('./pages/home/Hogar').then((m) => ({ default: m.Posventa })));
const HomeParqueos = lazy(() => import('./pages/home/Thin').then((m) => ({ default: m.HomeParqueos })));
const HomeAmenidades = lazy(() => import('./pages/home/Thin').then((m) => ({ default: m.HomeAmenidades })));
const HomeAnuncios = lazy(() => import('./pages/home/Thin').then((m) => ({ default: m.HomeAnuncios })));
const HomeChat = lazy(() => import('./pages/home/Thin').then((m) => ({ default: m.HomeChat })));
const HomeIncidentes = lazy(() => import('./pages/home/Thin').then((m) => ({ default: m.HomeIncidentes })));

const ProResumen = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProResumen })));
const ProMudanzas = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProMudanzas })));
const ProAccesos = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProAccesos })));
const ProParqueos = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProParqueos })));
const ProAmenidades = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProAmenidades })));
const ProIncidentes = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProIncidentes })));
const ProAnuncios = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProAnuncios })));
const ProChat = lazy(() => import('./pages/pro/Pro').then((m) => ({ default: m.ProChat })));
const Avance = lazy(() => import('./pages/pro/Avance'));
const AvanceUnit = lazy(() => import('./pages/pro/Avance').then((m) => ({ default: m.AvanceUnit })));
const Entregas = lazy(() => import('./pages/pro/Entregas'));
const EntregaUnit = lazy(() => import('./pages/pro/Entregas').then((m) => ({ default: m.EntregaUnit })));

const Catalogo = lazy(() => import('./pages/market/Market').then((m) => ({ default: m.Catalogo })));
const Producto = lazy(() => import('./pages/market/Market').then((m) => ({ default: m.Producto })));
const Recomendaciones = lazy(() => import('./pages/market/Market').then((m) => ({ default: m.Recomendaciones })));
const Proveedores = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.Proveedores })));
const ProveedorPerfil = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.ProveedorPerfil })));
const Colectivas = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.Colectivas })));
const Favoritos = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.Favoritos })));
const Carrito = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.Carrito })));
const Ordenes = lazy(() => import('./pages/market/Market2').then((m) => ({ default: m.Ordenes })));
const Vecinos = lazy(() => import('./pages/market/Vecinos'));
const Proveedor = lazy(() => import('./pages/market/Proveedor'));

const Contratar = lazy(() => import('./pages/services/Services').then((m) => ({ default: m.Contratar })));
const Solicitudes = lazy(() => import('./pages/services/Services').then((m) => ({ default: m.Solicitudes })));
const Coordinacion = lazy(() => import('./pages/services/Services').then((m) => ({ default: m.Coordinacion })));
const Agenda = lazy(() => import('./pages/services/Services').then((m) => ({ default: m.Agenda })));
const Jornada = lazy(() => import('./pages/services/Services').then((m) => ({ default: m.Jornada })));

const Comercial = lazy(() => import('./pages/intelligence/Commercial').then((m) => ({ default: m.Comercial })));
const Segmentos = lazy(() => import('./pages/intelligence/Commercial').then((m) => ({ default: m.Segmentos })));
const Residentes = lazy(() => import('./pages/intelligence/Operational').then((m) => ({ default: m.Residentes })));
const Construccion = lazy(() => import('./pages/intelligence/Operational').then((m) => ({ default: m.Construccion })));
const ProveedoresIntel = lazy(() => import('./pages/intelligence/Operational').then((m) => ({ default: m.ProveedoresIntel })));
const ServiciosIntel = lazy(() => import('./pages/intelligence/Operational').then((m) => ({ default: m.ServiciosIntel })));
const Operacion = lazy(() => import('./pages/intelligence/Operational').then((m) => ({ default: m.Operacion })));

/** Redirige a la primera sección visible del rol dentro de una línea. */
function LineIndex({ items, own }: { items: typeof PRO_NAV; own: string }) {
  const s = useSession();
  const first = visibleNav(items, s.roleId)[0];
  if (!first || first.to === own) return null;
  return <Navigate to={first.to} replace />;
}
function Guard({ items, path, children }: { items: typeof PRO_NAV; path: string; children: React.ReactNode }) {
  const s = useSession();
  const ok = visibleNav(items, s.roleId).some((i) => i.to === path);
  return ok ? <>{children}</> : <Navigate to="/" replace state={{ denied: path }} />;
}
function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const s = useSession();
  const intelHome = visibleNav(INTEL_NAV, s.roleId)[0]?.to;
  const g = (items: typeof PRO_NAV, path: string, el: React.ReactNode) => <Guard items={items} path={path}>{el}</Guard>;
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Launcher />} />
        <Route path="/home" element={<Gate line="home"><HomeShell /></Gate>}>
          <Route index element={<Dashboard />} />
          <Route path="hogar" element={<Hogar />} /><Route path="edificio" element={<EdificioHub />} /><Route path="comunidad" element={<ComunidadHub />} />
          <Route path="pre-entrega" element={<PreEntrega />} /><Route path="entrega" element={<Entrega />} /><Route path="pasaporte" element={<Pasaporte />} /><Route path="posventa" element={<Posventa />} />
          <Route path="mudanza" element={<Mudanza />} /><Route path="accesos" element={<Accesos />} /><Route path="amenidades" element={<HomeAmenidades />} /><Route path="parqueos" element={<HomeParqueos />} />
          <Route path="anuncios" element={<HomeAnuncios />} /><Route path="chat" element={<HomeChat />} /><Route path="incidentes" element={<HomeIncidentes />} />
          <Route path="asistente" element={<Asistente />} /><Route path="notificaciones" element={<Notificaciones />} />
        </Route>
        <Route path="/pro" element={<Gate line="pro"><ProShell /></Gate>}>
          <Route index element={<ProResumen />} />
          <Route path="avance" element={g(PRO_NAV, '/pro/avance', <Avance />)} /><Route path="avance/:unitId" element={g(PRO_NAV, '/pro/avance', <AvanceUnit />)} />
          <Route path="entregas" element={g(PRO_NAV, '/pro/entregas', <Entregas />)} /><Route path="entregas/:unitId" element={g(PRO_NAV, '/pro/entregas', <EntregaUnit />)} />
          <Route path="mudanzas" element={g(PRO_NAV, '/pro/mudanzas', <ProMudanzas />)} /><Route path="accesos" element={g(PRO_NAV, '/pro/accesos', <ProAccesos />)} />
          <Route path="parqueos" element={g(PRO_NAV, '/pro/parqueos', <ProParqueos />)} /><Route path="amenidades" element={g(PRO_NAV, '/pro/amenidades', <ProAmenidades />)} />
          <Route path="incidentes" element={g(PRO_NAV, '/pro/incidentes', <ProIncidentes />)} /><Route path="anuncios" element={g(PRO_NAV, '/pro/anuncios', <ProAnuncios />)} />
          <Route path="chat" element={g(PRO_NAV, '/pro/chat', <ProChat />)} />
        </Route>
        <Route path="/market" element={<Gate line="market"><TabShell line="market" /></Gate>}>
          <Route index element={<Catalogo />} /><Route path="producto/:id" element={<Producto />} />
          <Route path="recomendaciones" element={g(MARKET_NAV, '/market/recomendaciones', <Recomendaciones />)} />
          <Route path="proveedores" element={<Proveedores />} /><Route path="proveedores/:id" element={<ProveedorPerfil />} /><Route path="colectivas" element={<Colectivas />} />
          <Route path="vecinos" element={g(MARKET_NAV, '/market/vecinos', <Vecinos />)} /><Route path="favoritos" element={g(MARKET_NAV, '/market/favoritos', <Favoritos />)} />
          <Route path="carrito" element={g(MARKET_NAV, '/market/carrito', <Carrito />)} /><Route path="ordenes" element={g(MARKET_NAV, '/market/ordenes', <Ordenes />)} />
          <Route path="proveedor" element={g(MARKET_NAV, '/market/proveedor', <Proveedor />)} />
        </Route>
        <Route path="/services" element={<Gate line="services"><TabShell line="services" /></Gate>}>
          <Route index element={<ServicesIndex />} />
          <Route path="solicitudes" element={g(SERVICES_NAV, '/services/solicitudes', <Solicitudes />)} /><Route path="coordinacion" element={g(SERVICES_NAV, '/services/coordinacion', <Coordinacion />)} />
          <Route path="agenda" element={g(SERVICES_NAV, '/services/agenda', <Agenda />)} /><Route path="tecnico" element={g(SERVICES_NAV, '/services/tecnico', <Jornada />)} />
        </Route>
        <Route path="/intelligence" element={<Gate line="intelligence"><TabShell line="intelligence" /></Gate>}>
          <Route index element={intelHome && intelHome !== '/intelligence' ? <Navigate to={intelHome} replace /> : <Comercial />} />
          <Route path="segmentos" element={g(INTEL_NAV, '/intelligence/segmentos', <Segmentos />)} /><Route path="residentes" element={g(INTEL_NAV, '/intelligence/residentes', <Residentes />)} />
          <Route path="construccion" element={g(INTEL_NAV, '/intelligence/construccion', <Construccion />)} /><Route path="proveedores" element={g(INTEL_NAV, '/intelligence/proveedores', <ProveedoresIntel />)} />
          <Route path="servicios" element={g(INTEL_NAV, '/intelligence/servicios', <ServiciosIntel />)} /><Route path="operacion" element={g(INTEL_NAV, '/intelligence/operacion', <Operacion />)} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
function ServicesIndex() {
  const s = useSession();
  const first = visibleNav(SERVICES_NAV, s.roleId).find((i) => i.to !== '/services');
  if (!visibleNav(SERVICES_NAV, s.roleId).some((i) => i.to === '/services') && first) return <Navigate to={first.to} replace />;
  return <Contratar />;
}
export { LineIndex };
