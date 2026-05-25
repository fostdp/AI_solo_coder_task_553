import React from 'react';
import { Droplets, Activity, AlertTriangle, Thermometer } from 'lucide-react';

interface DataPanelProps {
  waterPotential: number;
  embolismRate: number;
  embolismProbability: number;
  totalVessels: number;
  embolizedVessels: number;
}

const DataPanel: React.FC<DataPanelProps> = ({
  waterPotential,
  embolismRate,
  embolismProbability,
  totalVessels,
  embolizedVessels
}) => {
  const getRiskLevel = () => {
    if (embolismRate < 0.2) return { text: '低风险', color: 'text-green-400', bg: 'bg-green-400' };
    if (embolismRate < 0.5) return { text: '中风险', color: 'text-yellow-400', bg: 'bg-yellow-400' };
    return { text: '高风险', color: 'text-red-400', bg: 'bg-red-400' };
  };
  
  const risk = getRiskLevel();

  return (
    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-6 shadow-xl text-white">
      <h2 className="text-xl font-bold mb-6 text-slate-200 border-b border-slate-700 pb-3">
        📊 实时数据
      </h2>
      
      <div className="space-y-5">
        <div className="bg-slate-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3 mb-2">
            <Droplets className="text-blue-400" size={24} />
            <span className="text-sm text-slate-300">水势</span>
          </div>
          <div className="text-3xl font-bold text-blue-400">
            {waterPotential.toFixed(2)} MPa
          </div>
          <div className="mt-2 h-2 bg-slate-600 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-400 to-blue-600 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.abs(waterPotential) * 20)}%` }}
            />
          </div>
        </div>
        
        <div className="bg-slate-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3 mb-2">
            <Activity className="text-amber-400" size={24} />
            <span className="text-sm text-slate-300">栓塞率</span>
          </div>
          <div className="text-3xl font-bold text-amber-400">
            {(embolismRate * 100).toFixed(1)}%
          </div>
          <div className="mt-2 h-2 bg-slate-600 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-green-400 via-yellow-400 to-red-500 transition-all duration-300"
              style={{ width: `${embolismRate * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-400 mt-1">
            <span>{embolizedVessels} / {totalVessels} 导管</span>
          </div>
        </div>
        
        <div className="bg-slate-700/50 rounded-lg p-4">
          <div className="flex items-center gap-3 mb-2">
            <Thermometer className="text-purple-400" size={24} />
            <span className="text-sm text-slate-300">栓塞概率</span>
          </div>
          <div className="text-3xl font-bold text-purple-400">
            {(embolismProbability * 100).toFixed(1)}%
          </div>
          <div className="mt-2 h-2 bg-slate-600 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-purple-400 to-purple-600 transition-all duration-300"
              style={{ width: `${embolismProbability * 100}%` }}
            />
          </div>
        </div>
        
        <div className={`rounded-lg p-4 border-2 ${risk.bg.replace('bg-', 'border-')} border-opacity-50 bg-opacity-20`} style={{backgroundColor: 'rgba(0,0,0,0.2)'}}>
          <div className="flex items-center gap-3">
            <AlertTriangle className={risk.color} size={24} />
            <div>
              <div className="text-sm text-slate-300">风险等级</div>
              <div className={`text-2xl font-bold ${risk.color}`}>
                {risk.text}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DataPanel;
