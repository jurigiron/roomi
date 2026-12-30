// Acceso a datos desacoplado de la UI. Hoy lee JSON estáticos; mañana puede apuntar a una API/PostgreSQL
// implementando la misma interfaz `RoomiRepository`.
import type { Seed } from '@/domain/types';

export type CubeName =
  | 'funnel' | 'sales' | 'payments' | 'units' | 'progress' | 'partidas' | 'quality' | 'corrections' | 'residents' | 'amenities'
  | 'orders' | 'engagement' | 'services' | 'incidents' | 'access' | 'operations' | 'inventory';
export type Row = Record<string, string | number | boolean | null>;
export interface Kpi { kpiId: string; projectId: string; label: string; value: number | null; numerator: number | null; denominator: number | null; unit: string; population: string }

export interface RoomiRepository {
  loadSeed(): Promise<Seed>;
  loadCube(name: CubeName): Promise<Row[]>;
  loadKpis(): Promise<Kpi[]>;
}

type FetchJson = (path: string) => Promise<unknown>;

export class StaticJsonRepository implements RoomiRepository {
  private cache = new Map<string, Promise<unknown>>();
  constructor(private readonly fetchJson: FetchJson) {}

  private get<T>(path: string): Promise<T> {
    if (!this.cache.has(path)) this.cache.set(path, this.fetchJson(path));
    return this.cache.get(path) as Promise<T>;
  }
  async loadSeed(): Promise<Seed> {
    const [manifest, catalog, commerce, operations, construction] = await Promise.all([
      this.get('manifest.json'), this.get('catalog.json'), this.get('commerce.json'), this.get('operations.json'), this.get('construction.json'),
    ]);
    return { manifest, catalog, commerce, operations, construction } as Seed;
  }
  async loadCube(name: CubeName): Promise<Row[]> {
    const t = await this.get<{ columns: string[]; rows: (string | number | boolean | null)[][] }>(`analytics/${name}.json`);
    return t.rows.map((r) => Object.fromEntries(t.columns.map((c, i) => [c, r[i]])) as Row);
  }
  async loadKpis(): Promise<Kpi[]> {
    return this.get<Kpi[]>('analytics/kpis.json');
  }
}

export function browserFetchJson(base = import.meta.env.BASE_URL): FetchJson {
  return async (path) => {
    const res = await fetch(`${base}data/${path}`);
    if (!res.ok) throw new Error(`No se pudo cargar ${path} (${res.status})`);
    return res.json();
  };
}
export const repository: RoomiRepository = new StaticJsonRepository(browserFetchJson());
