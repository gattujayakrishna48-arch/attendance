import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const projectRoot = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(projectRoot, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'cadence.db');
const db = new Database(dbPath);

// Concurrency & throughput tuning for 100+ simultaneous users
db.pragma('journal_mode = WAL');
db.pragma('busy_timeout = 5000');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');
db.pragma('cache_size = -16000'); // ~16 MB in-memory page cache
db.pragma('temp_store = MEMORY');

const schemaPath = path.join(projectRoot, 'schema.sql');
const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
db.exec(schemaSql);

// Prune expired sessions on startup and hourly to keep lookups fast
function pruneExpiredSessions() {
  try {
    db.prepare(`DELETE FROM sessions WHERE expires_at <= datetime('now')`).run();
  } catch {
    // Non-fatal background maintenance
  }
}

pruneExpiredSessions();
const cleanupTimer = setInterval(pruneExpiredSessions, 60 * 60 * 1000);
cleanupTimer.unref();

export default db;
