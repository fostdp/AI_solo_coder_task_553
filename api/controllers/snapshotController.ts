import { Request, Response } from 'express';
import getDb from '../db/index.js';

export async function getSnapshots(req: Request, res: Response) {
  try {
    const db = await getDb();
    const snapshots = await db.all('SELECT * FROM snapshots ORDER BY created_at DESC');
    
    const formattedSnapshots = snapshots.map((s: any) => {
      try {
        const parsedData = JSON.parse(s.vessel_states);
        return {
          ...s,
          vessel_states: parsedData.vesselStates || parsedData,
          canvas_size: parsedData.canvasSize || 500
        };
      } catch {
        return s;
      }
    });
    
    res.json(formattedSnapshots);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get snapshots' });
  }
}

export async function getSnapshot(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const db = await getDb();
    const snapshot: any = await db.get('SELECT * FROM snapshots WHERE id = ?', id);
    
    if (!snapshot) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    
    try {
      const parsedData = JSON.parse(snapshot.vessel_states);
      snapshot.vessel_states = parsedData.vesselStates || parsedData;
      snapshot.canvas_size = parsedData.canvasSize || 500;
    } catch {}
    
    res.json(snapshot);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get snapshot' });
  }
}

export async function createSnapshot(req: Request, res: Response) {
  try {
    const { name, soilDrought, transpirationPull, waterPotential, embolismRate, vesselStates, canvasSize } = req.body;
    
    if (!name || soilDrought === undefined || transpirationPull === undefined || 
        waterPotential === undefined || embolismRate === undefined || !vesselStates) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const vesselStatesWithPrecision = vesselStates.map((v: any) => ({
      ...v,
      x: Number(v.x.toFixed(6)),
      y: Number(v.y.toFixed(6)),
      radius: Number(v.radius.toFixed(6)),
      waterLevel: Number(v.waterLevel.toFixed(6)),
      embolismProgress: Number(v.embolismProgress.toFixed(6))
    }));
    
    const snapshotData = {
      vesselStates: vesselStatesWithPrecision,
      canvasSize: canvasSize || 500,
      timestamp: Date.now()
    };
    
    const db = await getDb();
    const result = await db.run(
      `INSERT INTO snapshots (name, soil_drought, transpiration_pull, water_potential, embolism_rate, vessel_states)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, soilDrought, transpirationPull, waterPotential, embolismRate, JSON.stringify(snapshotData)]
    );
    
    res.status(201).json({ id: result.lastID, message: 'Snapshot created successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
}

export async function deleteSnapshot(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const db = await getDb();
    const result = await db.run('DELETE FROM snapshots WHERE id = ?', id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    
    res.json({ message: 'Snapshot deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete snapshot' });
  }
}

export async function getParams(req: Request, res: Response) {
  try {
    const db = await getDb();
    const params = await db.get('SELECT * FROM params WHERE id = 1');
    res.json(params);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get params' });
  }
}

export async function updateParams(req: Request, res: Response) {
  try {
    const { defaultSoilDrought, defaultTranspirationPull, vesselCount, vesselDiameter, criticalPressure } = req.body;
    const db = await getDb();
    
    await db.run(
      `UPDATE params SET 
        default_soil_drought = COALESCE(?, default_soil_drought),
        default_transpiration_pull = COALESCE(?, default_transpiration_pull),
        vessel_count = COALESCE(?, vessel_count),
        vessel_diameter = COALESCE(?, vessel_diameter),
        critical_pressure = COALESCE(?, critical_pressure),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = 1`,
      [defaultSoilDrought, defaultTranspirationPull, vesselCount, vesselDiameter, criticalPressure]
    );
    
    res.json({ message: 'Params updated successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update params' });
  }
}
