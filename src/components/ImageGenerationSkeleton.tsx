import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Image as ImageIcon, Wand2, Loader2 } from 'lucide-react';
import { WavingLightText } from './WavingLightText';

interface ImageGenerationSkeletonProps {
  prompt?: string;
}

export const ImageGenerationSkeleton: React.FC<ImageGenerationSkeletonProps> = ({ prompt }) => {
  return (
    <div className="w-full max-w-md my-2 rounded-2xl border border-amber-500/30 bg-gradient-to-b from-stone-900/95 via-stone-950 to-black p-4 shadow-2xl relative overflow-hidden space-y-3.5">
      {/* Top Status Header */}
      <div className="flex items-center justify-between gap-2 text-xs border-b border-stone-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 animate-pulse">
            <Wand2 className="w-3.5 h-3.5" />
          </div>
          <span className="font-medium text-amber-300/90">
            Generating Image
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[10px] font-semibold text-amber-400 tracking-wide uppercase">
          <Sparkles className="w-2.5 h-2.5" />
          <span>Gemini 3.1</span>
        </div>
      </div>

      {/* Main Image Frame Skeleton */}
      <div className="aspect-square w-full rounded-xl border border-stone-800/80 bg-stone-900 relative overflow-hidden flex flex-col items-center justify-center p-6 text-center animate-image-shimmer shadow-inner">
        {/* Pulsing ring graphic */}
        <div className="relative mb-4 flex items-center justify-center">
          <div className="absolute w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-400/30 animate-ping" />
          <div className="w-16 h-16 rounded-2xl bg-stone-950/80 border border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.2)] flex items-center justify-center relative z-10 backdrop-blur-md">
            <ImageIcon className="w-8 h-8 text-amber-400 animate-pulse" />
          </div>
        </div>

        {/* Status description */}
        <div className="relative z-10 space-y-1.5 max-w-[85%]">
          <p className="text-sm font-semibold text-stone-100 flex items-center justify-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
            <WavingLightText 
              text="Creating image with Gemini API..." 
              baseColor="#d4d4d8" 
              highlightColor="#ffffff" 
              glowColor="rgba(251, 191, 36, 0.5)" 
              speed={0.08} 
            />
          </p>
          {prompt && (
            <p className="text-xs text-stone-400 line-clamp-2 italic font-mono bg-stone-950/60 px-2.5 py-1 rounded-md border border-stone-800/60">
              "{prompt}"
            </p>
          )}
        </div>

        {/* Ambient background particles */}
        <motion.div 
          animate={{ opacity: [0.3, 0.7, 0.3], scale: [0.95, 1.05, 0.95] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 via-transparent to-amber-500/10 pointer-events-none"
        />
      </div>

      {/* Progress Bar Container */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between items-center text-[11px] text-stone-400">
          <span className="flex items-center gap-1 font-medium text-amber-400/90">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping inline-block" />
            Processing diffusion model
          </span>
          <span className="text-stone-500 font-mono text-[10px]">Rendering...</span>
        </div>

        {/* Progress Bar with Scan Effect */}
        <div className="h-1.5 w-full bg-stone-900 rounded-full overflow-hidden relative border border-stone-800">
          <div className="animate-progress-scan" />
        </div>
      </div>
    </div>
  );
};
