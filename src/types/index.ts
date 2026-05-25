export interface Vessel {
  id: number;
  x: number;
  y: number;
  radius: number;
  waterLevel: number;
  embolized: boolean;
  embolismProgress: number;
}

export interface SimulationParams {
  soilDrought: number;
  transpirationPull: number;
  vesselCount: number;
  vesselDiameter: number;
  criticalPressure: number;
}

export interface SimulationState {
  vessels: Vessel[];
  waterPotential: number;
  embolismProbability: number;
  embolismRate: number;
  isRunning: boolean;
}

export interface Snapshot {
  id?: number;
  name: string;
  soilDrought: number;
  transpirationPull: number;
  waterPotential: number;
  embolismRate: number;
  vesselStates: Vessel[];
  createdAt?: string;
}

export interface SimulationParamsFromDb {
  id: number;
  default_soil_drought: number;
  default_transpiration_pull: number;
  vessel_count: number;
  vessel_diameter: number;
  critical_pressure: number;
}

export interface SnapshotFromDb {
  id: number;
  name: string;
  soil_drought: number;
  transpiration_pull: number;
  water_potential: number;
  embolism_rate: number;
  vessel_states: string;
  created_at: string;
}
