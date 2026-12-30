// Catálogo estático (no persistido): proyectos, torres, unidades, personas. Se carga desde el repositorio.
import { create } from 'zustand';
import type { Amenity, Buyer, Catalog, Person, Persona, Project, Seed, Tower, Unit, UnitType } from '@/domain/types';

export interface CatalogIndex {
  project: Map<string, Project>; tower: Map<string, Tower>; unit: Map<string, Unit>; type: Map<string, UnitType>; person: Map<string, Person>;
  buyerByUnit: Map<string, Buyer>; persona: Map<string, Persona>; amenity: Map<string, Amenity>; unitsByProject: Map<string, Unit[]>;
}
export function indexCatalog(c: Catalog): CatalogIndex {
  const unitsByProject = new Map<string, Unit[]>();
  for (const u of c.units) {
    const l = unitsByProject.get(u.projectId) ?? [];
    l.push(u);
    unitsByProject.set(u.projectId, l);
  }
  return {
    project: new Map(c.projects.map((x) => [x.projectId, x])), tower: new Map(c.towers.map((x) => [x.towerId, x])),
    unit: new Map(c.units.map((x) => [x.unitId, x])), type: new Map(c.unitTypes.map((x) => [x.unitTypeId, x])),
    person: new Map(c.people.map((x) => [x.customerId, x])), buyerByUnit: new Map(c.buyers.map((x) => [x.unitId, x])),
    persona: new Map(c.personas.map((x) => [x.roleId, x])), amenity: new Map(c.amenities.map((x) => [x.amenityId, x])), unitsByProject,
  };
}

interface CatalogState { seed: Seed | null; index: CatalogIndex | null; set: (seed: Seed) => void }
export const useCatalog = create<CatalogState>((set) => ({ seed: null, index: null, set: (seed) => set({ seed, index: indexCatalog(seed.catalog) }) }));

export function getSeed(): Seed {
  const s = useCatalog.getState().seed;
  if (!s) throw new Error('El catálogo aún no se ha cargado.');
  return s;
}
export function getIndex(): CatalogIndex {
  const i = useCatalog.getState().index;
  if (!i) throw new Error('El catálogo aún no se ha cargado.');
  return i;
}
