import { Request, Response } from 'express';
import { getDb } from '../db/index.js';
import { initializeDatabase } from '../db/init.js';
import {
  VesselVector,
  compressVesselVectors,
  decompressVesselVectors,
  calculateVesselStats
} from '../models/VesselSnapshot.js';

let dbInitialized = false;

async function ensureDbInitialized() {
  if (!dbInitialized) {
    await initializeDatabase();
    dbInitialized = true;
  }
}

export async function createSnapshotV2(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    
    const {
      name,
      soilDrought,
      transpirationPull,
      waterPotential,
      embolismRate,
      vessels,
      criticalPressure = -1.5,
      vesselDiameter = 35
    } = req.body;
    
    if (!name || !Array.isArray(vessels)) {
      return res.status(400).json({ error: 'Missing required fields: name or vessels array' });
    }
    
    const vesselData = compressVesselVectors(vessels);
    
    const result = await db.run(
      `INSERT INTO snapshots_v2 (
        name, soil_drought, transpiration_pull, water_potential, 
        embolism_rate, vessel_count, critical_pressure, vessel_diameter, vessel_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        soilDrought,
        transpirationPull,
        waterPotential,
        embolismRate,
        vessels.length,
        criticalPressure,
        vesselDiameter,
        vesselData
      ]
    );
    
    const stats = calculateVesselStats(vessels);
    
    res.status(201).json({
      id: result.lastID,
      message: 'Snapshot created successfully',
      stats
    });
  } catch (error) {
    console.error('Create snapshot error:', error);
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
}

export async function getSnapshotsV2(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    
    const snapshots = await db.all(`
      SELECT 
        id, name, soil_drought, transpiration_pull, water_potential,
        embolism_rate, vessel_count, created_at, version
      FROM snapshots_v2 
      ORDER BY created_at DESC
      LIMIT 50
    `);
    
    res.json(snapshots);
  } catch (error) {
    console.error('Get snapshots error:', error);
    res.status(500).json({ error: 'Failed to get snapshots' });
  }
}

export async function getSnapshotV2(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    const { id } = req.params;
    
    const snapshot = await db.get('SELECT * FROM snapshots_v2 WHERE id = ?', id);
    
    if (!snapshot) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    
    const vessels = decompressVesselVectors(snapshot.vessel_data);
    const stats = calculateVesselStats(vessels);
    
    res.json({
      id: snapshot.id,
      name: snapshot.name,
      soilDrought: snapshot.soil_drought,
      transpirationPull: snapshot.transpiration_pull,
      waterPotential: snapshot.water_potential,
      embolismRate: snapshot.embolism_rate,
      vesselCount: snapshot.vessel_count,
      criticalPressure: snapshot.critical_pressure,
      vesselDiameter: snapshot.vessel_diameter,
      vessels,
      stats,
      version: snapshot.version,
      createdAt: snapshot.created_at
    });
  } catch (error) {
    console.error('Get snapshot error:', error);
    res.status(500).json({ error: 'Failed to get snapshot' });
  }
}

export async function deleteSnapshotV2(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    const { id } = req.params;
    
    const result = await db.run('DELETE FROM snapshots_v2 WHERE id = ?', id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    
    res.json({ message: 'Snapshot deleted successfully' });
  } catch (error) {
    console.error('Delete snapshot error:', error);
    res.status(500).json({ error: 'Failed to delete snapshot' });
  }
}

export async function getModelParams(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    
    const params = await db.all('SELECT param_key, param_value, description FROM model_params');
    const paramMap: Record<string, { value: number; description: string }> = {};
    
    params.forEach(p => {
      paramMap[p.param_key] = {
        value: p.param_value,
        description: p.description
      };
    });
    
    res.json(paramMap);
  } catch (error) {
    console.error('Get model params error:', error);
    res.status(500).json({ error: 'Failed to get model params' });
  }
}

export async function updateModelParams(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    const updates = req.body;
    
    for (const [key, value] of Object.entries(updates)) {
      await db.run(
        `UPDATE model_params SET param_value = ?, updated_at = CURRENT_TIMESTAMP WHERE param_key = ?`,
        [value, key]
      );
    }
    
    res.json({ message: 'Model params updated successfully' });
  } catch (error) {
    console.error('Update model params error:', error);
    res.status(500).json({ error: 'Failed to update model params' });
  }
}

export async function getSnapshotStats(req: Request, res: Response) {
  try {
    await ensureDbInitialized();
    const db = await getDb();
    
    const stats = await db.get(`
      SELECT 
        COUNT(*) as totalSnapshots,
        AVG(embolism_rate) as avgEmbolismRate,
        AVG(soil_drought) as avgSoilDrought,
        AVG(transpiration_pull) as avgTranspirationPull,
        MIN(created_at) as firstSnapshot,
        MAX(created_at) as lastSnapshot
      FROM snapshots_v2
    `);
    
    const byDrought = await db.all(`
      SELECT 
        CASE 
          WHEN soil_drought < 0.3 THEN 'low'
          WHEN soil_drought < 0.6 THEN 'medium'
          ELSE 'high'
        END as droughtLevel,
        COUNT(*) as count,
        AVG(embolism_rate) as avgEmbolismRate
      FROM snapshots_v2
      GROUP BY droughtLevel
    `);
    
    res.json({
      summary: stats,
      byDroughtLevel: byDrought
    });
  } catch (error) {
    console.error('Get snapshot stats error:', error);
    res.status(500).json({ error: 'Failed to get snapshot stats' });
  }
}
