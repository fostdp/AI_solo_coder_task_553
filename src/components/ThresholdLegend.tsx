import React from 'react';
import {
  getDiameterThresholdLevel,
  getThresholdDescription,
  calculateAdaptiveCriticalPressure,
  DEFAULT_THRESHOLD_CONFIG
} from '../models/parallelEmbolismModel';

interface ThresholdLegendProps {
  vesselDiameters?: number[];
  showDetails?: boolean;
}

const ThresholdLegend: React.FC<ThresholdLegendProps> = ({
  vesselDiameters = [15, 30, 40, 60, 80],
  showDetails = true
}) => {
  const levels = vesselDiameters.map(d => ({
    diameter: d,
    level: getDiameterThresholdLevel(d),
    criticalPressure: calculateAdaptiveCriticalPressure(d, DEFAULT_THRESHOLD_CONFIG),
    ...getThresholdDescription(getDiameterThresholdLevel(d))
  }));

  return (
    <div className="bg-black/30 backdrop-blur-sm rounded-xl p-4 border border-green-800/30">
      <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
        <span>🎯</span>
        导管直径自适应阈值
      </h4>
      
      <div className="space-y-2">
        {levels.map((item, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-green-200 text-sm">{item.label}</span>
              <span className="text-green-400 text-xs">({item.diameter}μm)</span>
            </div>
            <div className="text-right">
              {showDetails && (
                <>
                  <div className="text-white text-xs">
                    P<sub>crit</sub>: {item.criticalPressure.toFixed(2)} MPa
                  </div>
                  <div className="text-green-300 text-xs">{item.risk}</div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-4 pt-3 border-t border-green-800/30">
        <p className="text-green-300 text-xs">
          💡 导管直径越大，临界水势越高（越接近0），越容易发生栓塞
        </p>
      </div>
    </div>
  );
};

export default ThresholdLegend;
