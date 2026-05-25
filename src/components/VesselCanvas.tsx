import React, { useEffect, useRef, useCallback } from 'react';
import { Vessel } from '../types';

interface VesselCanvasProps {
  vessels: Vessel[];
  size?: number;
}

const VesselCanvas: React.FC<VesselCanvasProps> = ({ vessels, size = 500 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    ctx.clearRect(0, 0, size, size);
    
    const gradient = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size/2);
    gradient.addColorStop(0, '#1a472a');
    gradient.addColorStop(1, '#0d2818');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    
    ctx.strokeStyle = 'rgba(100, 150, 100, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 20) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    
    vessels.forEach(vessel => {
      drawVessel(ctx, vessel);
    });
  }, [vessels, size]);

  const drawVessel = (ctx: CanvasRenderingContext2D, vessel: Vessel) => {
    const { x, y, radius, waterLevel, embolized, embolismProgress } = vessel;
    
    ctx.beginPath();
    ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
    ctx.strokeStyle = embolized ? '#8b4513' : '#2d5a27';
    ctx.lineWidth = 3;
    ctx.stroke();
    
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = embolized ? '#d4a574' : '#87ceeb';
    ctx.fill();
    ctx.strokeStyle = '#1a3a15';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    if (waterLevel > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius - 2, 0, Math.PI * 2);
      ctx.clip();
      
      const waterHeight = (radius * 2) * waterLevel;
      const waterGradient = ctx.createLinearGradient(x, y + radius, x, y - radius);
      waterGradient.addColorStop(0, '#1e90ff');
      waterGradient.addColorStop(0.5, '#4169e1');
      waterGradient.addColorStop(1, '#00bfff');
      
      ctx.fillStyle = waterGradient;
      ctx.fillRect(x - radius + 2, y + radius - waterHeight + 2, (radius - 2) * 2, waterHeight);
      ctx.restore();
    }
    
    if (embolized && embolismProgress > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius - 2, 0, Math.PI * 2);
      ctx.clip();
      
      const bubbleCount = Math.floor(embolismProgress * 8);
      for (let i = 0; i < bubbleCount; i++) {
        const bubbleX = x + (Math.random() - 0.5) * radius * 1.5;
        const bubbleY = y + (Math.random() - 0.5) * radius * 1.5;
        const bubbleRadius = Math.random() * (radius * 0.3) + 2;
        
        ctx.beginPath();
        ctx.arc(bubbleX, bubbleY, bubbleRadius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + Math.random() * 0.3})`;
        ctx.fill();
      }
      ctx.restore();
      
      if (embolismProgress > 0.3) {
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(139, 69, 19, ${embolismProgress * 0.4})`;
        ctx.fill();
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const animate = () => {
      draw(ctx);
      animationRef.current = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [draw]);

  return (
    <div className="relative rounded-xl overflow-hidden shadow-2xl border-4 border-green-900">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="block"
      />
      <div className="absolute bottom-4 left-4 bg-black/60 text-white px-3 py-2 rounded-lg text-sm">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-4 h-4 rounded-full bg-blue-400"></div>
          <span>充满水的导管</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-amber-600"></div>
          <span>栓塞的导管</span>
        </div>
      </div>
    </div>
  );
};

export default VesselCanvas;
