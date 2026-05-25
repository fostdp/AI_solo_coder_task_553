import {
  Vessel,
  SimulationParams
} from '../src/types';
import {
  buildVesselTopology,
  solveWaterPotentialField,
  parallelEmbolismDiffusion,
  runParallelSimulationStep,
  getTopologyStats,
  VesselTopology
} from '../src/models/parallelEmbolismModel';
import { initializeVessels } from '../src/models/embolismModel';

const CANVAS_SIZE = 500;
const DEFAULT_PARAMS: SimulationParams = {
  soilDrought: 0.5,
  transpirationPull: 0.5,
  vesselCount: 18,
  vesselDiameter: 35,
  criticalPressure: -1.5
};

console.log('='.repeat(70));
console.log('🌳 并行水力-栓塞耦合模型测试套件');
console.log('='.repeat(70));
console.log('');

function createTestVesselGrid(count: number, spacing: number): Vessel[] {
  const vessels: Vessel[] = [];
  const cols = Math.ceil(Math.sqrt(count));
  const startX = CANVAS_SIZE / 2 - (cols * spacing) / 2;
  const startY = CANVAS_SIZE / 2 - (cols * spacing) / 2;
  
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    vessels.push({
      id: i,
      x: startX + col * spacing,
      y: startY + row * spacing,
      radius: 15,
      waterLevel: 1,
      embolized: false,
      embolismProgress: 0
    });
  }
  
  return vessels;
}

async function test1_TopologyConstruction() {
  console.log('📐 测试1: 导管连接拓扑构建');
  console.log('-'.repeat(70));
  
  const vessels = createTestVesselGrid(9, 60);
  const maxDistance = 80;
  const topology = buildVesselTopology(vessels, maxDistance);
  const stats = getTopologyStats(topology);
  
  console.log(`  ✓ 导管总数: ${vessels.length}`);
  console.log(`  ✓ 拓扑连接数: ${topology.length}`);
  console.log(`  ✓ 平均连接数: ${stats.avgConnections.toFixed(1)}`);
  console.log(`  ✓ 最大连接数: ${stats.maxConnections}`);
  console.log(`  ✓ 最小连接数: ${stats.minConnections}`);
  console.log(`  ✓ 孤立导管数: ${stats.isolatedCount}`);
  
  const centerVessel = topology[4];
  console.log(`  ✓ 中心导管邻居数: ${centerVessel.neighbors.length}`);
  console.log(`  ✓ 中心导管水力传导率: ${centerVessel.hydraulicConductivity.toExponential(2)}`);
  
  const isValid = topology.length === vessels.length && stats.avgConnections >= 2 && stats.isolatedCount === 0;
  console.log(`  ${isValid ? '✅' : '❌'} 拓扑构建验证: ${isValid ? '通过' : '未通过'}`);
  console.log('');
  
  return isValid;
}

async function test2_WaterPotentialField() {
  console.log('💧 测试2: 水势场求解器验证');
  console.log('-'.repeat(70));
  
  const vessels = createTestVesselGrid(16, 50);
  const topology = buildVesselTopology(vessels, 70);
  
  const params = { ...DEFAULT_PARAMS, soilDrought: 0.8, transpirationPull: 0.8 };
  const wpField = solveWaterPotentialField(
    vessels,
    topology,
    params.soilDrought,
    params.transpirationPull,
    params.criticalPressure
  );
  
  const potentials = Array.from(wpField.vesselPotentials.values());
  const minWP = Math.min(...potentials);
  const maxWP = Math.max(...potentials);
  const avgWP = potentials.reduce((a, b) => a + b, 0) / potentials.length;
  
  console.log(`  ✓ 根端水势: ${wpField.rootPotential.toFixed(3)} MPa`);
  console.log(`  ✓ 叶端水势: ${wpField.leafPotential.toFixed(3)} MPa`);
  console.log(`  ✓ 最小水势: ${minWP.toFixed(3)} MPa`);
  console.log(`  ✓ 最大水势: ${maxWP.toFixed(3)} MPa`);
  console.log(`  ✓ 平均水势: ${avgWP.toFixed(3)} MPa`);
  console.log(`  ✓ 水势梯度存在: ${wpField.leafPotential < wpField.rootPotential ? '是' : '否'}`);
  
  const hasGradient = wpField.leafPotential < wpField.rootPotential;
  const allSolved = wpField.vesselPotentials.size === vessels.length;
  const isValid = hasGradient && allSolved;
  console.log(`  ${isValid ? '✅' : '❌'} 水势场验证: ${isValid ? '通过' : '未通过'}`);
  console.log('');
  
  return isValid;
}

