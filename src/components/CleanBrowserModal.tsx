import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, X, ArrowLeft, ArrowRight, RefreshCw, ExternalLink, BookOpen, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';

interface CleanBrowserModalProps {
  isOpen: boolean;
  initialUrl?: string;
  onClose: () => void;
}

export const CleanBrowserModal: React.FC<CleanBrowserModalProps> = ({
  isOpen,
  initialUrl = 'https://en.wikipedia.org/wiki/Artificial_intelligence',
  onClose
}) => {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);
  const [title, setTitle] = useState('');
  const [cleanText, setCleanText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'frame'>('reader');

  const fetchCleanSite = async (urlToFetch: string) => {
    setIsLoading(true);
    setErrorMsg(null);

    let formatted = urlToFetch.trim();
    if (!formatted) {
      setIsLoading(false);
      return;
    }
    if (!/^https?:\/\//i.test(formatted)) {
      formatted = 'https://' + formatted;
    }

    setUrlInput(formatted);
    setCurrentUrl(formatted);

    try {
      const res = await fetch(`/api/browser/read?url=${encodeURIComponent(formatted)}`);
      if (res.ok) {
        const data = await res.json();
        setTitle(data.title || formatted);
        setCleanText(data.cleanText || 'No readable text content found on page.');
      } else {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.error || `Unable to fetch site (${res.status})`);
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Network request failed');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      const target = initialUrl || 'https://en.wikipedia.org/wiki/Artificial_intelligence';
      setUrlInput(target);
      fetchCleanSite(target);
    } else {
      setErrorMsg(null);
      setCleanText('');
      setTitle('');
    }
  }, [isOpen, initialUrl]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-4xl h-[88vh] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100 flex flex-col"
        >
          {/* Browser Navigation Toolbar */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/70">
            <div className="flex items-center gap-1 text-zinc-400">
              <button
                type="button"
                onClick={() => fetchCleanSite(currentUrl)}
                className="p-1.5 hover:text-zinc-100 hover:bg-zinc-800/80 rounded-lg transition-colors cursor-pointer"
                title="Reload"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} />
              </button>
            </div>

            {/* URL Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchCleanSite(urlInput);
              }}
              className="flex-1 max-w-xl flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700/80 focus-within:border-zinc-500 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Enter URL or website address..."
                className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none"
              />
              <button
                type="submit"
                className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium transition-colors cursor-pointer shrink-0"
              >
                Go
              </button>
            </form>

            {/* Window Controls */}
            <div className="flex items-center gap-1.5">
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 rounded-lg transition-colors"
                title="Open directly in browser"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 rounded-lg transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Page Content / Clean Reader View */}
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-zinc-950 font-sans">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-20">
                <RefreshCw className="w-6 h-6 text-zinc-400 animate-spin mb-3" />
                <p className="text-xs text-zinc-400">Loading clean page content...</p>
              </div>
            ) : errorMsg ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-20 max-w-md mx-auto">
                <AlertCircle className="w-8 h-8 text-zinc-400 mb-2" />
                <h4 className="text-sm font-semibold text-zinc-200 mb-1">Unable to Load Site</h4>
                <p className="text-xs text-zinc-400 mb-4">{errorMsg}</p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 font-medium transition-colors"
                >
                  Open Directly
                </a>
              </div>
            ) : (
              <div className="max-w-2xl mx-auto space-y-6">
                {title && (
                  <div className="border-b border-zinc-800 pb-4">
                    <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight leading-snug">
                      {title}
                    </h1>
                    <div className="flex items-center gap-2 mt-2 text-[11px] text-zinc-500 font-mono truncate">
                      <span>{currentUrl}</span>
                    </div>
                  </div>
                )}

                <div className="text-xs sm:text-sm text-zinc-300 leading-relaxed whitespace-pre-line space-y-4">
                  {cleanText}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
