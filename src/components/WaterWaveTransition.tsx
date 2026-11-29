import React, { useEffect, useRef, useState } from 'react';

interface WaterWaveTransitionProps {
  triggerKey: number;
  onComplete?: () => void;
  isLiquidGlassMode?: boolean;
}

interface WaterDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
}

interface WaveRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export const WaterWaveTransition: React.FC<WaterWaveTransitionProps> = ({
  triggerKey,
  onComplete,
  isLiquidGlassMode
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!triggerKey || triggerKey === 0) return;

    setIsVisible(true);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Create water splash droplets
    const droplets: WaterDrop[] = [];
    for (let i = 0; i < 90; i++) {
      droplets.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 6 - 2,
        radius: Math.random() * 4.5 + 1.5,
        alpha: Math.random() * 0.8 + 0.2,
        color: Math.random() > 0.35 ? '180, 230, 255' : '255, 255, 255'
      });
    }

    // Expanding water ripples across the screen
    const ripples: WaveRipple[] = [];
    for (let i = 0; i < 6; i++) {
      ripples.push({
        x: width * 0.15 + (width * 0.7 * (i / 5)),
        y: height * 0.3 + Math.random() * (height * 0.4),
        radius: 0,
        maxRadius: Math.min(width, height) * 0.55 + Math.random() * 200,
        alpha: 0.8
      });
    }

    const startTime = performance.now();
    const duration = 1400; // 1.4s complete fluid wash

    let animationFrameId: number;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      ctx.clearRect(0, 0, width, height);

      // 1. Water wash front moving diagonally across the screen from top-left to bottom-right
      const wavePos = progress * (width + height * 0.8) - height * 0.3;

      // Draw aqueous fluid body behind the wave front
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);

      // Create multi-octave undulating wave crest
      for (let y = 0; y <= height; y += 10) {
        const fluidOffset =
          Math.sin(y * 0.012 + progress * 12) * 55 +
          Math.cos(y * 0.024 - progress * 9) * 35 +
          Math.sin(y * 0.045 + progress * 16) * 18;
        const currentX = wavePos + fluidOffset;
        if (y === 0) {
          ctx.lineTo(currentX, 0);
        } else {
          ctx.lineTo(currentX, y);
        }
      }

      ctx.lineTo(0, height);
      ctx.closePath();

      // Fluid glass gradient wash
      const fluidGrad = ctx.createLinearGradient(
        wavePos - 350, 0,
        wavePos + 100, height
      );
      const overallFade = Math.sin(progress * Math.PI);
      fluidGrad.addColorStop(0, `rgba(56, 189, 248, 0)`);
      fluidGrad.addColorStop(0.4, `rgba(186, 230, 253, ${0.18 * overallFade})`);
      fluidGrad.addColorStop(0.75, `rgba(255, 255, 255, ${0.38 * overallFade})`);
      fluidGrad.addColorStop(0.92, `rgba(14, 165, 233, ${0.45 * overallFade})`);
      fluidGrad.addColorStop(1, `rgba(255, 255, 255, ${0.65 * overallFade})`);

      ctx.fillStyle = fluidGrad;
      ctx.fill();

      // 2. Bright refraction highlight line along the wave crest
      ctx.beginPath();
      for (let y = 0; y <= height; y += 10) {
        const fluidOffset =
          Math.sin(y * 0.012 + progress * 12) * 55 +
          Math.cos(y * 0.024 - progress * 9) * 35 +
          Math.sin(y * 0.045 + progress * 16) * 18;
        const currentX = wavePos + fluidOffset;
        if (y === 0) {
          ctx.moveTo(currentX, 0);
        } else {
          ctx.lineTo(currentX, y);
        }
      }
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.85 * overallFade})`;
      ctx.lineWidth = 4.5;
      ctx.shadowColor = 'rgba(186, 230, 253, 0.95)';
      ctx.shadowBlur = 24;
      ctx.stroke();
      ctx.restore();

      // 3. Concentric water ripples
      ripples.forEach((r, idx) => {
        const rippleStart = idx * 0.12;
        if (progress > rippleStart) {
          const rippleProg = (progress - rippleStart) / (1 - rippleStart);
          const currentR = rippleProg * r.maxRadius;
          const currentAlpha = Math.max(0, (1 - rippleProg) * 0.55 * overallFade);

          ctx.beginPath();
          ctx.arc(r.x, r.y, currentR, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${currentAlpha})`;
          ctx.lineWidth = 2.5;
          ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
          ctx.shadowBlur = 10;
          ctx.stroke();

          // Secondary inner refraction ring
          if (currentR > 20) {
            ctx.beginPath();
            ctx.arc(r.x, r.y, currentR * 0.75, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(186, 230, 253, ${currentAlpha * 0.6})`;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      });

      // 4. Splashing water droplets with glistening specular highlights
      droplets.forEach(d => {
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.12; // Gravity

        const distToWave = Math.abs(d.x - wavePos);
        if (distToWave < 300) {
          const dropletFade = Math.sin(progress * Math.PI);
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${d.color}, ${d.alpha * dropletFade})`;
          ctx.fill();

          // Specular gleam on droplet
          ctx.beginPath();
          ctx.arc(d.x - d.radius * 0.35, d.y - d.radius * 0.35, d.radius * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * dropletFade})`;
          ctx.fill();
        }
      });

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(render);
      } else {
        setIsVisible(false);
        if (onComplete) onComplete();
      }
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [triggerKey, onComplete]);

  if (!isVisible && triggerKey === 0) return null;

  return (
    <div
      className={`fixed inset-0 pointer-events-none overflow-hidden transition-opacity duration-300 ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      style={{ zIndex: 99999 }}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />
    </div>
  );
};
