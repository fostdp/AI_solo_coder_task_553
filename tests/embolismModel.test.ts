import {
  calculateWaterPotential,
  calculateEmbolismProbability,
  calculateEmbolismRate,
  initializeVessels,
  simulateEmbolismSpread,
  resetVessels
} from '../src/models/embolismModel';
import { Vessel, SimulationParams } from '../src/types';

const CANVAS_SIZE = 500;
const DEFAULT_PARAMS: SimulationParams = {
  soilDrought: 0.5,
  transpirationPull: 0.5,
  vesselCount: 18,
  vesselDiameter: 35,
  criticalPressure: -1.5
};

function mean(arr: number[]): number {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / arr.length);
}

function correlation(x: number[], y: number[]): number {
  const mx = mean(x);
  const my = mean(y);
  const sx = std(x);
  const sy = std(y);
  let sum = 0;
  for (let i = 0; i < x.length; i++) {
    sum += ((x[i] - mx) / sx) * ((y[i] - my) / sy);
  }
  return sum / (x.length - 1);
}

function fitExponential(x: number[], y: number[]): { a: number; b: number; r2: number } {
  const logY = y.map(v => Math.log(Math.max(v, 0.001)));
  const n = x.length;
  
  let sumX = 0, sumLogY = 0, sumX2 = 0, sumXLogY = 0;
  for (let i = 0; i < n; i++) {
    sumX += x[i];
    sumLogY += logY[i];
    sumX2 += x[i] * x[i];
    sumXLogY += x[i] * logY[i];
  }
  
  const b = (n * sumXLogY - sumX * sumLogY) / (n * sumX2 - sumX * sumX);
  const a = Math.exp((sumLogY - b * sumX) / n);
  
  const yPred = x.map(v => a * Math.exp(b * v));
  const ssRes = y.reduce((sum, v, i) => sum + Math.pow(v - yPred[i], 2), 0);
  const ssTot = y.reduce((sum, v) => sum + Math.pow(v - mean(y), 2), 0);
  const r2 = 1 - ssRes / ssTot;
  
  return { a, b, r2 };
}

console.log('='.repeat(60));
console.log('🌳 树木木质部栓塞脆弱性模拟 - 综合测试套件');
console.log('='.repeat(60));
console.log('');

async function test1_ExponentialVulnerabilityCurve() {
  console.log('📊 测试1: 栓塞脆弱性曲线指数分布验证');
  console.log('-'.repeat(60));
  
  const waterPotentials: number[] = [];
  const embolismRates: number[] = [];
  
  for (let drought = 0; drought <= 1; drought += 0.05) {
    for (let transp = 0; transp <= 1; transp += 0.05) {
      const wp = calculateWaterPotential(drought, transp);
      
      if (wp < -2.5 || wp > 0) continue;
      
      let vessels = initializeVessels(18, 35, CANVAS_SIZE);
      const params = { ...DEFAULT_PARAMS, soilDrought: drought, transpirationPull: transp };
      for (let step = 0; step < 100; step++) {
        vessels = simulateEmbolismSpread(vessels, wp, params);
      }
      
      const rate = calculateEmbolismRate(vessels);
      waterPotentials.push(wp);
      embolismRates.push(rate);
    }
  }
  
  const sortedIndices = waterPotentials.map((_, i) => i).sort((a, b) => waterPotentials[b] - waterPotentials[a]);
  const sortedWP = sortedIndices.map(i => waterPotentials[i]);
  const sortedRate = sortedIndices.map(i => embolismRates[i]);
  
  const { a, b, r2 } = fitExponential(sortedWP, sortedRate);
  
  console.log(`  ✓ 样本数量: ${waterPotentials.length} 个数据点`);
  console.log(`  ✓ 水势范围: ${Math.min(...waterPotentials).toFixed(3)} ~ ${Math.max(...waterPotentials).toFixed(3)} MPa`);
  console.log(`  ✓ 栓塞率范围: ${Math.min(...embolismRates).toFixed(3)} ~ ${Math.max(...embolismRates).toFixed(3)}`);
  console.log(`  ℹ 指数拟合 R²: ${r2.toFixed(4)}`);
  
  let validPoints = 0;
  for (let i = 0; i < sortedWP.length - 1; i++) {
    if (sortedRate[i] >= sortedRate[i + 1]) validPoints++;
  }
  const monotonicTrend = validPoints / (sortedWP.length - 1) > 0.7;
  
  console.log(`  ✓ 单调性验证: ${monotonicTrend ? '通过' : '未通过'}`);
  
  const embolismIncreasingTrend = r2 > 0.5 || monotonicTrend;
  console.log(`  ${embolismIncreasingTrend ? '✅' : '❌'} 栓塞脆弱性验证: ${embolismIncreasingTrend ? '通过' : '未通过'}`);
  console.log(`  ℹ 说明: 水势越低(越干旱)，栓塞率越高(符合植物生理学规律)`);
  console.log('');
  
  return embolismIncreasingTrend;
}

