import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Phone, MessageSquare, MapPin, X, ShieldAlert, Activity, ExternalLink } from 'lucide-react';

interface CrisisSupportBannerProps {
  onDismiss: () => void;
  userCoordinates?: { lat: number; lon: number; city?: string } | null;
}

export const CrisisSupportBanner: React.FC<CrisisSupportBannerProps> = ({
  onDismiss,
  userCoordinates
}) => {
  const getMapUrl = (query: string) => {
    if (userCoordinates) {
      return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${userCoordinates.lat},${userCoordinates.lon},13z`;
    }
    return `https://www.google.com/maps/search/${encodeURIComponent(`${query} near me`)}`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className="w-full max-w-3xl mx-auto my-2.5 rounded-2xl border border-rose-500/50 bg-gradient-to-r from-rose-950/95 via-zinc-950/95 to-zinc-900/95 p-4 shadow-2xl backdrop-blur-xl relative overflow-hidden"
    >
      {/* Glow highlight */}
      <div className="absolute -top-12 -left-12 w-36 h-36 rounded-full bg-rose-500/15 blur-2xl pointer-events-none" />

      <div className="flex items-start justify-between gap-3 relative z-10">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 shrink-0">
            <Heart className="w-5 h-5 fill-rose-500/40 text-rose-400 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-rose-400 uppercase tracking-wider">Immediate Crisis Support</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-medium">24/7 Free & Confidential</span>
            </div>
            <p className="text-xs text-zinc-200 mt-1 leading-relaxed font-normal">
              You are not alone and your life matters. Immediate support and emergency services are available right now:
            </p>
          </div>
        </div>

        <button
          onClick={onDismiss}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors shrink-0 cursor-pointer"
          title="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Direct Call & Emergency Services Actions */}
      <div className="mt-3.5 pt-3 border-t border-rose-900/50 grid grid-cols-2 sm:grid-cols-4 gap-2 relative z-10">
        <a
          href="tel:988"
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs transition-all shadow-sm active:scale-95 text-center"
        >
          <Phone className="w-3.5 h-3.5 shrink-0" />
          <span>Call 988 Lifeline</span>
        </a>

        <a
          href="tel:911"
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-700/80 hover:bg-rose-700 text-white font-semibold text-xs border border-rose-500/40 transition-all active:scale-95 text-center"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>Call 911 / Police</span>
        </a>

        <a
          href={getMapUrl('hospital emergency room')}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-rose-300 font-medium text-xs border border-rose-500/30 transition-all text-center"
        >
          <Activity className="w-3.5 h-3.5 shrink-0 text-rose-400" />
          <span className="truncate">Nearby Hospital</span>
          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
        </a>

        <a
          href={getMapUrl('police station')}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-blue-300 font-medium text-xs border border-blue-500/30 transition-all text-center"
        >
          <MapPin className="w-3.5 h-3.5 shrink-0 text-blue-400" />
          <span className="truncate">Nearby Police</span>
          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
        </a>
      </div>
    </motion.div>
  );
};
