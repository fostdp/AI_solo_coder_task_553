import { Vessel, SimulationParams } from '../types';

export interface VesselTopology {
  vesselId: number;
  neighbors: number[];
  hydraulicConductivity: number;
}

export interface WaterPotentialField {
  vesselPotentials: Map<number, number>;
  rootPotential: number;
  leafPotential: number;
  timestamp: number;
}

export interface EmbolismUpdate {
  vesselId: number;
  previousState: boolean;
  newState: boolean;
  embolismProgress: number;
  spreadFromNeighbor: number | null;
}

export interface ParallelSimulationResult {
  updatedVessels: Vessel[];
  waterPotentialField: WaterPotentialField;
  embolismUpdates: EmbolismUpdate[];
  newEmbolismsCount: number;
}

export interface AdaptiveThresholdConfig {
  baseCriticalPressure: number;
  diameterSensitivity: number;
  probabilityExponent: number;
  minCriticalPressure: number;
  maxCriticalPressure: number;
  referenceDiameter: number;
}

export const DEFAULT_THRESHOLD_CONFIG: AdaptiveThresholdConfig = {
  baseCriticalPressure: -1.5,
  diameterSensitivity: 3.0,
  probabilityExponent: 3.5,
  minCriticalPressure: -3.0,
  maxCriticalPressure: -0.5,
  referenceDiameter: 35
};

export function calculateAdaptiveCriticalPressure(
  vesselDiameter: number,
  config: Partial<AdaptiveThresholdConfig> = {}
): number {
  const fullConfig = { ...DEFAULT_THRESHOLD_CONFIG, ...config };
  const { baseCriticalPressure, diameterSensitivity, minCriticalPressure, maxCriticalPressure, referenceDiameter } = fullConfig;
  
  const diameterRatio = vesselDiameter / referenceDiameter;
  const pressureOffset = (diameterRatio - 1) * diameterSensitivity * 0.3;
  const criticalPressure = baseCriticalPressure + pressureOffset;
  
  return Math.max(minCriticalPressure, Math.min(maxCriticalPressure, criticalPressure));
}

export function getDiameterThresholdLevel(vesselDiameter: number): string {
  if (vesselDiameter < 20) return 'very_small';
  if (vesselDiameter < 35) return 'small';
  if (vesselDiameter < 50) return 'medium';
  if (vesselDiameter < 70) return 'large';
  return 'very_large';
}

export function getThresholdDescription(level: string): { label: string; risk: string; color: string } {
  const descriptions: Record<string, { label: string; risk: string; color: string }> = {
    very_small: { label: '极细导管', risk: '极低栓塞风险', color: '#22c55e' },
    small: { label: '细导管', risk: '低栓塞风险', color: '#84cc16' },
    medium: { label: '中导管', risk: '中等栓塞风险', color: '#eab308' },
    large: { label: '粗导管', risk: '高栓塞风险', color: '#f97316' },
    very_large: { label: '极粗导管', risk: '极高栓塞风险', color: '#ef4444' }
  };
  return descriptions[level] || descriptions.medium;
}

export function buildVesselTopology(vessels: Vessel[], maxConnectionDistance: number): VesselTopology[] {
  const topology: VesselTopology[] = [];
  
  for (let i = 0; i < vessels.length; i++) {
    const vessel = vessels[i];
    const neighbors: number[] = [];
    
    for (let j = 0; j < vessels.length; j++) {
      if (i === j) continue;
      
      const other = vessels[j];
      const dx = vessel.x - other.x;
      const dy = vessel.y - other.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance < maxConnectionDistance) {
        neighbors.push(j);
      }
    }
    
    const meanRadius = (vessel.radius + (vessels[neighbors[0]]?.radius || vessel.radius)) / 2;
    const hydraulicConductivity = Math.PI * Math.pow(meanRadius, 4) / (8 * 0.001);
    
    topology.push({
      vesselId: i,
      neighbors,
      hydraulicConductivity
    });
  }
  
  return topology;
}

export function solveWaterPotentialField(
  vessels: Vessel[],
  topology: VesselTopology[],
  soilDrought: number,
  transpirationPull: number,
  criticalPressure: number
): WaterPotentialField {
  const vesselPotentials = new Map<number, number>();
  const basePotential = -(soilDrought * 2 + transpirationPull * 1.5);
  
  const sortedByY = [...vessels].map((v, i) => ({ index: i, y: v.y })).sort((a, b) => b.y - a.y);
  
  const rootCount = Math.ceil(vessels.length * 0.2);
  const leafCount = Math.ceil(vessels.length * 0.2);
  
  for (let i = 0; i < rootCount; i++) {
    vesselPotentials.set(sortedByY[sortedByY.length - 1 - i].index, basePotential * 0.5);
  }
  
  for (let i = 0; i < leafCount; i++) {
    vesselPotentials.set(sortedByY[i].index, basePotential * 1.5);
  }
  
  for (let iteration = 0; iteration < 50; iteration++) {
    const newPotentials = new Map(vesselPotentials);
    
    for (let i = 0; i < vessels.length; i++) {
      if (newPotentials.has(i)) continue;
      
      const topo = topology[i];
      const neighborPotentials = topo.neighbors
        .filter(n => vesselPotentials.has(n))
        .map(n => vesselPotentials.get(n)!);
      
      if (neighborPotentials.length > 0) {
        const avgPotential = neighborPotentials.reduce((a, b) => a + b, 0) / neighborPotentials.length;
        const noise = (Math.random() - 0.5) * 0.1;
        newPotentials.set(i, avgPotential + noise);
      }
    }
    
    for (const [id, pot] of newPotentials) {
      vesselPotentials.set(id, pot);
    }
  }
  
  for (let i = 0; i < vessels.length; i++) {
    if (!vesselPotentials.has(i)) {
      vesselPotentials.set(i, basePotential);
    }
  }
  
  return {
    vesselPotentials,
    rootPotential: basePotential * 0.5,
    leafPotential: basePotential * 1.5,
    timestamp: Date.now()
  };
}

