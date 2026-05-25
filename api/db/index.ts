import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '..', '..', 'embolism_v2.db');

let db: Awaited<ReturnType<typeof open>> | null = null;

export async function initDb() {
  if (db) return db;
  
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });
  
  return db;
}

export async function getDb() {
  if (!db) {
    await initDb();
  }
  return db!;
}

export async function closeDb() {
  if (db) {
    await db.close();
    db = null;
  }
}

export default getDb;
