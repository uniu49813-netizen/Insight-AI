import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Radio, 
  MapPin, 
  Sun, 
  CloudSun, 
  Cloud, 
  CloudRain, 
  CloudLightning, 
  Snowflake, 
  Thermometer, 
  Wind, 
  Droplets, 
  ChevronRight, 
  ChevronLeft, 
  X, 
  RefreshCw, 
  MessageSquare, 
  Bell, 
  Sparkles,
  ExternalLink,
  Compass
} from 'lucide-react';

export interface LocationFeedData {
  location: {
    city: string;
    region: string;
    country: string;
    displayName: string;
    lat: number;
    lon: number;
  };
  weather: {
    tempC: number;
    tempF: number;
    feelsLikeC: number;
    feelsLikeF: number;
    tempMaxC: number;
    tempMaxF: number;
    tempMinC: number;
    tempMinF: number;
    humidity: number;
    windSpeedKmh: number;
    precipitationProb: number;
    weatherCode: number;
    conditionText: string;
    isDay: boolean;
  };
  news: Array<{
    id: string;
    title: string;
    source: string;
    time: string;
    snippet: string;
    category: string;
  }>;
  updatedAt: string;
}

interface LiveNotificationBannerProps {
  data: LocationFeedData | null;
  loading: boolean;
  error?: string | null;
  onRefresh: () => void;
  onAskInChat: (prompt: string) => void;
  onSendNativeNotification: (title: string, body: string) => void;
  onClose: () => void;
  tempUnit: 'C' | 'F';
  setTempUnit: (unit: 'C' | 'F') => void;
  notificationsEnabled: boolean;
}