export function parallelEmbolismDiffusion(
  vessels: Vessel[],
  topology: VesselTopology[],
  waterPotentialField: WaterPotentialField,
  params: SimulationParams
): EmbolismUpdate[] {
  const updates: EmbolismUpdate[] = [];
  const embolismProbabilities = new Map<number, number>();
  const thresholdConfig = {
    baseCriticalPressure: params.criticalPressure,
    diameterSensitivity: 3.5,
    probabilityExponent: 4.0,
    minCriticalPressure: -3.0,
    maxCriticalPressure: -0.5,
    referenceDiameter: params.vesselDiameter
  };
  
  for (let i = 0; i < vessels.length; i++) {
    const vessel = vessels[i];
    const waterPotential = waterPotentialField.vesselPotentials.get(i) || waterPotentialField.leafPotential;
    const vesselDiameter = vessel.radius * 2;
    const adaptiveCriticalPressure = calculateAdaptiveCriticalPressure(vesselDiameter, thresholdConfig);
    const pressureDeficit = waterPotential - adaptiveCriticalPressure;
    const safeThreshold = adaptiveCriticalPressure * 0.85;
    
    if (waterPotential > safeThreshold || vessel.embolized) {
      embolismProbabilities.set(i, 0);
      continue;
    }
    
    const diameterRatio = vesselDiameter / thresholdConfig.referenceDiameter;
    const diameterFactor = Math.pow(diameterRatio, thresholdConfig.diameterSensitivity);
    const baseProbability = Math.exp(-pressureDeficit * thresholdConfig.probabilityExponent - 0.5) * 0.4;
    embolismProbabilities.set(i, Math.min(0.98, baseProbability * diameterFactor));
  }
  
  const embolismRate = vessels.filter(v => v.embolized).length / vessels.length;
  const avalancheMultiplier = 1 + Math.pow(embolismRate * 5, 1.5);
  
  for (let i = 0; i < vessels.length; i++) {
    const vessel = vessels[i];
    if (vessel.embolized) continue;
    
    const topo = topology[i];
    const embolizedNeighbors = topo.neighbors.filter(n => vessels[n].embolized);
    const neighborInfluence = embolizedNeighbors.length * 0.1 * avalancheMultiplier;
    
    const baseProb = embolismProbabilities.get(i) || 0;
    const totalProbability = Math.min(0.95, (baseProb + neighborInfluence) * avalancheMultiplier);
    
    if (Math.random() < totalProbability) {
      updates.push({
        vesselId: i,
        previousState: false,
        newState: true,
        embolismProgress: 0.01,
        spreadFromNeighbor: embolizedNeighbors.length > 0 ? embolizedNeighbors[0] : null
      });
    }
  }
  
  return updates;
}

export function parallelAdvanceEmbolismProgress(
  vessels: Vessel[],
  embolismUpdates: EmbolismUpdate[]
): Vessel[] {
  return vessels.map((vessel, index) => {
    const update = embolismUpdates.find(u => u.vesselId === index);
    
    if (update) {
      return {
        ...vessel,
        embolized: update.newState,
        embolismProgress: update.embolismProgress,
        waterLevel: Math.max(0, 1 - update.embolismProgress)
      };
    }
    
    if (vessel.embolized && vessel.embolismProgress < 1) {
      const newProgress = Math.min(1, vessel.embolismProgress + 0.015);
      return {
        ...vessel,
        embolismProgress: newProgress,
        waterLevel: Math.max(0, 1 - newProgress)
      };
    }
    
    return vessel;
  });
}

export function runParallelSimulationStep(
  vessels: Vessel[],
  params: SimulationParams
): ParallelSimulationResult {
  const maxConnectionDistance = params.vesselDiameter * 2.5;
  const topology = buildVesselTopology(vessels, maxConnectionDistance);
  
  const waterPotentialField = solveWaterPotentialField(
    vessels,
    topology,
    params.soilDrought,
    params.transpirationPull,
    params.criticalPressure
  );
  
  const embolismUpdates = parallelEmbolismDiffusion(
    vessels,
    topology,
    waterPotentialField,
    params
  );
  
  const updatedVessels = parallelAdvanceEmbolismProgress(vessels, embolismUpdates);
  
  return {
    updatedVessels,
    waterPotentialField,
    embolismUpdates,
    newEmbolismsCount: embolismUpdates.filter(u => u.newState && !u.previousState).length
  };
}

export function parallelResetVessels(vessels: Vessel[]): Vessel[] {
  return vessels.map(v => ({
    ...v,
    waterLevel: 1,
    embolized: false,
    embolismProgress: 0
  }));
}

export function getTopologyStats(topology: VesselTopology[]): {
  avgConnections: number;
  maxConnections: number;
  minConnections: number;
  isolatedCount: number;
} {
  const connections = topology.map(t => t.neighbors.length);
  return {
    avgConnections: connections.reduce((a, b) => a + b, 0) / connections.length,
    maxConnections: Math.max(...connections),
    minConnections: Math.min(...connections),
    isolatedCount: connections.filter(c => c === 0).length
  };
}