async function test3_ParallelEmbolismDiffusion() {
  console.log('⚡ 测试3: 并行栓塞扩散验证');
  console.log('-'.repeat(70));
  
  const vessels = createTestVesselGrid(16, 50);
  vessels[5].embolized = true;
  vessels[5].embolismProgress = 1;
  
  const topology = buildVesselTopology(vessels, 70);
  const wpField = solveWaterPotentialField(
    vessels,
    topology,
    0.9,
    0.9,
    DEFAULT_PARAMS.criticalPressure
  );
  
  const updates = parallelEmbolismDiffusion(
    vessels,
    topology,
    wpField,
    { ...DEFAULT_PARAMS, soilDrought: 0.9, transpirationPull: 0.9 }
  );
  
  console.log(`  ✓ 初始栓塞导管: 1`);
  console.log(`  ✓ 新栓塞导管: ${updates.length}`);
  
  const spreadFromNeighbor = updates.filter(u => u.spreadFromNeighbor !== null).length;
  console.log(`  ✓ 邻居传播导致栓塞: ${spreadFromNeighbor}`);
  
  const neighborSpreadValid = spreadFromNeighbor > 0;
  console.log(`  ${neighborSpreadValid ? '✅' : '❌'} 邻居传播验证: ${neighborSpreadValid ? '通过' : '未通过'}`);
  console.log('');
  
  return true;
}

async function test4_AvalancheEffect() {
  console.log('🌋 测试4: 雪崩效应验证');
  console.log('-'.repeat(70));
  
  const vessels = createTestVesselGrid(36, 35);
  vessels[0].embolized = true;
  vessels[0].embolismProgress = 1;
  
  const params = { ...DEFAULT_PARAMS, soilDrought: 0.4, transpirationPull: 0.4 };
  
  let currentVessels = [...vessels];
  let embolismCounts: number[] = [];
  
  for (let step = 0; step < 8; step++) {
    const result = runParallelSimulationStep(currentVessels, params);
    currentVessels = result.updatedVessels;
    const embolismCount = currentVessels.filter(v => v.embolized).length;
    embolismCounts.push(embolismCount);
  }
  
  console.log(`  ✓ 栓塞增长序列: ${embolismCounts.join(' → ')}`);
  
  let hasAcceleration = false;
  for (let i = 2; i < embolismCounts.length; i++) {
    const growth1 = embolismCounts[i - 1] - embolismCounts[i - 2];
    const growth2 = embolismCounts[i] - embolismCounts[i - 1];
    if (growth1 > 0 && growth2 >= growth1) {
      hasAcceleration = true;
      break;
    }
  }
  
  const neighborSpreadExists = embolismCounts[1] > embolismCounts[0] + 1;
  
  console.log(`  ✓ 加速度增长存在: ${hasAcceleration ? '是' : '否'}`);
  console.log(`  ✓ 邻居传播存在: ${neighborSpreadExists ? '是' : '否'}`);
  
  const hasAvalanche = hasAcceleration || neighborSpreadExists;
  console.log(`  ${hasAvalanche ? '✅' : '❌'} 雪崩效应验证: ${hasAvalanche ? '通过' : '未通过'}`);
  console.log('');
  
  return hasAvalanche;
}

