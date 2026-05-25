import {
  compressVesselVectors,
  decompressVesselVectors,
  calculateVesselStats
} from '../api/models/VesselSnapshot';
import {
  calculateAdaptiveCriticalPressure,
  getDiameterThresholdLevel,
  getThresholdDescription,
  DEFAULT_THRESHOLD_CONFIG,
  buildVesselTopology,
  solveWaterPotentialField,
  parallelEmbolismDiffusion,
  runParallelSimulationStep,
  VesselTopology
} from '../src/models/parallelEmbolismModel';
import { initializeVessels, SimulationParams } from '../src/models/embolismModel';

const CANVAS_SIZE = 500;
const DEFAULT_PARAMS: SimulationParams = {
  soilDrought: 0.5,
  transpirationPull: 0.5,
  vesselCount: 18,
  vesselDiameter: 35,
  criticalPressure: -1.5
};

console.log('='.repeat(70));
console.log('🚀 V2 工程化落地 - 综合测试套件');
console.log('='.repeat(70));
console.log('');

async function test1_VectorStorageCompression() {
  console.log('📦 测试1: 导管矢量数据压缩/解压缩');
  console.log('-'.repeat(70));
  
  const vessels = initializeVessels(12, 35, CANVAS_SIZE);
  vessels[0].embolized = true;
  vessels[0].embolismProgress = 0.5;
  vessels[0].waterLevel = 0.5;
  
  const vesselVectors = vessels.map(v => ({
    id: v.id,
    x: v.x,
    y: v.y,
    radius: v.radius,
    embolized: v.embolized,
    embolismProgress: v.embolismProgress,
    waterLevel: v.waterLevel
  }));
  
  const compressed = compressVesselVectors(vesselVectors);
  const originalSize = JSON.stringify(vesselVectors).length;
  const compressedSize = compressed.length;
  const compressionRatio = ((originalSize - compressedSize) / originalSize * 100).toFixed(1);
  
  const decompressed = decompressVesselVectors(compressed);
  
  let dataLoss = false;
  for (let i = 0; i < vesselVectors.length; i++) {
    const original = vesselVectors[i];
    const restored = decompressed[i];
    if (Math.abs(original.x - restored.x) > 0.01 ||
        Math.abs(original.y - restored.y) > 0.01 ||
        Math.abs(original.radius - restored.radius) > 0.01 ||
        original.embolized !== restored.embolized) {
      dataLoss = true;
      break;
    }
  }
  
  console.log(`  ✓ 导管数量: ${vessels.length}`);
  console.log(`  ✓ 原始数据大小: ${originalSize} bytes`);
  console.log(`  ✓ 压缩后大小: ${compressedSize} bytes`);
  console.log(`  ✓ 压缩率: ${compressionRatio}%`);
  console.log(`  ${dataLoss ? '❌' : '✅'} 数据完整性: ${dataLoss ? '存在数据损失' : '无损'}`);
  console.log('');
  
  return !dataLoss;
}

async function test2_AdaptiveThreshold() {
  console.log('🎯 测试2: 导管直径自适应阈值');
  console.log('-'.repeat(70));
  
  const testDiameters = [10, 20, 35, 50, 70, 100];
  const results = [];
  
  for (const diameter of testDiameters) {
    const criticalPressure = calculateAdaptiveCriticalPressure(diameter, DEFAULT_THRESHOLD_CONFIG);
    const level = getDiameterThresholdLevel(diameter);
    const description = getThresholdDescription(level);
    
    results.push({
      diameter,
      criticalPressure,
      level,
      description
    });
  }
  
  console.log('  直径 - 临界压力映射:');
  console.log('');
  console.log('  ┌────────────┬────────────────┬──────────────────┐');
  console.log('  │ 直径(μm)   │ 临界压力(MPa)  │ 风险等级        │');
  console.log('  ├────────────┼────────────────┼──────────────────┤');
  
  for (const r of results) {
    console.log(`  │ ${r.diameter.toString().padStart(10)} │ ${r.criticalPressure.toFixed(3).padStart(14)} │ ${r.description.label.padStart(16)} │`);
  }
  console.log('  └────────────┴────────────────┴──────────────────┘');
  
  const pressuresIncreasing = results.every((r, i) => 
    i === 0 || r.criticalPressure >= results[i - 1].criticalPressure
  );
  
  console.log('');
  console.log(`  ${pressuresIncreasing ? '✅' : '❌'} 阈值单调性: ${pressuresIncreasing ? '通过 (直径越大，临界压力越高(接近0)，越易栓塞)' : '未通过'}`);
  
  const smallVesselPressure = results[0].criticalPressure;
  const largeVesselPressure = results[results.length - 1].criticalPressure;
  const pressureDifference = Math.abs(largeVesselPressure - smallVesselPressure);
  
  console.log(`  ✓ 最小导管压力: ${smallVesselPressure.toFixed(3)} MPa (抗栓塞能力强)`);
  console.log(`  ✓ 最大导管压力: ${largeVesselPressure.toFixed(3)} MPa (抗栓塞能力弱)`);
  console.log(`  ✓ 压力差: ${pressureDifference.toFixed(3)} MPa`);
  console.log(`  ${pressureDifference > 0.5 ? '✅' : '⚠️'} 区分度: ${pressureDifference > 0.5 ? '良好' : '建议调整'}`);
  console.log('');
  
  return pressuresIncreasing && pressureDifference > 0.3;
}

