import { initDb } from './index.js';

export const INIT_SQL = `
CREATE TABLE IF NOT EXISTS snapshots_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  soil_drought REAL NOT NULL,
  transpiration_pull REAL NOT NULL,
  water_potential REAL NOT NULL,
  embolism_rate REAL NOT NULL,
  vessel_count INTEGER NOT NULL,
  critical_pressure REAL NOT NULL,
  vessel_diameter REAL NOT NULL,
  vessel_data TEXT NOT NULL,
  version TEXT DEFAULT '2.0',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_snapshots_date ON snapshots_v2(created_at);
CREATE INDEX IF NOT EXISTS idx_snapshots_embolism ON snapshots_v2(embolism_rate);
CREATE INDEX IF NOT EXISTS idx_snapshots_drought ON snapshots_v2(soil_drought);

CREATE TABLE IF NOT EXISTS simulation_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
  end_time DATETIME,
  initial_soil_drought REAL NOT NULL,
  initial_transpiration_pull REAL NOT NULL,
  final_embolism_rate REAL,
  total_steps INTEGER,
  status TEXT DEFAULT 'running'
);

CREATE TABLE IF NOT EXISTS model_params (
  id INTEGER PRIMARY KEY,
  param_key TEXT UNIQUE NOT NULL,
  param_value REAL NOT NULL,
  description TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO model_params (id, param_key, param_value, description) VALUES
(1, 'diameter_sensitivity', 2.5, '栓塞概率对直径的敏感度指数'),
(2, 'avalanche_exponent', 1.5, '雪崩效应乘数指数'),
(3, 'neighbor_influence', 0.12, '邻居栓塞传播影响力'),
(4, 'base_probability_scale', 0.25, '基础栓塞概率缩放因子');
`;

export async function initializeDatabase() {
  const db = await initDb();
  await db.exec(INIT_SQL);
  return db;
}

export default initializeDatabase;