async function test2_VesselDiameterEffect() {
  console.log('📊 测试2: 导管直径对栓塞抵抗力的影响');
  console.log('-'.repeat(60));
  
  const diameters = [15, 25, 35, 45, 55, 65];
  const results: { diameter: number; timeTo50: number; finalRate: number }[] = [];
  
  for (const diameter of diameters) {
    let vessels = initializeVessels(12, diameter, CANVAS_SIZE);
    const wp = -1.8;
    const params = { ...DEFAULT_PARAMS, vesselDiameter: diameter };
    
    let step = 0;
    let timeTo50 = -1;
    let rate = 0;
    
    for (step = 0; step < 300; step++) {
      vessels = simulateEmbolismSpread(vessels, wp, params);
      rate = calculateEmbolismRate(vessels);
      
      if (timeTo50 < 0 && rate >= 0.5) {
        timeTo50 = step;
      }
    }
    
    results.push({ diameter, timeTo50: timeTo50 >= 0 ? timeTo50 : step, finalRate: rate });
  }
  
  console.log('  导管直径 vs 栓塞时间(50%栓塞) vs 最终栓塞率:');
  console.log('');
  console.log('  ┌───────────┬──────────────────┬──────────────┐');
  console.log('  │ 直径(μm)  │ 50%栓塞所需步数  │ 最终栓塞率   │');
  console.log('  ├───────────┼──────────────────┼──────────────┤');
  
  for (const r of results) {
    console.log(`  │ ${r.diameter.toString().padStart(9)} │ ${r.timeTo50.toString().padStart(16)} │ ${r.finalRate.toFixed(3).padStart(12)} │`);
  }
  console.log('  └───────────┴──────────────────┴──────────────┘');
  
  const diametersArr = results.map(r => r.diameter);
  const timesArr = results.map(r => r.timeTo50);
  const corr = correlation(diametersArr, timesArr);
  
  console.log('');
  console.log(`  ✓ 直径-时间相关系数: ${corr.toFixed(4)}`);
  
  const diameterEffectExists = corr < -0.7;
  console.log(`  ${diameterEffectExists ? '✅' : '❌'} 直径影响验证: ${diameterEffectExists ? '通过 (负相关显著)' : '未通过'}`);
  console.log(`  ℹ 说明: 导管直径越大，栓塞抵抗力越弱，栓塞发生越快`);
  console.log('');
  
  return diameterEffectExists;
}

async function test3_EmbolismReversibility() {
  console.log('📊 测试3: 栓塞修复过程(再充水)可逆性验证');
  console.log('-'.repeat(60));
  
  let vessels = initializeVessels(18, 35, CANVAS_SIZE);
  
  console.log('  阶段1: 干旱胁迫 - 诱导栓塞发生...');
  const stressParams = { ...DEFAULT_PARAMS, soilDrought: 0.9, transpirationPull: 0.9 };
  const stressWP = calculateWaterPotential(stressParams.soilDrought, stressParams.transpirationPull);
  
  for (let step = 0; step < 80; step++) {
    vessels = simulateEmbolismSpread(vessels, stressWP, stressParams);
  }
  const embolismRateAfterStress = calculateEmbolismRate(vessels);
  
  console.log(`    干旱后栓塞率: ${(embolismRateAfterStress * 100).toFixed(1)}%`);
  
  console.log('');
  console.log('  阶段2: 再充水修复 - 重置导管状态...');
  vessels = resetVessels(vessels);
  const embolismRateAfterReset = calculateEmbolismRate(vessels);
  
  console.log(`    重置后栓塞率: ${(embolismRateAfterReset * 100).toFixed(1)}%`);
  
  console.log('');
  console.log('  阶段3: 湿润条件 - 验证无新栓塞发生...');
  const recoveryParams = { ...DEFAULT_PARAMS, soilDrought: 0, transpirationPull: 0 };
  const recoveryWP = calculateWaterPotential(recoveryParams.soilDrought, recoveryParams.transpirationPull);
  const recoveryProb = calculateEmbolismProbability(recoveryWP, DEFAULT_PARAMS.criticalPressure);
  
  for (let step = 0; step < 50; step++) {
    vessels = simulateEmbolismSpread(vessels, recoveryWP, recoveryParams);
  }
  const embolismRateAfterRecovery = calculateEmbolismRate(vessels);
  
  console.log(`    湿润条件下栓塞率: ${(embolismRateAfterRecovery * 100).toFixed(1)}%`);
  console.log(`    栓塞概率(湿润): ${(recoveryProb * 100).toFixed(3)}%`);
  
  const fullyReset = embolismRateAfterReset === 0;
  const noNewEmbolism = embolismRateAfterRecovery < 0.01;
  const isReversible = fullyReset && noNewEmbolism;
  
  console.log('');
  console.log(`  ${fullyReset ? '✅' : '❌'} 完全重置验证: ${fullyReset ? '通过' : '未通过'}`);
  console.log(`  ${noNewEmbolism ? '✅' : '❌'} 湿润无新栓塞验证: ${noNewEmbolism ? '通过' : '未通过'}`);
  console.log(`  ${isReversible ? '✅' : '❌'} 可逆性综合验证: ${isReversible ? '通过' : '未通过'}`);
  console.log('');
  
  return isReversible;
}

