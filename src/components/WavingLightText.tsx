import React from 'react';
import { renderTextWithEmojis } from '../lib/emoji';

interface WavingLightTextProps {
  text: string;
  className?: string;
  baseColor?: string;
  highlightColor?: string;
  glowColor?: string;
  repeatDelay?: number;
  speed?: number;
  isSidebar?: boolean;
}

export const WavingLightText: React.FC<WavingLightTextProps> = ({
  text,
  className = "",
  isSidebar = false,
}) => {
  return (
    <span 
      className={`inline-block font-semibold tracking-tight select-none ${isSidebar ? "text-zinc-300" : "text-zinc-100"} ${className}`}
      style={{
        background: 'linear-gradient(100deg, rgba(228, 228, 231, 0.88) 0%, rgba(228, 228, 231, 0.88) 32%, #ffffff 50%, rgba(228, 228, 231, 0.88) 68%, rgba(228, 228, 231, 0.88) 100%)',
        backgroundSize: '200% 100%',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        animation: 'claudeLetterWave 4.5s ease-in-out infinite',
        textShadow: 'none'
      }}
    >
      {renderTextWithEmojis(text)}
    </span>
  );
};