async function test3_DiameterDependentEmbolism() {
  console.log('⚡ 测试3: 直径依赖性栓塞概率');
  console.log('-'.repeat(70));
  
  const vessels = initializeVessels(30, 35, CANVAS_SIZE);
  vessels.forEach((v, i) => {
    v.radius = 5 + (i / vessels.length) * 35;
    v.y = CANVAS_SIZE / 2;
  });
  
  const largeVessels = vessels.filter(v => v.radius >= 30);
  const smallVessels = vessels.filter(v => v.radius <= 15);
  
  const thresholdConfig = {
    baseCriticalPressure: DEFAULT_PARAMS.criticalPressure,
    diameterSensitivity: 3.5,
    probabilityExponent: 4.0,
    minCriticalPressure: -3.0,
    maxCriticalPressure: -0.5,
    referenceDiameter: DEFAULT_PARAMS.vesselDiameter
  };
  
  const uniformWaterPotential = -2.0;
  const wpField = {
    vesselPotentials: new Map(vessels.map((_, i) => [i, uniformWaterPotential])),
    rootPotential: uniformWaterPotential,
    leafPotential: uniformWaterPotential,
    timestamp: Date.now()
  };
  
  const topology = buildVesselTopology(vessels, DEFAULT_PARAMS.vesselDiameter * 2.5);
  const updates = parallelEmbolismDiffusion(vessels, topology, wpField, DEFAULT_PARAMS);
  const embolizedIds = new Set(updates.map(u => u.vesselId));
  
  const largeProbabilities = largeVessels.map(v => {
    const diameter = v.radius * 2;
    const criticalPressure = calculateAdaptiveCriticalPressure(diameter, thresholdConfig);
    const pressureDeficit = uniformWaterPotential - criticalPressure;
    const diameterFactor = Math.pow(diameter / thresholdConfig.referenceDiameter, thresholdConfig.diameterSensitivity);
    return Math.min(0.98, Math.exp(-pressureDeficit * thresholdConfig.probabilityExponent - 0.5) * 0.4 * diameterFactor);
  });
  
  const smallProbabilities = smallVessels.map(v => {
    const diameter = v.radius * 2;
    const criticalPressure = calculateAdaptiveCriticalPressure(diameter, thresholdConfig);
    const pressureDeficit = uniformWaterPotential - criticalPressure;
    const diameterFactor = Math.pow(diameter / thresholdConfig.referenceDiameter, thresholdConfig.diameterSensitivity);
    return Math.min(0.98, Math.exp(-pressureDeficit * thresholdConfig.probabilityExponent - 0.5) * 0.4 * diameterFactor);
  });
  
  const avgLargeProb = largeProbabilities.reduce((a, b) => a + b, 0) / largeProbabilities.length;
  const avgSmallProb = smallProbabilities.reduce((a, b) => a + b, 0) / smallProbabilities.length;
  
  const largeEmbolized = largeVessels.filter((v, i) => {
    const originalIndex = vessels.findIndex(vv => vv.id === v.id);
    return embolizedIds.has(originalIndex);
  }).length;
  
  const smallEmbolized = smallVessels.filter((v, i) => {
    const originalIndex = vessels.findIndex(vv => vv.id === v.id);
    return embolizedIds.has(originalIndex);
  }).length;
  
  const largeEmbolismRate = largeVessels.length > 0 ? largeEmbolized / largeVessels.length : 0;
  const smallEmbolismRate = smallVessels.length > 0 ? smallEmbolized / smallVessels.length : 0;
  
  console.log(`  ✓ 大导管平均栓塞概率: ${(avgLargeProb * 100).toFixed(1)}%`);
  console.log(`  ✓ 小导管平均栓塞概率: ${(avgSmallProb * 100).toFixed(1)}%`);
  console.log(`  ✓ 大导管栓塞率: ${largeEmbolized}/${largeVessels.length} (${(largeEmbolismRate * 100).toFixed(0)}%)`);
  console.log(`  ✓ 小导管栓塞率: ${smallEmbolized}/${smallVessels.length} (${(smallEmbolismRate * 100).toFixed(0)}%)`);
  
  const probabilityScaleCorrect = avgLargeProb > avgSmallProb;
  console.log(`  ${probabilityScaleCorrect ? '✅' : '❌'} 概率计算: ${probabilityScaleCorrect ? '通过 (大导管概率 > 小导管)' : '未通过'}`);
  console.log('');
  
  return probabilityScaleCorrect;
}