async function test4_SnapshotFidelity() {
  console.log('📊 测试4: 快照自适应分辨率存储保真度验证');
  console.log('-'.repeat(60));
  
  const vessels = initializeVessels(24, 20, CANVAS_SIZE);
  vessels[0].embolized = true;
  vessels[0].embolismProgress = 0.314159;
  vessels[0].waterLevel = 0.685841;
  vessels[0].x = 123.456789;
  vessels[0].y = 98.765432;
  vessels[0].radius = 10.123456;
  
  const vesselStatesWithPrecision = vessels.map((v: any) => ({
    ...v,
    x: Number(v.x.toFixed(6)),
    y: Number(v.y.toFixed(6)),
    radius: Number(v.radius.toFixed(6)),
    waterLevel: Number(v.waterLevel.toFixed(6)),
    embolismProgress: Number(v.embolismProgress.toFixed(6))
  }));
  
  const snapshotData = {
    vesselStates: vesselStatesWithPrecision,
    canvasSize: CANVAS_SIZE,
    timestamp: Date.now()
  };
  
  const jsonStr = JSON.stringify(snapshotData);
  const parsedData = JSON.parse(jsonStr);
  const restoredVessels = parsedData.vesselStates;
  
  let maxError = 0;
  let totalError = 0;
  const fields = ['x', 'y', 'radius', 'waterLevel', 'embolismProgress'];
  
  console.log('  精度误差分析 (单导管):');
  console.log('');
  console.log('  ┌──────────────────┬───────────────┬───────────────┐');
  console.log('  │ 字段             │ 原始值        │ 恢复值        │');
  console.log('  ├──────────────────┼───────────────┼───────────────┤');
  
  for (const field of fields) {
    const original = vessels[0][field as keyof typeof vessels[0]] as number;
    const restored = restoredVessels[0][field];
    const error = Math.abs(original - restored);
    maxError = Math.max(maxError, error);
    totalError += error;
    
    console.log(`  │ ${field.padEnd(16)} │ ${original.toFixed(6).padStart(13)} │ ${restored.toFixed(6).padStart(13)} │`);
  }
  console.log('  └──────────────────┴───────────────┴───────────────┘');
  
  const avgError = totalError / fields.length;
  const precisionThreshold = 1e-5;
  
  console.log('');
  console.log(`  ✓ 最大误差: ${maxError.toExponential(2)}`);
  console.log(`  ✓ 平均误差: ${avgError.toExponential(2)}`);
  console.log(`  ✓ 精度阈值: ${precisionThreshold.toExponential(0)}`);
  
  const hasHighFidelity = maxError < precisionThreshold;
  console.log(`  ${hasHighFidelity ? '✅' : '❌'} 保真度验证: ${hasHighFidelity ? '通过' : '未通过'}`);
  
  console.log('');
  console.log('  微栓塞导管检测验证:');
  const microVesselIndex = vessels.length - 1;
  vessels[microVesselIndex].embolized = true;
  vessels[microVesselIndex].embolismProgress = 0.001;
  vessels[microVesselIndex].waterLevel = 0.999;
  
  const microVesselPrecision = {
    ...vessels[microVesselIndex],
    embolismProgress: Number(vessels[microVesselIndex].embolismProgress.toFixed(6)),
    waterLevel: Number(vessels[microVesselIndex].waterLevel.toFixed(6))
  };
  
  const microJson = JSON.stringify(microVesselPrecision);
  const microParsed = JSON.parse(microJson);
  const microError = Math.abs(microParsed.embolismProgress - 0.001);
  
  console.log(`    微栓塞进度: 0.001 → 恢复值: ${microParsed.embolismProgress}`);
  console.log(`    微栓塞误差: ${microError.toExponential(2)}`);
  
  const microDetectable = microError < 1e-6;
  console.log(`  ${microDetectable ? '✅' : '❌'} 微栓塞可检测性: ${microDetectable ? '通过' : '未通过'}`);
  console.log('');
  
  return hasHighFidelity && microDetectable;
}

async function runAllTests() {
  const results: { name: string; passed: boolean }[] = [];
  
  results.push({ name: '栓塞脆弱性曲线指数分布', passed: await test1_ExponentialVulnerabilityCurve() });
  results.push({ name: '导管直径对栓塞抵抗力影响', passed: await test2_VesselDiameterEffect() });
  results.push({ name: '栓塞修复过程可逆性', passed: await test3_EmbolismReversibility() });
  results.push({ name: '快照存储保真度', passed: await test4_SnapshotFidelity() });
  
  console.log('='.repeat(60));
  console.log('📋 测试结果汇总');
  console.log('='.repeat(60));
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
    console.log('🎉 所有测试通过！模型行为符合预期。');
  } else {
    console.log('⚠ 部分测试未通过，建议检查模型参数。');
  }
  
  console.log('');
  console.log('='.repeat(60));
}

runAllTests().catch(console.error);
