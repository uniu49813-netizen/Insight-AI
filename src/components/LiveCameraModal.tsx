import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, 
  X, 
  SwitchCamera, 
  Download, 
  Send, 
  RefreshCw, 
  Monitor, 
  FlipHorizontal, 
  AlertCircle,
  CheckCircle2,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { cn } from '../lib/utils';
import { AttachedFile } from './ChatInputBox';

interface LiveCameraModalProps {
  isOpen: boolean;
  initialMode?: 'camera' | 'screen';
  onClose: () => void;
  onAttachToChat: (file: AttachedFile) => void;
}

export const LiveCameraModal: React.FC<LiveCameraModalProps> = ({
  isOpen,
  initialMode = 'camera',
  onClose,
  onAttachToChat
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'screen'>(initialMode);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isMirrored, setIsMirrored] = useState(true);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [statusNotification, setStatusNotification] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Stop current active media stream tracks
  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch (e) {}
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  }, []);

  // Start Camera Stream
  const startCamera = useCallback(async (facing: 'user' | 'environment' = facingMode) => {
    stopStream();
    setErrorMsg(null);
    setCapturedPhoto(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Your browser doesn't support webcam media access.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setIsStreaming(true);
    } catch (err: any) {
      console.warn("Camera access error:", err);
      let message = "Unable to access camera.";
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        message = "Camera permission was denied. Please allow camera access in your browser address bar.";
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        message = "No camera hardware detected on this device.";
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        message = "Camera is currently in use by another application or tab.";
      }
      setErrorMsg(message);
      setIsStreaming(false);
    }
  }, [facingMode, stopStream]);

  // Start Screen Share Stream
  const startScreenShare = useCallback(async () => {
    stopStream();
    setErrorMsg(null);
    setCapturedPhoto(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error("Screen sharing is not supported by your current browser.");
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      setIsStreaming(true);

      // Listen for stream stop from browser chrome UI
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopStream();
        };
      }
    } catch (err: any) {
      console.warn("Screen share error:", err);
      if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') {
        setErrorMsg(err.message || "Failed to start screen capture.");
      }
      setIsStreaming(false);
    }
  }, [stopStream]);

  // Sync mode changes or opening
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialMode);
      if (initialMode === 'camera') {
        startCamera(facingMode);
      } else {
        startScreenShare();
      }
    } else {
      stopStream();
      setCapturedPhoto(null);
      setErrorMsg(null);
    }

    return () => {
      stopStream();
    };
  }, [isOpen, initialMode]);

  // Switch between camera and screen share tabs
  const handleSwitchTab = (tab: 'camera' | 'screen') => {
    setActiveTab(tab);
    setCapturedPhoto(null);
    if (tab === 'camera') {
      startCamera(facingMode);
    } else {
      startScreenShare();
    }
  };

  // Switch camera facing mode
  const handleToggleFacingMode = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (nextFacing === 'environment') {
      setIsMirrored(false);
    } else {
      setIsMirrored(true);
    }
    startCamera(nextFacing);
  };

  // Capture Snapshot
  const handleCapture = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    // Trigger flash animation
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 200);

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (activeTab === 'camera' && isMirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedPhoto(dataUrl);
  };

  // Attach captured photo to chat input
  const handleAttach = () => {
    if (!capturedPhoto) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = activeTab === 'camera' ? `camera-capture-${timestamp}.jpg` : `screen-capture-${timestamp}.jpg`;
    
    // Estimate size
    const byteString = atob(capturedPhoto.split(',')[1] || '');
    const size = byteString.length;

    onAttachToChat({
      id: `capture-${Date.now()}`,
      name: fileName,
      size,
      type: 'image/jpeg',
      dataUrl: capturedPhoto
    });

    setStatusNotification("Photo attached to chat prompt!");
    setTimeout(() => setStatusNotification(null), 2500);
    onClose();
  };

  // Download photo to local disk
  const handleDownload = () => {
    if (!capturedPhoto) return;
    const link = document.createElement('a');
    link.href = capturedPhoto;
    link.download = `insight-${activeTab}-snapshot-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusNotification("Saved photo to your device!");
    setTimeout(() => setStatusNotification(null), 2500);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={cn(
            "relative w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-zinc-100 transition-all duration-300",
            isFullscreen ? "fixed inset-2 max-w-none h-[calc(100vh-16px)]" : "max-h-[88vh]"
          )}
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800/80 bg-zinc-900/60">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 p-1 bg-zinc-900 rounded-xl border border-zinc-800">
                <button
                  onClick={() => handleSwitchTab('camera')}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                    activeTab === 'camera' 
                      ? "bg-zinc-800 text-zinc-100 shadow-xs" 
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  <Camera className="w-3.5 h-3.5 text-rose-400" />
                  <span>Live Camera</span>
                </button>
                <button
                  onClick={() => handleSwitchTab('screen')}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                    activeTab === 'screen' 
                      ? "bg-zinc-800 text-zinc-100 shadow-xs" 
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  <Monitor className="w-3.5 h-3.5 text-sky-400" />
                  <span>Screen Share</span>
                </button>
              </div>

              {isStreaming && !capturedPhoto && (
                <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-500/10 border border-rose-500/20 text-[10px] font-semibold text-rose-400">
                  <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span>LIVE FEED</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 transition-colors cursor-pointer"
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Video / Snapshot Display Area */}
          <div className="relative flex-1 min-h-[320px] max-h-[560px] bg-black flex items-center justify-center overflow-hidden">
            {/* Flash Effect on Capture */}
            {isFlashing && (
              <div className="absolute inset-0 bg-white z-20 pointer-events-none animate-out fade-out duration-200" />
            )}

            {/* Notification Toast */}
            {statusNotification && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-xs font-medium text-emerald-400 flex items-center gap-2 shadow-lg backdrop-blur-md">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{statusNotification}</span>
              </div>
            )}

            {/* Error Overlay */}
            {errorMsg ? (
              <div className="flex flex-col items-center justify-center p-6 text-center max-w-md">
                <AlertCircle className="w-10 h-10 text-amber-500 mb-3" />
                <h3 className="text-sm font-semibold text-zinc-200 mb-1.5">Camera Access Needed</h3>
                <p className="text-xs text-zinc-400 leading-relaxed mb-4">{errorMsg}</p>
                <button
                  onClick={() => activeTab === 'camera' ? startCamera(facingMode) : startScreenShare()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition-colors cursor-pointer border border-zinc-700"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              </div>
            ) : capturedPhoto ? (
              /* Captured Snapshot Preview */
              <div className="relative w-full h-full flex items-center justify-center bg-black">
                <img 
                  src={capturedPhoto} 
                  alt="Captured snapshot" 
                  className="w-full h-full max-h-[540px] object-contain"
                />
                <div className="absolute top-3 right-3 px-2 py-1 rounded-md bg-black/60 border border-zinc-700/80 backdrop-blur-md text-[10px] text-zinc-300 font-mono">
                  SNAPSHOT READY
                </div>
              </div>
            ) : (
              /* Live Stream Video Element */
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "w-full h-full max-h-[540px] object-contain",
                  activeTab === 'camera' && isMirrored && "scale-x-[-1]"
                )}
              />
            )}
          </div>

          {/* Action Footer Toolbar */}
          <div className="p-3.5 border-t border-zinc-800/80 bg-zinc-950 flex flex-wrap items-center justify-between gap-2">
            {/* Left Controls: Flip, Mirror, Switch */}
            <div className="flex items-center gap-1.5">
              {activeTab === 'camera' && !capturedPhoto && (
                <>
                  <button
                    onClick={() => setIsMirrored(!isMirrored)}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer",
                      isMirrored 
                        ? "bg-zinc-800 border-zinc-700 text-zinc-100" 
                        : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                    )}
                    title="Toggle Mirror Flip"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Mirror</span>
                  </button>

                  <button
                    onClick={handleToggleFacingMode}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                    title="Switch Camera (Front / Back)"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{facingMode === 'user' ? 'Front' : 'Back'}</span>
                  </button>
                </>
              )}

              {capturedPhoto && (
                <button
                  onClick={() => setCapturedPhoto(null)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100 text-xs font-medium transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retake</span>
                </button>
              )}
            </div>

            {/* Center / Right Action Buttons */}
            <div className="flex items-center gap-2">
              {!capturedPhoto ? (
                /* Capture Snapshot Button */
                <button
                  onClick={handleCapture}
                  disabled={!isStreaming || !!errorMsg}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-semibold transition-all shadow-lg shadow-rose-950/40 cursor-pointer active:scale-95"
                >
                  <Camera className="w-4 h-4" />
                  <span>Take Photo</span>
                </button>
              ) : (
                /* Use Snapshot Options */
                <>
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                    title="Download Photo"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    onClick={handleAttach}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-all shadow-lg shadow-sky-950/40 cursor-pointer active:scale-95"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Attach to Chat</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
