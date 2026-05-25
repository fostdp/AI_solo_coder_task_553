import { Vessel, SimulationParams } from '../types';

export function calculateWaterPotential(soilDrought: number, transpirationPull: number): number {
  return -(soilDrought * 2 + transpirationPull * 1.5);
}

export function calculateEmbolismProbability(
  waterPotential: number,
  criticalPressure: number,
  vesselDiameter: number = 35
): number {
  const pressureExcess = criticalPressure - waterPotential;
  const safeThreshold = criticalPressure * 0.8;
  if (waterPotential > safeThreshold) return 0;
  
  const diameterFactor = Math.pow(vesselDiameter / 35, 1.8);
  const baseProbability = Math.exp(pressureExcess * 4.5 - 1.5) * 0.3;
  
  return Math.min(0.95, baseProbability * diameterFactor);
}

export function calculateEmbolismRate(vessels: Vessel[]): number {
  if (vessels.length === 0) return 0;
  const embolizedCount = vessels.filter(v => v.embolized).length;
  return embolizedCount / vessels.length;
}

export function initializeVessels(count: number, diameter: number, canvasSize: number): Vessel[] {
  const vessels: Vessel[] = [];
  const centerX = canvasSize / 2;
  const centerY = canvasSize / 2;
  const maxRadius = canvasSize * 0.4;
  
  const rings = Math.ceil(Math.sqrt(count));
  let vesselIndex = 0;
  
  for (let ring = 1; ring <= rings && vesselIndex < count; ring++) {
    const vesselsInRing = Math.min(ring * 6, count - vesselIndex);
    const ringRadius = (maxRadius / rings) * ring;
    
    for (let i = 0; i < vesselsInRing; i++) {
      const angle = (2 * Math.PI * i) / vesselsInRing;
      vessels.push({
        id: vesselIndex,
        x: centerX + ringRadius * Math.cos(angle),
        y: centerY + ringRadius * Math.sin(angle),
        radius: diameter / 2,
        waterLevel: 1,
        embolized: false,
        embolismProgress: 0
      });
      vesselIndex++;
    }
  }
  
  return vessels;
}

export function simulateEmbolismSpread(
  vessels: Vessel[],
  baseWaterPotential: number,
  params: SimulationParams
): Vessel[] {
  const embolismRate = calculateEmbolismRate(vessels);
  const avalancheMultiplier = 1 + Math.pow(embolismRate * 3, 2);
  
  return vessels.map(vessel => {
    const newVessel = { ...vessel };
    
    if (!newVessel.embolized) {
      const vesselDiameter = vessel.radius * 2;
      const vesselSpecificProb = calculateEmbolismProbability(
        baseWaterPotential,
        params.criticalPressure,
        vesselDiameter
      );
      
      const neighbors = getNeighborVessels(newVessel, vessels, params.vesselDiameter * 2.5);
      const embolizedNeighbors = neighbors.filter(n => n.embolized).length;
      const neighborInfluence = embolizedNeighbors * 0.08 * avalancheMultiplier;
      
      const totalProbability = Math.min(0.9, (vesselSpecificProb + neighborInfluence) * avalancheMultiplier);
      
      if (Math.random() < totalProbability) {
        newVessel.embolized = true;
        newVessel.embolismProgress = 0;
      }
    }
    
    if (newVessel.embolized && newVessel.embolismProgress < 1) {
      const progressSpeed = 0.015 * (1 + embolismRate * 2);
      newVessel.embolismProgress = Math.min(1, newVessel.embolismProgress + progressSpeed);
      newVessel.waterLevel = Math.max(0, 1 - newVessel.embolismProgress);
    }
    
    return newVessel;
  });
}

function getNeighborVessels(vessel: Vessel, allVessels: Vessel[], maxDistance: number): Vessel[] {
  return allVessels.filter(v => {
    if (v.id === vessel.id) return false;
    const dx = v.x - vessel.x;
    const dy = v.y - vessel.y;
    return Math.sqrt(dx * dx + dy * dy) < maxDistance;
  });
}

export function resetVessels(vessels: Vessel[]): Vessel[] {
  return vessels.map(v => ({
    ...v,
    waterLevel: 1,
    embolized: false,
    embolismProgress: 0
  }));
}
