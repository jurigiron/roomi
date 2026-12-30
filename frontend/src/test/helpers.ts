import fs from 'node:fs';
import path from 'node:path';
import { setClock } from '@/domain/clock';
import { StaticJsonRepository } from '@/repositories';
import { createAppStore, memoryStorage } from '@/stores/appStore';
import type { Seed } from '@/domain/types';

const DATA = path.resolve(__dirname, '../../public/data');
export const fsRepo = new StaticJsonRepository(async (p) => JSON.parse(fs.readFileSync(path.join(DATA, p), 'utf-8')));

let seedPromise: Promise<Seed> | null = null;
export function loadSeedOnce(): Promise<Seed> {
  seedPromise ??= fsRepo.loadSeed();
  return seedPromise;
}
export async function freshStore(storage = memoryStorage()) {
  const seed = await loadSeedOnce();
  setClock(seed.manifest.demoNow, true);
  const store = createAppStore(storage);
  store.getState().bootstrap(seed);
  return { store, seed, storage };
}
