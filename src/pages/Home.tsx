import React, { useState, useEffect, useCallback, useMemo } from 'react';
import VesselCanvas from '../components/VesselCanvas';
import ControlPanel from '../components/ControlPanel';
import DataPanel from '../components/DataPanel';
import SaveSnapshotModal from '../components/SaveSnapshotModal';
import SnapshotModal from '../components/SnapshotModal';
import ThresholdLegend from '../components/ThresholdLegend';
import { Snapshot } from '../types';
import {
  initializeVessels,
  calculateWaterPotential,
  calculateEmbolismProbability,
  calculateEmbolismRate
} from '../models/embolismModel';
import {
  runParallelSimulationStep,
  parallelResetVessels,
  buildVesselTopology,
  getTopologyStats,
  getDiameterThresholdLevel,
  getThresholdDescription
} from '../models/parallelEmbolismModel';

const CANVAS_SIZE = 500;
const DEFAULT_PARAMS = {
  vesselCount: 18,
  vesselDiameter: 35,
  criticalPressure: -1.5
};

const Home: React.FC = () => {
  const [soilDrought, setSoilDrought] = useState(0.3);
  const [transpirationPull, setTranspirationPull] = useState(0.5);
  const [isRunning, setIsRunning] = useState(false);
  const [vessels, setVessels] = useState(() => 
    initializeVessels(DEFAULT_PARAMS.vesselCount, DEFAULT_PARAMS.vesselDiameter, CANVAS_SIZE)
  );
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showSnapshotsModal, setShowSnapshotsModal] = useState(false);
  const [stepCount, setStepCount] = useState(0);
  const [newEmbolismsCount, setNewEmbolismsCount] = useState(0);
  const [useV2Api, setUseV2Api] = useState(true);

  const waterPotential = calculateWaterPotential(soilDrought, transpirationPull);
  const embolismProbability = calculateEmbolismProbability(waterPotential, DEFAULT_PARAMS.criticalPressure);
  const embolismRate = calculateEmbolismRate(vessels);
  const embolizedVessels = vessels.filter(v => v.embolized).length;

  const topology = useMemo(() => {
    return buildVesselTopology(vessels, DEFAULT_PARAMS.vesselDiameter * 2.5);
  }, [vessels]);

  const topologyStats = useMemo(() => {
    return getTopologyStats(topology);
  }, [topology]);

  const diameterStats = useMemo(() => {
    const stats: Record<string, { count: number; embolized: number }> = {};
    vessels.forEach(v => {
      const level = getDiameterThresholdLevel(v.radius * 2);
      if (!stats[level]) {
        stats[level] = { count: 0, embolized: 0 };
      }
      stats[level].count++;
      if (v.embolized) stats[level].embolized++;
    });
    return stats;
  }, [vessels]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setVessels(prev => {
        const result = runParallelSimulationStep(prev, {
          soilDrought,
          transpirationPull,
          ...DEFAULT_PARAMS
        });
        setNewEmbolismsCount(prev => prev + result.newEmbolismsCount);
        return result.updatedVessels;
      });
      setStepCount(prev => prev + 1);
    }, 100);

    return () => clearInterval(interval);
  }, [isRunning, soilDrought, transpirationPull]);

  const handleReset = useCallback(() => {
    setVessels(parallelResetVessels(vessels));
    setIsRunning(false);
    setStepCount(0);
    setNewEmbolismsCount(0);
  }, [vessels]);

  const handleSaveSnapshot = async (name: string) => {
    try {
      const apiUrl = useV2Api ? '/api/v2/snapshots' : '/api/snapshots';
      const body = useV2Api 
        ? JSON.stringify({
            name,
            soilDrought,
            transpirationPull,
            waterPotential,
            embolismRate,
            vessels: vessels.map(v => ({
              id: v.id,
              x: v.x,
              y: v.y,
              radius: v.radius,
              embolized: v.embolized,
              embolismProgress: v.embolismProgress,
              waterLevel: v.waterLevel
            })),
            criticalPressure: DEFAULT_PARAMS.criticalPressure,
            vesselDiameter: DEFAULT_PARAMS.vesselDiameter
          })
        : JSON.stringify({
            name,
            soilDrought,
            transpirationPull,
            waterPotential,
            embolismRate,
            vesselStates: vessels,
            canvasSize: CANVAS_SIZE
          });

      await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      });
    } catch (error) {
      console.error('Failed to save snapshot:', error);
    }
  };

  const handleLoadSnapshot = (snapshot: Snapshot) => {
    setSoilDrought(snapshot.soilDrought);
    setTranspirationPull(snapshot.transpirationPull);
    setVessels(snapshot.vesselStates);
    setIsRunning(false);
    setShowSnapshotsModal(false);
    setStepCount(0);
    setNewEmbolismsCount(0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-950 via-slate-900 to-green-950">
      <header className="bg-black/30 backdrop-blur-sm border-b border-green-800/50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl md:text-3xl font-bold text-white text-center">
            🌳 树木木质部栓塞脆弱性模拟系统
          </h1>
          <p className="text-green-300 text-center mt-1 text-sm md:text-base">
            基于拓扑连接的并行水力-栓塞耦合模型 · 水势场求解与栓塞扩散同步执行
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 md:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 order-2 lg:order-1">
            <ControlPanel
              soilDrought={soilDrought}
              transpirationPull={transpirationPull}
              isRunning={isRunning}
              onSoilDroughtChange={setSoilDrought}
              onTranspirationPullChange={setTranspirationPull}
              onToggleRunning={() => setIsRunning(!isRunning)}
              onReset={handleReset}
              onSaveSnapshot={() => setShowSaveModal(true)}
              onShowSnapshots={() => setShowSnapshotsModal(true)}
            />
          </div>

          <div className="lg:col-span-1 order-1 lg:order-2 flex justify-center">
            <VesselCanvas vessels={vessels} size={CANVAS_SIZE} />
          </div>

          <div className="lg:col-span-1 order-3 space-y-4">
            <DataPanel
              waterPotential={waterPotential}
              embolismRate={embolismRate}
              embolismProbability={embolismProbability}
              totalVessels={vessels.length}
              embolizedVessels={embolizedVessels}
            />
            
            <div className="bg-black/30 backdrop-blur-sm rounded-xl p-4 border border-green-800/30">
              <h4 className="text-white font-semibold mb-3">🔬 拓扑与并行计算</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-green-200">
                  <span>平均连接数</span>
                  <span className="text-white">{topologyStats.avgConnections.toFixed(1)}</span>
                </div>
                <div className="flex justify-between text-green-200">
                  <span>最大连接数</span>
                  <span className="text-white">{topologyStats.maxConnections}</span>
                </div>
                <div className="flex justify-between text-green-200">
                  <span>孤立导管</span>
                  <span className="text-white">{topologyStats.isolatedCount}</span>
                </div>
                <div className="flex justify-between text-green-200">
                  <span>模拟步数</span>
                  <span className="text-white">{stepCount}</span>
                </div>
                <div className="flex justify-between text-green-200">
                  <span>新增栓塞</span>
                  <span className="text-amber-400">{newEmbolismsCount}</span>
                </div>
                <div className="flex justify-between text-green-200">
                  <span>存储格式</span>
                  <span className="text-white">{useV2Api ? 'V2 矢量' : 'V1 标准'}</span>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-green-800/30">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useV2Api}
                    onChange={e => setUseV2Api(e.target.checked)}
                    className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                  />
                  <span className="text-green-200 text-sm">使用 V2 矢量存储</span>
                </label>
              </div>
            </div>
            
            <div className="bg-black/30 backdrop-blur-sm rounded-xl p-4 border border-green-800/30">
              <h4 className="text-white font-semibold mb-3">📊 按直径分类栓塞统计</h4>
              <div className="space-y-2 text-sm">
                {Object.entries(diameterStats).map(([level, stats]) => {
                  const desc = getThresholdDescription(level);
                  const rate = stats.count > 0 ? (stats.embolized / stats.count * 100).toFixed(0) : '0';
                  return (
                    <div key={level} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: desc.color }}
                        />
                        <span className="text-green-200">{desc.label}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-white">{stats.embolized}/{stats.count}</span>
                        <span className="text-green-400 ml-2">({rate}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            <ThresholdLegend />
          </div>
        </div>

        <div className="mt-8 bg-black/30 backdrop-blur-sm rounded-xl p-6 border border-green-800/30">
          <h3 className="text-lg font-bold text-white mb-4">📚 并行水力-栓塞耦合模型说明</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-green-200">
            <div>
              <h4 className="font-semibold text-white mb-2">🔗 导管连接拓扑</h4>
              <p>
                基于空间距离自动构建导管网络，每个导管根据位置确定邻居连接。
                计算水力传导率（Hagen-Poiseuille定律：K ∝ r⁴），直径对传导率呈四次方影响。
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-2">💧 水势场求解</h4>
              <p>
                根端（底部）水势较高，叶端（顶部）水势较低形成梯度。
                通过迭代松弛法（50次迭代）求解整个导管网络的水势分布，每个导管获得独立水势值。
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-white mb-2">⚡ 并行栓塞扩散</h4>
              <p>
                栓塞判定与水势求解并行执行，每个导管根据自身水势独立计算栓塞概率。
                已栓塞导管会增加邻居导管的栓塞概率，通过雪崩乘数实现链式反应。
              </p>
            </div>
          </div>
        </div>
      </main>

      <SaveSnapshotModal
        isOpen={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onSave={handleSaveSnapshot}
      />

      <SnapshotModal
        isOpen={showSnapshotsModal}
        onClose={() => setShowSnapshotsModal(false)}
        onLoadSnapshot={handleLoadSnapshot}
      />
    </div>
  );
};

export default Home;
