import { openDB, DBSchema } from 'idb';
import { MangaProject } from '../types/index.ts';

interface MangaDB extends DBSchema {
  projects: {
    key: string;
    value: MangaProject;
  };
}

const DB_NAME = 'mangauz_database';
const DB_VERSION = 1;

export async function getDb() {
  return openDB<MangaDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
    },
  });
}

export async function saveProjectToDb(project: MangaProject): Promise<void> {
  const db = await getDb();
  await db.put('projects', project);
}

export async function getAllProjectsFromDb(): Promise<MangaProject[]> {
  const db = await getDb();
  return db.getAll('projects');
}

export async function getProjectFromDb(id: string): Promise<MangaProject | undefined> {
  const db = await getDb();
  return db.get('projects', id);
}

export async function deleteProjectFromDb(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('projects', id);
}