export const LiveNotificationBanner: React.FC<LiveNotificationBannerProps> = ({
  data,
  loading,
  error,
  onRefresh,
  onAskInChat,
  onSendNativeNotification,
  onClose,
  tempUnit,
  setTempUnit,
  notificationsEnabled,
}) => {
  const [currentNewsIdx, setCurrentNewsIdx] = useState(0);

  if (!data && !loading && !error) return null;

  const getWeatherIcon = (code: number, isDay: boolean = true) => {
    if (code === 0 || code === 1) return isDay ? <Sun className="w-5 h-5 text-amber-400" /> : <CloudSun className="w-5 h-5 text-indigo-300" />;
    if (code === 2 || code === 3) return <Cloud className="w-5 h-5 text-slate-300" />;
    if (code >= 51 && code <= 67) return <CloudRain className="w-5 h-5 text-sky-400" />;
    if (code >= 71 && code <= 77) return <Snowflake className="w-5 h-5 text-cyan-200" />;
    if (code >= 80 && code <= 82) return <CloudRain className="w-5 h-5 text-blue-400" />;
    if (code >= 95) return <CloudLightning className="w-5 h-5 text-amber-300 animate-pulse" />;
    return <CloudSun className="w-5 h-5 text-amber-300" />;
  };

  const newsList = data?.news || [];
  const currentNews = newsList[currentNewsIdx] || newsList[0];

  const handleNextNews = () => {
    if (newsList.length > 0) {
      setCurrentNewsIdx((prev) => (prev + 1) % newsList.length);
    }
  };

  const handlePrevNews = () => {
    if (newsList.length > 0) {
      setCurrentNewsIdx((prev) => (prev - 1 + newsList.length) % newsList.length);
    }
  };

  const handlePushNotificationClick = () => {
    if (!data) return;
    const weatherSummary = `${data.weather.conditionText}, ${tempUnit === 'F' ? data.weather.tempF + '°F' : data.weather.tempC + '°C'}`;
    const newsHeadline = currentNews ? currentNews.title : 'Check your live local feed.';
    onSendNativeNotification(
      `📍 ${data.location.city} Live Feed`,
      `Weather: ${weatherSummary} | News: ${newsHeadline}`
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -15, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 350, damping: 28 }}
      className="w-full max-w-2xl mx-auto my-3 relative rounded-2xl border border-amber-500/30 bg-gradient-to-b from-stone-900/98 via-stone-950/95 to-black p-4 shadow-2xl backdrop-blur-xl overflow-hidden"
    >
      {/* Background glow accent */}
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-stone-800/80 pb-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold tracking-wide">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400"></span>
            </span>
            <Radio className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
            <span>LIVE LOCATION FEED</span>
          </div>

          {data?.location && (
            <div className="flex items-center gap-1 text-xs text-stone-300 font-medium bg-stone-900/90 px-2.5 py-1 rounded-full border border-stone-800">
              <MapPin className="w-3.5 h-3.5 text-rose-400" />
              <span className="truncate max-w-[180px] sm:max-w-[240px]">{data.location.displayName}</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onRefresh}
            disabled={loading}
            title="Refresh Live Weather & News"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800/80 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
          </button>
          <button
            onClick={onClose}
            title="Dismiss Live Alert"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800/80 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="py-8 flex flex-col items-center justify-center text-center space-y-2">
          <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
          <p className="text-xs text-stone-300 font-medium">Fetching real-time weather & local news for your coordinates...</p>
        </div>
      ) : error ? (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={onRefresh} className="underline text-rose-200 font-semibold ml-2">Retry</button>
        </div>
      ) : data ? (
        <div className="space-y-3.5">
          {/* Main Weather & Grid row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
            {/* Weather Box */}
            <div className="sm:col-span-5 p-3 rounded-xl bg-stone-900/90 border border-stone-800/80 flex flex-col justify-between space-y-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    {getWeatherIcon(data.weather.weatherCode, data.weather.isDay)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-stone-200 leading-tight">{data.weather.conditionText}</p>
                    <p className="text-[11px] text-stone-400">Feels like {tempUnit === 'F' ? `${data.weather.feelsLikeF}°F` : `${data.weather.feelsLikeC}°C`}</p>
                  </div>
                </div>

                <div className="flex items-center bg-stone-950 p-0.5 rounded-lg border border-stone-800 text-[10px] font-semibold">
                  <button
                    onClick={() => setTempUnit('F')}
                    className={`px-1.5 py-0.5 rounded ${tempUnit === 'F' ? 'bg-amber-500/20 text-amber-300' : 'text-stone-400 hover:text-stone-200'}`}
                  >
                    °F
                  </button>
                  <button
                    onClick={() => setTempUnit('C')}
                    className={`px-1.5 py-0.5 rounded ${tempUnit === 'C' ? 'bg-amber-500/20 text-amber-300' : 'text-stone-400 hover:text-stone-200'}`}
                  >
                    °C
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-1">
                <span className="text-2xl font-bold tracking-tight text-amber-300">
                  {tempUnit === 'F' ? `${data.weather.tempF}°F` : `${data.weather.tempC}°C`}
                </span>
                <span className="text-[11px] text-stone-400 font-mono">
                  H: {tempUnit === 'F' ? `${data.weather.tempMaxF}°` : `${data.weather.tempMaxC}°`} | L: {tempUnit === 'F' ? `${data.weather.tempMinF}°` : `${data.weather.tempMinC}°`}
                </span>
              </div>

              <div className="flex items-center justify-between text-[10px] text-stone-400 border-t border-stone-800/60 pt-1.5 font-mono">
                <span className="flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-sky-400" />
                  {data.weather.humidity}% Hum
                </span>
                <span className="flex items-center gap-1">
                  <Wind className="w-3 h-3 text-teal-400" />
                  {data.weather.windSpeedKmh} km/h
                </span>
                <span className="flex items-center gap-1">
                  <Compass className="w-3 h-3 text-amber-400" />
                  {data.weather.precipitationProb}% Rain
                </span>
              </div>
            </div>

            {/* News Carousel Box */}
            <div className="sm:col-span-7 p-3 rounded-xl bg-stone-900/90 border border-stone-800/80 flex flex-col justify-between space-y-2 relative">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-wider text-amber-400 uppercase bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  {currentNews?.category || 'Breaking News'}
                </span>
                <div className="flex items-center gap-1 text-[10px] text-stone-400 font-mono">
                  <span>{currentNewsIdx + 1} / {newsList.length || 1}</span>
                  <button
                    onClick={handlePrevNews}
                    className="p-1 rounded hover:bg-stone-800 text-stone-300"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    onClick={handleNextNews}
                    className="p-1 rounded hover:bg-stone-800 text-stone-300"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="my-1">
                <h4 className="text-xs font-semibold text-stone-100 line-clamp-2 leading-snug">
                  {currentNews?.title}
                </h4>
                <p className="text-[11px] text-stone-400 line-clamp-2 mt-1 leading-relaxed">
                  {currentNews?.snippet}
                </p>
              </div>

              <div className="flex items-center justify-between text-[10px] text-stone-400 border-t border-stone-800/60 pt-1.5">
                <span className="font-medium text-stone-300 truncate max-w-[140px]">{currentNews?.source}</span>
                <span className="font-mono text-stone-500">{currentNews?.time}</span>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              onClick={() => {
                const prompt = `Can you summarize today's local news and weather forecast for ${data.location.displayName}? Current weather: ${data.weather.conditionText}, ${data.weather.tempF}°F. Latest story: "${currentNews?.title}"`;
                onAskInChat(prompt);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-semibold text-xs transition-all shadow-md active:scale-[0.98]"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuss Local Brief in Chat</span>
            </button>

            {notificationsEnabled && (
              <button
                onClick={handlePushNotificationClick}
                className="flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-medium text-xs transition-all active:scale-[0.98]"
                title="Send Live Browser Notification"
              >
                <Bell className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Send Live Push</span>
              </button>
            )}
          </div>
        </div>
      ) : null}
    </motion.div>
  );
};
