import React, { useState, useRef, useImperativeHandle, forwardRef, useEffect, useCallback } from 'react';
import { Send, Paperclip, FileText, X, Sparkles, Key, Camera } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../lib/utils';

export interface AttachedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
}

export interface ChatInputBoxHandle {
  setText: (text: string) => void;
  appendText: (text: string) => void;
  getText: () => string;
  focus: () => void;
  clear: () => void;
  openFilePicker: () => void;
  addFiles: (files: AttachedFile[]) => void;
}

interface ChatInputBoxProps {
  onSubmit: (promptText: string, attachedFiles: AttachedFile[]) => void;
  isQuotaReached?: boolean;
  isWallpaperMode?: boolean;
  speechError?: string | null;
  onDismissSpeechError?: () => void;
  onPreviewImage?: (url: string) => void;
  selectedModelName?: string;
  activeCustomKeyCount?: number;
  onOpenApiKeyModal?: () => void;
  onOpenCamera?: () => void;
}

export const ChatInputBox = forwardRef<ChatInputBoxHandle, ChatInputBoxProps>(({
  onSubmit,
  isQuotaReached = false,
  isWallpaperMode = true,
  speechError = null,
  onDismissSpeechError,
  onPreviewImage,
  selectedModelName = 'Gemini 3.8 Flash',
  activeCustomKeyCount = 0,
  onOpenApiKeyModal,
  onOpenCamera
}, ref) => {
  const [text, setText] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef(text);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 200)}px`;
    }
  }, []);

  useImperativeHandle(ref, () => ({
    setText: (newText: string) => {
      setText(newText);
      textRef.current = newText;
      requestAnimationFrame(adjustHeight);
    },
    appendText: (addition: string) => {
      setText(prev => {
        const updated = prev ? `${prev} ${addition}` : addition;
        textRef.current = updated;
        return updated;
      });
      requestAnimationFrame(adjustHeight);
    },
    getText: () => textRef.current,
    focus: () => {
      textareaRef.current?.focus();
    },
    clear: () => {
      setText('');
      textRef.current = '';
      setAttachedFiles([]);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    },
    openFilePicker: () => {
      fileInputRef.current?.click();
    },
    addFiles: (files: AttachedFile[]) => {
      setAttachedFiles(prev => [...prev, ...files]);
    }
  }), [adjustHeight]);

  const fileToDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const filesArray = Array.from(e.dataTransfer.files);
      const newFiles = await Promise.all(
        filesArray.map(async (file) => {
          const id = `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
          try {
            const dataUrl = await fileToDataUrl(file);
            return {
              id,
              name: file.name,
              size: file.size,
              type: file.type,
              dataUrl
            };
          } catch (err) {
            console.error("Error reading dropped file:", err);
            return {
              id,
              name: file.name,
              size: file.size,
              type: file.type
            };
          }
        })
      );
      setAttachedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      const newFiles = await Promise.all(
        filesArray.map(async (file) => {
          const id = `${file.name}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
          try {
            const dataUrl = await fileToDataUrl(file);
            return {
              id,
              name: file.name,
              size: file.size,
              type: file.type,
              dataUrl
            };
          } catch (err) {
            console.error("Error reading file:", err);
            return {
              id,
              name: file.name,
              size: file.size,
              type: file.type
            };
          }
        })
      );
      setAttachedFiles(prev => [...prev, ...newFiles]);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          try {
            const dataUrl = await fileToDataUrl(file);
            const id = `pasted-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
            const filename = `Pasted_Image_${new Date().toISOString().slice(0, 10)}_${Date.now().toString().slice(-4)}.png`;
            setAttachedFiles(prev => [...prev, {
              id,
              name: filename,
              size: file.size,
              type: file.type || 'image/png',
              dataUrl
            }]);
          } catch (err) {
            console.error("Failed to paste image:", err);
          }
        }
      }
    }
  };

  const handleRemoveFile = (id: string) => {
    setAttachedFiles(prev => {
      const found = prev.find(f => f.id === id);
      if (found?.dataUrl) {
        URL.revokeObjectURL(found.dataUrl);
      }
      return prev.filter(f => f.id !== id);
    });
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    textRef.current = val;
    adjustHeight();
  };

  const submitForm = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && attachedFiles.length === 0) return;
    if (isQuotaReached) return;

    const filesToSend = [...attachedFiles];
    setText('');
    textRef.current = '';
    setAttachedFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    onSubmit(trimmed, filesToSend);
  };

  const hasContent = text.trim().length > 0 || attachedFiles.length > 0;

  return (
    <div className="w-full">
      <form
        onSubmit={submitForm}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative z-10 flex flex-col rounded-2xl transition-all duration-300 shadow-xl overflow-hidden backdrop-blur-xl",
          isWallpaperMode
            ? "liquid-glass-input focus-within:border-white/40 focus-within:ring-1 focus-within:ring-white/20"
            : "bg-zinc-900/95 border border-zinc-800 focus-within:border-zinc-600 focus-within:ring-1 focus-within:ring-zinc-600",
          isQuotaReached && "border-amber-500/30"
        )}
      >
        {/* Hidden file input for uploading images and documents */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*,.pdf,.txt,.csv"
          multiple
          className="hidden"
        />

        {/* Drag and drop overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-30 bg-zinc-950/95 border-2 border-dashed border-emerald-500 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-emerald-400 backdrop-blur-xs pointer-events-none">
            <Sparkles className="w-6 h-6 animate-pulse text-emerald-400" />
            <span className="text-xs font-semibold">Drop image here for Gemini Recognition</span>
            <span className="text-[10px] text-zinc-400">Supports PNG, JPG, WEBP, GIF, and Documents</span>
          </div>
        )}

        {speechError && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute -top-12 left-6 right-6 bg-zinc-900 border border-red-500/50 text-red-400 text-xs px-3.5 py-2 rounded-xl shadow-md flex items-center justify-between z-10"
          >
            <span className="font-medium truncate">{speechError}</span>
            {onDismissSpeechError && (
              <button 
                type="button" 
                onClick={onDismissSpeechError} 
                className="hover:text-red-300 font-bold ml-2 text-sm p-1 rounded-md hover:bg-zinc-800 transition-colors"
              >
                ×
              </button>
            )}
          </motion.div>
        )}

        {/* Attached files preview strip for Gemini Vision */}
        {attachedFiles.length > 0 && (
          <div className="px-3.5 pt-3 pb-2 border-b border-zinc-800/80 flex flex-col gap-2 bg-zinc-900/60">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Gemini Image Recognition Ready</span>
              </div>
              <span className="text-[10px] text-zinc-500">
                {attachedFiles.length} {attachedFiles.length === 1 ? 'attachment' : 'attachments'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 items-center">
              {attachedFiles.map((file) => (
                <div 
                  key={file.id} 
                  className="group relative flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl bg-zinc-800/90 border border-zinc-700/80 text-xs text-zinc-200 shadow-xs"
                >
                  {file.dataUrl && file.type.startsWith('image/') ? (
                    <img 
                      src={file.dataUrl} 
                      alt={file.name} 
                      className="w-8 h-8 rounded-lg object-cover cursor-pointer border border-zinc-700/80 hover:opacity-90 transition-opacity"
                      onClick={() => onPreviewImage && file.dataUrl && onPreviewImage(file.dataUrl)}
                      title="Click to zoom"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-zinc-700/60 flex items-center justify-center text-zinc-400">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}
                  <div className="flex flex-col min-w-0 max-w-[130px]">
                    <span className="font-medium truncate text-[11px] text-zinc-200" title={file.name}>
                      {file.name}
                    </span>
                    <span className="text-[9px] text-zinc-400">
                      {file.size > 1024 * 1024 
                        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` 
                        : `${(file.size / 1024).toFixed(0)} KB`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(file.id)}
                    className="ml-1 p-1 rounded-md text-zinc-400 hover:text-red-400 hover:bg-zinc-700/50 transition-colors cursor-pointer"
                    title="Remove attachment"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Quick action chips for Gemini Image Recognition */}
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  const prompt = "Recognize and describe everything in this image in detail";
                  setText(prompt);
                  textRef.current = prompt;
                  adjustHeight();
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg text-[10.5px] font-medium bg-zinc-800/90 hover:bg-zinc-700/90 text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 border border-zinc-700/60 shadow-xs"
              >
                <span>🔍 Describe & Recognize</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const prompt = "Extract and transcribe all text from this image (OCR)";
                  setText(prompt);
                  textRef.current = prompt;
                  adjustHeight();
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg text-[10.5px] font-medium bg-zinc-800/90 hover:bg-zinc-700/90 text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 border border-zinc-700/60 shadow-xs"
              >
                <span>📝 Read Text (OCR)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const prompt = "Explain this image, solve any problems or questions shown, and give key insights";
                  setText(prompt);
                  textRef.current = prompt;
                  adjustHeight();
                  textareaRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg text-[10.5px] font-medium bg-zinc-800/90 hover:bg-zinc-700/90 text-zinc-300 hover:text-white transition-colors cursor-pointer flex items-center gap-1 border border-zinc-700/60 shadow-xs"
              >
                <span>💡 Explain & Solve</span>
              </button>
            </div>
          </div>
        )}

        {/* Input Control Row */}
        <div className="relative flex items-end w-full px-2 py-1.5 gap-1.5">
          <div className="flex items-center shrink-0 pb-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isQuotaReached}
              className="p-2 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800/80 rounded-xl transition-colors cursor-pointer disabled:opacity-30"
              title="Attach files or documents from your device"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            {onOpenCamera && (
              <button
                type="button"
                onClick={onOpenCamera}
                disabled={isQuotaReached}
                className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800/80 rounded-xl transition-colors cursor-pointer disabled:opacity-30"
                title="Open live camera to capture a photo"
              >
                <Camera className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="relative flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={handleTextChange}
              onPaste={handlePaste}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (hasContent && !isQuotaReached) {
                    submitForm();
                  }
                }
              }}
              disabled={isQuotaReached}
              placeholder={
                isQuotaReached 
                  ? "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want"
                  : (attachedFiles.length > 0 
                      ? "Ask anything about this image or choose a prompt..." 
                      : "Message the assistant or attach an image...")
              }
              className={cn(
                "w-full bg-transparent pl-1 pr-3 py-2 text-sm outline-none text-zinc-100 placeholder-zinc-500 chat-input-field resize-none block leading-relaxed max-h-[200px] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-700",
                isQuotaReached && "opacity-60 cursor-not-allowed placeholder-amber-200/80 text-amber-200"
              )}
            />
          </div>

          <div className="flex items-center shrink-0 pb-1 z-10">
            <button
              id="sendBtn"
              type="submit"
              disabled={!hasContent || isQuotaReached}
              className="liquid-send-btn flex items-center justify-center p-2 rounded-xl disabled:opacity-30 disabled:pointer-events-none cursor-pointer group"
              title="Send message (Enter)"
            >
              <span className="shine" />
              <span className="btn-text">
                <Send className="w-4 h-4 text-white group-hover:text-cyan-200 transition-colors" />
              </span>
            </button>
          </div>
        </div>
      </form>

      <div className="text-center mt-2 flex items-center justify-center gap-2">
        <span className="text-[11px] text-zinc-500 font-medium">
          {selectedModelName} • Press Enter to send, Shift+Enter for new line
        </span>
        {activeCustomKeyCount > 0 && onOpenApiKeyModal && (
          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors cursor-pointer"
            title="Using your custom API key"
          >
            <Key className="w-2.5 h-2.5" />
            <span>BYOK Active</span>
          </button>
        )}
      </div>
    </div>
  );
});

ChatInputBox.displayName = 'ChatInputBox';
