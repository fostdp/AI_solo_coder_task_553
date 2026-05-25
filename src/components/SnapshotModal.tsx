import React, { useState, useEffect } from 'react';
import { X, Trash2, Download } from 'lucide-react';
import { Snapshot, SnapshotFromDb, Vessel } from '../types';

interface SnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadSnapshot: (snapshot: Snapshot) => void;
}

const SnapshotModal: React.FC<SnapshotModalProps> = ({
  isOpen,
  onClose,
  onLoadSnapshot
}) => {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSnapshots = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/snapshots');
      const data: any[] = await response.json();
      const formatted: Snapshot[] = data.map(item => ({
        id: item.id,
        name: item.name,
        soilDrought: item.soil_drought,
        transpirationPull: item.transpiration_pull,
        waterPotential: item.water_potential,
        embolismRate: item.embolism_rate,
        vesselStates: item.vessel_states as Vessel[],
        createdAt: item.created_at
      }));
      setSnapshots(formatted);
    } catch (error) {
      console.error('Failed to fetch snapshots:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteSnapshot = async (id: number) => {
    try {
      await fetch(`/api/snapshots/${id}`, { method: 'DELETE' });
      setSnapshots(prev => prev.filter(s => s.id !== id));
    } catch (error) {
      console.error('Failed to delete snapshot:', error);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSnapshots();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-slate-700">
          <h2 className="text-2xl font-bold text-white">📋 历史快照</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg transition-colors"
          >
            <X className="text-white" size={24} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {loading ? (
            <div className="text-center text-slate-400 py-8">加载中...</div>
          ) : snapshots.length === 0 ? (
            <div className="text-center text-slate-400 py-8">
              暂无保存的快照
            </div>
          ) : (
            <div className="space-y-4">
              {snapshots.map((snapshot) => (
                <div
                  key={snapshot.id}
                  className="bg-slate-700/50 rounded-xl p-4 hover:bg-slate-700 transition-colors"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {snapshot.name}
                      </h3>
                      <p className="text-sm text-slate-400">
                        {new Date(snapshot.createdAt || '').toLocaleString('zh-CN')}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => onLoadSnapshot(snapshot)}
                        className="p-2 bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
                        title="加载"
                      >
                        <Download className="text-white" size={18} />
                      </button>
                      <button
                        onClick={() => snapshot.id && deleteSnapshot(snapshot.id)}
                        className="p-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                        title="删除"
                      >
                        <Trash2 className="text-white" size={18} />
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-4 gap-3 text-sm">
                    <div className="bg-slate-800/50 rounded-lg p-2 text-center">
                      <div className="text-slate-400">干旱程度</div>
                      <div className="text-white font-medium">
                        {(snapshot.soilDrought * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="bg-slate-800/50 rounded-lg p-2 text-center">
                      <div className="text-slate-400">蒸腾拉力</div>
                      <div className="text-white font-medium">
                        {(snapshot.transpirationPull * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="bg-slate-800/50 rounded-lg p-2 text-center">
                      <div className="text-slate-400">水势</div>
                      <div className="text-blue-400 font-medium">
                        {snapshot.waterPotential.toFixed(2)} MPa
                      </div>
                    </div>
                    <div className="bg-slate-800/50 rounded-lg p-2 text-center">
                      <div className="text-slate-400">栓塞率</div>
                      <div className="text-amber-400 font-medium">
                        {(snapshot.embolismRate * 100).toFixed(1)}%
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SnapshotModal;
