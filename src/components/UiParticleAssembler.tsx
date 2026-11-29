import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  r: number;
  g: number;
  b: number;
  a: number;
  size: number;
  delay: number;
  speed: number;
}

export const UiParticleAssembler: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isActive, setIsActive] = useState(true);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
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

    const particles: Particle[] = [];
    const totalParticles = 700;

    // Generate target UI anchor points (Header, Sidebar edge, Center Bot Emblem, Bottom Input bar)
    for (let i = 0; i < totalParticles; i++) {
      let targetX = 0;
      let targetY = 0;
      let r = 255;
      let g = 255;
      let b = 255;

      const category = Math.random();

      if (category < 0.25) {
        // Top Header Bar target anchors
        targetX = Math.random() * width;
        targetY = Math.random() * 56;
        r = 255;
        g = 200;
        b = 100;
      } else if (category < 0.45) {
        // Center Bot Emblem & Welcome Card
        const centerX = width > 768 ? width * 0.58 : width * 0.5;
        const centerY = height * 0.42;
        const angle = Math.random() * Math.PI * 2;
        const rad = Math.random() * 120;
        targetX = centerX + Math.cos(angle) * rad;
        targetY = centerY + Math.sin(angle) * rad;
        r = 245;
        g = 158;
        b = 11; // Amber gold
      } else if (category < 0.70) {
        // Bottom Input Container
        const inputWidth = Math.min(width * 0.65, 780);
        const startX = (width - inputWidth) / 2 + (width > 768 ? 100 : 0);
        targetX = Math.max(10, startX + Math.random() * inputWidth);
        targetY = height - 90 + Math.random() * 60;
        r = 200;
        g = 220;
        b = 255;
      } else {
        // Sidebar & UI Frame Boundaries
        targetX = Math.random() < 0.5 ? Math.random() * 280 : Math.random() * width;
        targetY = Math.random() * height;
        r = 255;
        g = 255;
        b = 255;
      }

      // Spawn location from outside or screen edges
      const spawnAngle = Math.random() * Math.PI * 2;
      const spawnDist = Math.random() * Math.max(width, height) * 0.7 + 250;
      const originX = width / 2 + Math.cos(spawnAngle) * spawnDist;
      const originY = height / 2 + Math.sin(spawnAngle) * spawnDist;

      particles.push({
        x: originX,
        y: originY,
        originX,
        originY,
        targetX,
        targetY,
        vx: 0,
        vy: 0,
        r,
        g,
        b,
        a: Math.random() * 0.6 + 0.4,
        size: Math.random() * 2 + 1.2,
        delay: Math.random() * 250,
        speed: Math.random() * 0.05 + 0.04
      });
    }

    const startTime = performance.now();
    const duration = 1800; // 1.8 seconds total assembly and soft dispersal

    const render = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      if (elapsed > duration) {
        setIsActive(false);
        return;
      }

      // Assembly progress (0 -> 1)
      const progress = Math.min(elapsed / 1200, 1);
      const fadeOut = elapsed > 1200 ? 1 - (elapsed - 1200) / 600 : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (elapsed >= p.delay) {
          const dx = p.targetX - p.x;
          const dy = p.targetY - p.y;
          p.vx = (p.vx + dx * p.speed) * 0.85;
          p.vy = (p.vy + dy * p.speed) * 0.85;
          p.x += p.vx;
          p.y += p.vy;
        }

        // Connect nearby particles during convergence to create a neural wireframe grid
        if (progress > 0.4 && progress < 0.95 && i % 4 === 0) {
          const nextP = particles[(i + 1) % particles.length];
          const distSq = (p.x - nextP.x) ** 2 + (p.y - nextP.y) ** 2;
          if (distSq < 2500) {
            ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${(1 - distSq / 2500) * 0.15 * fadeOut})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(nextP.x, nextP.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${p.a * fadeOut})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="fixed inset-0 z-40 pointer-events-none overflow-hidden"
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
