import React, { useState, useMemo, useRef } from 'react';
import { 
  Copy, Check, Terminal, FileCode, Code2, Eye, Maximize2, 
  Minimize2, ExternalLink, RefreshCw, Monitor, Tablet, Smartphone, 
  Sun, Moon, Grid, Sparkles, X, Layers, FileText, StickyNote, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';
import { createGoogleDoc } from '../lib/workspace';
import { getAccessToken, googleSignIn, auth, db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';

interface CodeBlockProps {
  language?: string;
  code: string;
}

type ViewMode = 'code' | 'preview';
type DeviceMode = 'desktop' | 'tablet' | 'mobile';
type ThemeMode = 'dark' | 'light' | 'checker';

export const CodeBlock: React.FC<CodeBlockProps> = ({ language = '', code }) => {
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('code');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('desktop');
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Google Workspace Export States
  const [isExportingDoc, setIsExportingDoc] = useState(false);
  const [isSavingKeep, setIsSavingKeep] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Normalize language display
  const rawLang = language.replace(/^language-/, '').trim();
  const displayLang = rawLang ? rawLang.toUpperCase() : 'CODE';

  const cleanCode = code.replace(/\n$/, '');
  const lines = cleanCode.split('\n');

  // Intelligent detection for interactive HTML / SVG / Markup previews
  const previewType = useMemo<'html' | 'svg' | null>(() => {
    const l = rawLang.toLowerCase();
    const trimmed = cleanCode.trim();

    if (l === 'svg' || trimmed.startsWith('<svg') || (trimmed.includes('<svg') && trimmed.includes('</svg>'))) {
      return 'svg';
    }

    if (
      ['html', 'htm', 'xml'].includes(l) ||
      trimmed.startsWith('<!DOCTYPE html>') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<head') ||
      trimmed.startsWith('<body')
    ) {
      return 'html';
    }

    // Check for substantial HTML tags within JSX / component blocks
    const hasHtmlTags = /<(?:div|main|section|article|header|footer|form|button|table|nav|ul|ol|canvas)[^>]*>[\s\S]*<\/(?:div|main|section|article|header|footer|form|button|table|nav|ul|ol|canvas)>/i.test(trimmed);
    if (hasHtmlTags && (['jsx', 'tsx', 'javascript', 'typescript'].includes(l) || !l)) {
      return 'html';
    }

    return null;
  }, [rawLang, cleanCode]);

  const isPreviewSupported = Boolean(previewType);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(cleanCode);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = cleanCode;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code to clipboard:', err);
    }
  };

  const handleExportCodeToDoc = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExportingDoc(true);
    setExportFeedback(null);
    try {
      let token = getAccessToken();
      if (!token) {
        const res = await googleSignIn(true);
        token = res?.accessToken || null;
      }
      if (!token) {
        setExportFeedback('Sign-in required');
        setTimeout(() => setExportFeedback(null), 3000);
        return;
      }

      const title = `${displayLang} Snippet - ${new Date().toLocaleDateString()}`;
      const doc = await createGoogleDoc(token, title, cleanCode);
      setExportFeedback('Exported to Docs!');
      setTimeout(() => setExportFeedback(null), 3500);

      if (doc.webViewLink) {
        window.open(doc.webViewLink, '_blank');
      }
    } catch (err: any) {
      console.error('Failed to export code snippet to Google Docs:', err);
      setExportFeedback(err?.message ? 'Export error' : 'Export failed');
      setTimeout(() => setExportFeedback(null), 3500);
    } finally {
      setIsExportingDoc(false);
    }
  };

  const handleSaveCodeToKeep = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSavingKeep(true);
    setExportFeedback(null);
    try {
      const user = auth.currentUser;
      const noteId = Date.now().toString();
      const title = `${displayLang} Code Snippet`;

      if (user) {
        await setDoc(doc(db, 'users', user.uid, 'keep_notes', noteId), {
          id: noteId,
          title,
          text: cleanCode,
          color: 'default',
          updatedAt: new Date().toISOString(),
          userId: user.uid
        });

        try {
          const key = `workspace_keep_notes_${user.uid}`;
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          localStorage.setItem(key, JSON.stringify([{
            id: noteId,
            title,
            text: cleanCode,
            color: 'default',
            updatedAt: new Date().toISOString()
          }, ...existing]));
        } catch (e) {}
      }

      setExportFeedback('Saved to Keep!');
      setTimeout(() => setExportFeedback(null), 3500);
    } catch (err) {
      console.error('Failed to save snippet to Keep:', err);
      setExportFeedback('Save error');
      setTimeout(() => setExportFeedback(null), 3500);
    } finally {
      setIsSavingKeep(false);
    }
  };

  const getLanguageIcon = () => {
    const l = rawLang.toLowerCase();
    if (['bash', 'sh', 'shell', 'zsh', 'terminal', 'cmd'].includes(l)) {
      return <Terminal className="w-3.5 h-3.5 text-amber-400" />;
    }
    if (previewType === 'svg') {
      return <Layers className="w-3.5 h-3.5 text-cyan-400" />;
    }
    if (['js', 'jsx', 'ts', 'tsx', 'javascript', 'typescript', 'py', 'python', 'json', 'sql', 'html', 'css'].includes(l)) {
      return <FileCode className="w-3.5 h-3.5 text-amber-400" />;
    }
    return <Code2 className="w-3.5 h-3.5 text-amber-400" />;
  };

  // Compile full sandbox HTML document with Tailwind CSS Play CDN and modern fonts
  const sandboxHtml = useMemo(() => {
    if (!isPreviewSupported) return '';

    if (previewType === 'svg') {
      return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: auto;
      background: transparent;
    }
    svg {
      max-width: 90%;
      max-height: 90%;
      height: auto;
      display: block;
      filter: drop-shadow(0 4px 12px rgba(0,0,0,0.15));
    }
  </style>
</head>
<body>
  ${cleanCode}
</body>
</html>`;
    }

    // HTML / Tailwind sandbox
    const isFullDoc = cleanCode.includes('<html') || cleanCode.includes('<!DOCTYPE');
    if (isFullDoc) {
      // Inject Tailwind CDN if not already included
      if (!cleanCode.includes('tailwindcss.com') && !cleanCode.includes('tailwind')) {
        return cleanCode.replace('<head>', '<head><script src="https://cdn.tailwindcss.com"></script>');
      }
      return cleanCode;
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      min-height: 100vh;
    }
  </style>
</head>
<body class="${themeMode === 'light' ? 'bg-white text-zinc-900' : 'bg-[#09090b] text-zinc-100'}">
  ${cleanCode}
</body>
</html>`;
  }, [cleanCode, previewType, isPreviewSupported, themeMode]);

  const handleOpenNewWindow = () => {
    try {
      const blob = new Blob([sandboxHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    } catch (e) {
      console.error('Failed to open preview in new window:', e);
    }
  };

  const getDeviceContainerClass = () => {
    switch (deviceMode) {
      case 'mobile':
        return 'max-w-[375px] my-4 rounded-3xl border-4 border-zinc-700 shadow-2xl overflow-hidden';
      case 'tablet':
        return 'max-w-[768px] my-4 rounded-2xl border-4 border-zinc-700 shadow-2xl overflow-hidden';
      case 'desktop':
      default:
        return 'w-full';
    }
  };

  const getThemeBackgroundClass = () => {
    switch (themeMode) {
      case 'light':
        return 'bg-white';
      case 'checker':
        return 'bg-[#18181b] [background-image:radial-gradient(#3f3f46_1px,transparent_1px)] [background-size:16px_16px]';
      case 'dark':
      default:
        return 'bg-[#09090b]';
    }
  };

  const renderSandbox = (heightClass = 'h-[380px]') => (
    <div className={cn("relative w-full flex flex-col items-center justify-center overflow-hidden transition-colors", getThemeBackgroundClass())}>
      {/* Sandbox Sub-Toolbar */}
      <div className="w-full flex items-center justify-between px-3 py-1.5 border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-xs select-none">
        {/* Device Mode Switcher */}
        <div className="flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800">
          <button
            type="button"
            onClick={() => setDeviceMode('desktop')}
            className={cn(
              "p-1 rounded text-xs transition-colors cursor-pointer",
              deviceMode === 'desktop' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
            )}
            title="Desktop View (100%)"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeviceMode('tablet')}
            className={cn(
              "p-1 rounded text-xs transition-colors cursor-pointer",
              deviceMode === 'tablet' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
            )}
            title="Tablet View (768px)"
          >
            <Tablet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeviceMode('mobile')}
            className={cn(
              "p-1 rounded text-xs transition-colors cursor-pointer",
              deviceMode === 'mobile' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
            )}
            title="Mobile View (375px)"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Theme & Utility Controls */}
        <div className="flex items-center gap-1.5">
          {/* Background Canvas Mode */}
          <div className="flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800">
            <button
              type="button"
              onClick={() => setThemeMode('dark')}
              className={cn(
                "p-1 rounded text-xs transition-colors cursor-pointer",
                themeMode === 'dark' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
              )}
              title="Dark Canvas"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setThemeMode('light')}
              className={cn(
                "p-1 rounded text-xs transition-colors cursor-pointer",
                themeMode === 'light' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
              )}
              title="Light Canvas"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setThemeMode('checker')}
              className={cn(
                "p-1 rounded text-xs transition-colors cursor-pointer",
                themeMode === 'checker' ? "bg-zinc-800 text-white shadow-xs" : "text-zinc-400 hover:text-zinc-200"
              )}
              title="Checkerboard Grid"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Refresh Preview */}
          <button
            type="button"
            onClick={() => setRefreshKey(prev => prev + 1)}
            className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            title="Reload Preview"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          {/* Open in New Window */}
          <button
            type="button"
            onClick={handleOpenNewWindow}
            className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            title="Open in new window"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          {/* Maximize / Fullscreen Modal */}
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="p-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
            title="Open full sandbox"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Frame Container */}
      <div className={cn("w-full flex items-center justify-center p-2 transition-all", heightClass)}>
        <div className={cn("w-full h-full transition-all duration-200", getDeviceContainerClass())}>
          <iframe
            key={refreshKey}
            srcDoc={sandboxHtml}
            title="Artifact Preview Sandbox"
            sandbox="allow-scripts allow-modals allow-forms allow-same-origin"
            className="w-full h-full border-0 bg-transparent"
          />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="not-prose my-3.5 rounded-xl border border-white/15 bg-[#0a0d14] overflow-hidden shadow-2xl transition-all hover:border-white/25">
        {/* Code Header Bar */}
        <div className="flex items-center justify-between px-3.5 py-2 bg-white/[0.04] border-b border-white/10 select-none">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {getLanguageIcon()}
              <span className="text-[11px] font-mono font-semibold tracking-wider text-amber-200/90">
                {displayLang}
              </span>
              <span className="text-[10px] text-white/30 font-mono">
                {lines.length} {lines.length === 1 ? 'line' : 'lines'}
              </span>
            </div>

            {/* Segmented Code vs Preview Tabs */}
            {isPreviewSupported && (
              <div className="flex items-center bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setViewMode('code')}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer",
                    viewMode === 'code'
                      ? "bg-zinc-800 text-white font-semibold shadow-xs"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50"
                  )}
                >
                  <Code2 className="w-3 h-3" />
                  <span>Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('preview')}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer",
                    viewMode === 'preview'
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold shadow-xs"
                      : "text-amber-400/80 hover:text-amber-300 hover:bg-zinc-800/50"
                  )}
                >
                  <Sparkles className="w-3 h-3 text-amber-400 animate-pulse" />
                  <span>Live Preview</span>
                </button>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            {exportFeedback && (
              <span className="text-[10px] text-amber-300 font-medium px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                {exportFeedback}
              </span>
            )}

            {isPreviewSupported && viewMode === 'code' && (
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-colors cursor-pointer"
                title="Switch to interactive preview"
              >
                <Eye className="w-3 h-3" />
                <span>Preview</span>
              </button>
            )}

            {/* Export Code to Google Docs */}
            <button
              type="button"
              onClick={handleExportCodeToDoc}
              disabled={isExportingDoc}
              aria-label="Export snippet to Google Docs"
              title="Export snippet to Google Docs"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isExportingDoc ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-amber-300/90" />
              )}
              <span className="text-[11px] hidden sm:inline">Doc</span>
            </button>

            {/* Save Code to Google Keep */}
            <button
              type="button"
              onClick={handleSaveCodeToKeep}
              disabled={isSavingKeep}
              aria-label="Save snippet to Google Keep"
              title="Save snippet to Google Keep"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-white/70 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSavingKeep ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <StickyNote className="w-3.5 h-3.5 text-amber-300/90" />
              )}
              <span className="text-[11px] hidden sm:inline">Keep</span>
            </button>

            {/* Copy Code Button */}
            <button
              type="button"
              onClick={handleCopy}
              aria-label={copied ? "Code copied to clipboard" : "Copy code"}
              title={copied ? "Copied!" : "Copy code"}
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-all duration-200 cursor-pointer",
                copied
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm"
                  : "bg-white/5 hover:bg-white/15 text-white/80 hover:text-white border border-white/10 hover:border-white/20 active:scale-95"
              )}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 animate-in zoom-in-50 duration-200" />
                  <span className="text-[11px] text-emerald-300 font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-white/70 group-hover:text-white" />
                  <span className="text-[11px]">Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Content Body: Code or Live Sandbox */}
        {viewMode === 'preview' && isPreviewSupported ? (
          renderSandbox('h-[380px]')
        ) : (
          <div className="relative overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-zinc-100 bg-[#06080d]/80 selection:bg-amber-500/30 selection:text-amber-100">
            <pre className="!p-0 !m-0 !bg-transparent !border-0 font-mono text-zinc-100 whitespace-pre">
              <code className="!p-0 !m-0 !bg-transparent !text-inherit font-mono block">
                {cleanCode}
              </code>
            </pre>
          </div>
        )}
      </div>

      {/* Fullscreen Modal Sandbox */}
      <AnimatePresence>
        {isFullscreen && (
          <div className="fixed inset-0 z-[999999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-6xl h-[92vh] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-900/90 select-none">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                      <span>Artifact Preview Sandbox</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                        {displayLang}
                      </span>
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Live interactive runtime environment with Tailwind CSS & responsive emulation
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                    title="Close Fullscreen"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-hidden">
                {renderSandbox('h-full')}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