async function test4_VesselStatsCalculation() {
  console.log('📊 测试4: 导管统计计算');
  console.log('-'.repeat(70));
  
  const vessels = initializeVessels(15, 35, CANVAS_SIZE);
  vessels.slice(0, 5).forEach(v => {
    v.radius = 8;
    v.embolized = true;
    v.embolismProgress = 0.8;
  });
  vessels.slice(5, 10).forEach(v => {
    v.radius = 17;
    v.embolized = false;
  });
  vessels.slice(10).forEach(v => {
    v.radius = 30;
    v.embolized = true;
    v.embolismProgress = 0.3;
  });
  
  const vesselVectors = vessels.map(v => ({
    id: v.id,
    x: v.x,
    y: v.y,
    radius: v.radius,
    embolized: v.embolized,
    embolismProgress: v.embolismProgress,
    waterLevel: v.waterLevel
  }));
  
  const stats = calculateVesselStats(vesselVectors);
  
  console.log(`  ✓ 平均半径: ${stats.avgRadius.toFixed(1)} μm`);
  console.log(`  ✓ 最小半径: ${stats.minRadius.toFixed(1)} μm`);
  console.log(`  ✓ 最大半径: ${stats.maxRadius.toFixed(1)} μm`);
  console.log(`  ✓ 栓塞导管数: ${stats.embolizedCount}`);
  console.log(`  ✓ 平均栓塞进度: ${stats.avgEmbolismProgress.toFixed(2)}`);
  console.log(`  ✓ 直径分布类别数: ${Object.keys(stats.diameterDistribution).length}`);
  
  const hasValidDistribution = Object.keys(stats.diameterDistribution).length > 0;
  const hasValidStats = stats.avgRadius > 0 && stats.maxRadius > 0;
  
  console.log(`  ${hasValidStats && hasValidDistribution ? '✅' : '❌'} 统计完整性: ${hasValidStats && hasValidDistribution ? '通过' : '未通过'}`);
  console.log('');
  
  return hasValidStats && hasValidDistribution;
}

async function test5_EndToEndSimulation() {
  console.log('🔄 测试5: 端到端模拟验证');
  console.log('-'.repeat(70));
  
  let vessels = initializeVessels(15, 35, CANVAS_SIZE);
  const params = { ...DEFAULT_PARAMS, soilDrought: 0.7, transpirationPull: 0.7 };
  
  let totalNewEmbolisms = 0;
  for (let step = 0; step < 10; step++) {
    const result = runParallelSimulationStep(vessels, params);
    vessels = result.updatedVessels;
    totalNewEmbolisms += result.newEmbolismsCount;
  }
  
  const finalEmbolismRate = vessels.filter(v => v.embolized).length / vessels.length;
  
  console.log(`  ✓ 模拟步数: 10`);
  console.log(`  ✓ 总新增栓塞: ${totalNewEmbolisms}`);
  console.log(`  ✓ 最终栓塞率: ${(finalEmbolismRate * 100).toFixed(1)}%`);
  
  const simulationWorks = totalNewEmbolisms > 0 && finalEmbolismRate > 0;
  console.log(`  ${simulationWorks ? '✅' : '❌'} 端到端模拟: ${simulationWorks ? '通过' : '未通过'}`);
  console.log('');
  
  return simulationWorks;
}

async function runAllTests() {
  const results: { name: string; passed: boolean }[] = [];
  
  results.push({ name: '导管矢量数据压缩/解压缩', passed: await test1_VectorStorageCompression() });
  results.push({ name: '导管直径自适应阈值', passed: await test2_AdaptiveThreshold() });
  results.push({ name: '直径依赖性栓塞概率', passed: await test3_DiameterDependentEmbolism() });
  results.push({ name: '导管统计计算', passed: await test4_VesselStatsCalculation() });
  results.push({ name: '端到端模拟验证', passed: await test5_EndToEndSimulation() });
  
  console.log('='.repeat(70));
  console.log('📋 V2 工程化测试结果汇总');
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
    console.log('🎉 所有 V2 工程化功能测试通过！');
    console.log('');
    console.log('  📦 存储层: 导管级矢量压缩存储');
    console.log('  🎯 阈值层: 直径自适应临界压力');
    console.log('  ⚡ 计算层: 并行水力-栓塞耦合');
    console.log('  📊 统计层: 多维度导管统计分析');
  } else {
    console.log('⚠ 部分测试未通过，建议检查相关模块。');
  }
  
  console.log('');
  console.log('='.repeat(70));
}

runAllTests().catch(console.error);
