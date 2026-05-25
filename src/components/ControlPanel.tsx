import React from 'react';
import { Play, Pause, RotateCcw, Save, History } from 'lucide-react';

interface ControlPanelProps {
  soilDrought: number;
  transpirationPull: number;
  isRunning: boolean;
  onSoilDroughtChange: (value: number) => void;
  onTranspirationPullChange: (value: number) => void;
  onToggleRunning: () => void;
  onReset: () => void;
  onSaveSnapshot: () => void;
  onShowSnapshots: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  soilDrought,
  transpirationPull,
  isRunning,
  onSoilDroughtChange,
  onTranspirationPullChange,
  onToggleRunning,
  onReset,
  onSaveSnapshot,
  onShowSnapshots
}) => {
  return (
    <div className="bg-gradient-to-br from-green-900 to-green-950 rounded-xl p-6 shadow-xl text-white">
      <h2 className="text-xl font-bold mb-6 text-green-200 border-b border-green-700 pb-3">
        🌿 模拟控制
      </h2>
      
      <div className="space-y-6">
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm font-medium text-green-200">
              土壤干旱程度
            </label>
            <span className="text-sm bg-green-800 px-2 py-0.5 rounded">
              {(soilDrought * 100).toFixed(0)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={soilDrought}
            onChange={(e) => onSoilDroughtChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-green-700 rounded-lg appearance-none cursor-pointer slider"
          />
          <div className="flex justify-between text-xs text-green-400 mt-1">
            <span>湿润</span>
            <span>干旱</span>
          </div>
        </div>
        
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm font-medium text-green-200">
              蒸腾拉力
            </label>
            <span className="text-sm bg-green-800 px-2 py-0.5 rounded">
              {(transpirationPull * 100).toFixed(0)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={transpirationPull}
            onChange={(e) => onTranspirationPullChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-green-700 rounded-lg appearance-none cursor-pointer slider"
          />
          <div className="flex justify-between text-xs text-green-400 mt-1">
            <span>弱</span>
            <span>强</span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-3 pt-4">
          <button
            onClick={onToggleRunning}
            className={`flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium transition-all ${
              isRunning
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isRunning ? <Pause size={18} /> : <Play size={18} />}
            {isRunning ? '暂停' : '开始'}
          </button>
          
          <button
            onClick={onReset}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-amber-600 hover:bg-amber-700 transition-all"
          >
            <RotateCcw size={18} />
            重置
          </button>
          
          <button
            onClick={onSaveSnapshot}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-blue-600 hover:bg-blue-700 transition-all"
          >
            <Save size={18} />
            保存
          </button>
          
          <button
            onClick={onShowSnapshots}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium bg-purple-600 hover:bg-purple-700 transition-all"
          >
            <History size={18} />
            历史
          </button>
        </div>
      </div>
      
      <style>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #4ade80;
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        }
        .slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #4ade80;
          cursor: pointer;
          border: none;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        }
      `}</style>
    </div>
  );
};

export default ControlPanel;
