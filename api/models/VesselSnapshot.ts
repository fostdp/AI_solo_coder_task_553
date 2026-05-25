export interface VesselVector {
  id: number;
  x: number;
  y: number;
  radius: number;
  embolized: boolean;
  embolismProgress: number;
  waterLevel: number;
}

export interface SnapshotMetadata {
  name: string;
  soilDrought: number;
  transpirationPull: number;
  waterPotential: number;
  embolismRate: number;
  vesselCount: number;
  simulationParams: {
    criticalPressure: number;
    vesselDiameter: number;
  };
  createdAt: string;
}

export interface VesselSnapshot {
  id?: number;
  metadata: SnapshotMetadata;
  vessels: VesselVector[];
  version: string;
}

export function compressVesselVectors(vessels: VesselVector[]): string {
  const data = vessels.map(v => ({
    i: v.id,
    x: Math.round(v.x * 100) / 100,
    y: Math.round(v.y * 100) / 100,
    r: Math.round(v.radius * 100) / 100,
    e: v.embolized ? 1 : 0,
    p: Math.round(v.embolismProgress * 1000) / 1000,
    w: Math.round(v.waterLevel * 1000) / 1000
  }));
  return JSON.stringify(data);
}

export function decompressVesselVectors(compressed: string): VesselVector[] {
  const data = JSON.parse(compressed);
  return data.map((v: any) => ({
    id: v.i,
    x: v.x,
    y: v.y,
    radius: v.r,
    embolized: v.e === 1,
    embolismProgress: v.p,
    waterLevel: v.w
  }));
}

export function calculateVesselStats(vessels: VesselVector[]): {
  avgRadius: number;
  minRadius: number;
  maxRadius: number;
  embolizedCount: number;
  avgEmbolismProgress: number;
  diameterDistribution: Record<string, number>;
} {
  const radii = vessels.map(v => v.radius);
  const embolized = vessels.filter(v => v.embolized);
  
  const distribution: Record<string, number> = {};
  vessels.forEach(v => {
    const diameter = Math.round(v.radius * 2);
    const key = `${Math.floor(diameter / 10) * 10}-${Math.floor(diameter / 10) * 10 + 10}`;
    distribution[key] = (distribution[key] || 0) + 1;
  });
  
  return {
    avgRadius: radii.reduce((a, b) => a + b, 0) / radii.length,
    minRadius: Math.min(...radii),
    maxRadius: Math.max(...radii),
    embolizedCount: embolized.length,
    avgEmbolismProgress: embolized.length > 0 
      ? embolized.reduce((a, b) => a + b.embolismProgress, 0) / embolized.length 
      : 0,
    diameterDistribution: distribution
  };
}