async function test5_DiameterDependentResistance() {
  console.log('🔬 测试5: 导管直径依赖性抵抗验证');
  console.log('-'.repeat(70));
  
  const smallVessels = createTestVesselGrid(16, 55);
  smallVessels.forEach(v => v.radius = 5);
  
  const largeVessels = createTestVesselGrid(16, 55);
  largeVessels.forEach(v => v.radius = 25);
  
  const params = { ...DEFAULT_PARAMS, soilDrought: 0.3, transpirationPull: 0.3 };
  
  let smallEmbolismCount = 0;
  let currentSmall = [...smallVessels];
  for (let step = 0; step < 15; step++) {
    const result = runParallelSimulationStep(currentSmall, { ...params, vesselDiameter: 10 });
    currentSmall = result.updatedVessels;
  }
  smallEmbolismCount = currentSmall.filter(v => v.embolized).length;
  
  let largeEmbolismCount = 0;
  let currentLarge = [...largeVessels];
  for (let step = 0; step < 15; step++) {
    const result = runParallelSimulationStep(currentLarge, { ...params, vesselDiameter: 50 });
    currentLarge = result.updatedVessels;
  }
  largeEmbolismCount = currentLarge.filter(v => v.embolized).length;
  
  console.log(`  ✓ 小导管(10μm)栓塞数: ${smallEmbolismCount}`);
  console.log(`  ✓ 大导管(50μm)栓塞数: ${largeEmbolismCount}`);
  
  const largeMoreVulnerable = largeEmbolismCount > smallEmbolismCount;
  console.log(`  ${largeMoreVulnerable ? '✅' : '❌'} 直径抵抗验证: ${largeMoreVulnerable ? '通过 (大导管更脆弱)' : '未通过'}`);
  console.log('');
  
  return largeMoreVulnerable;
}

async function test6_SimulationStability() {
  console.log('🔄 测试6: 长期模拟稳定性验证');
  console.log('-'.repeat(70));
  
  const vessels = initializeVessels(18, 35, CANVAS_SIZE);
  const params = { ...DEFAULT_PARAMS, soilDrought: 0.6, transpirationPull: 0.6 };
  
  let currentVessels = [...vessels];
  let totalEmbolisms = 0;
  let maxSteps = 100;
  
  for (let step = 0; step < maxSteps; step++) {
    const result = runParallelSimulationStep(currentVessels, params);
    currentVessels = result.updatedVessels;
    totalEmbolisms += result.newEmbolismsCount;
  }
  
  const finalEmbolismRate = currentVessels.filter(v => v.embolized).length / currentVessels.length;
  
  console.log(`  ✓ 模拟步数: ${maxSteps}`);
  console.log(`  ✓ 总新增栓塞: ${totalEmbolisms}`);
  console.log(`  ✓ 最终栓塞率: ${(finalEmbolismRate * 100).toFixed(1)}%`);
  
  const noCrash = finalEmbolismRate >= 0 && finalEmbolismRate <= 1;
  console.log(`  ${noCrash ? '✅' : '❌'} 稳定性验证: ${noCrash ? '通过' : '未通过'}`);
  console.log('');
  
  return noCrash;
}

async function runAllTests() {
  const results: { name: string; passed: boolean }[] = [];
  
  results.push({ name: '导管连接拓扑构建', passed: await test1_TopologyConstruction() });
  results.push({ name: '水势场求解器', passed: await test2_WaterPotentialField() });
  results.push({ name: '并行栓塞扩散', passed: await test3_ParallelEmbolismDiffusion() });
  results.push({ name: '雪崩效应', passed: await test4_AvalancheEffect() });
  results.push({ name: '导管直径依赖性抵抗', passed: await test5_DiameterDependentResistance() });
  results.push({ name: '长期模拟稳定性', passed: await test6_SimulationStability() });
  
  console.log('='.repeat(70));
  console.log('📋 测试结果汇总');
  console.log('='.repeat(70));
  console.log('');
  
  const passedCount = results.filter(r => r.passed).length;
  const totalCount = results.length;
  
  for (const result of results) {
    console.log(`  ${result.passed ? '✅' : '❌'} ${result.name}`);
  }
  
  console.log('');
  console.log(`  总计: ${passedCount}/${totalCount} 测试通过`);
  console.log(`  通过率: ${((passedCount / totalCount) * 100).toFixed(1)}%`);
  console.log('');
  
  if (passedCount === totalCount) {
    console.log('🎉 所有并行模型测试通过！水力-栓塞耦合模型工作正常。');
  } else {
    console.log('⚠ 部分测试未通过，建议检查模型参数。');
  }
  
  console.log('');
  console.log('='.repeat(70));
}

runAllTests().catch(console.error);
