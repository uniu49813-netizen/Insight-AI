import React, { useState, useEffect } from 'react';
import { 
  Key, 
  Check, 
  AlertTriangle, 
  Eye, 
  EyeOff, 
  ExternalLink, 
  Trash2, 
  ShieldCheck, 
  Sparkles, 
  Zap, 
  Cpu, 
  Brain, 
  RefreshCw, 
  X,
  CheckCircle2
} from 'lucide-react';
import { UserApiKeys } from '../types';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKeys: UserApiKeys;
  onSaveKeys: (keys: UserApiKeys) => void;
}

type ProviderId = 'gemini' | 'groq' | 'deepseek' | 'kimi';

interface ProviderConfig {
  id: ProviderId;
  name: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  description: string;
  getKeyUrl: string;
  getKeyLabel: string;
  placeholder: string;
}

const PROVIDERS: ProviderConfig[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Recommended',
    icon: Sparkles,
    accentColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    description: 'Powers Gemini 3.8 Flash, Gemini Flash Latest, Imagen 3 image generation, and live Google Search grounding.',
    getKeyUrl: 'https://aistudio.google.com/app/apikey',
    getKeyLabel: 'Get Free Gemini Key (Google AI Studio)',
    placeholder: 'AIzaSy...'
  },
  {
    id: 'groq',
    name: 'Groq Cloud',
    badge: 'Ultra Fast',
    icon: Zap,
    accentColor: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    description: 'Powers ultra-low latency LPU inference for LLaMA 3.3, compound reasoning, and lightning-fast chat.',
    getKeyUrl: 'https://console.groq.com/keys',
    getKeyLabel: 'Get Groq API Key',
    placeholder: 'gsk_...'
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    badge: 'Reasoning',
    icon: Cpu,
    accentColor: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    description: 'Powers DeepSeek V3 and reasoning models with high coding and analytical capabilities.',
    getKeyUrl: 'https://platform.deepseek.com/api_keys',
    getKeyLabel: 'Get DeepSeek API Key',
    placeholder: 'sk-...'
  },
  {
    id: 'kimi',
    name: 'Kimi (Moonshot)',
    badge: 'Long Context',
    icon: Brain,
    accentColor: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
    description: 'Powers Moonshot AI with large context windows and nuanced conversational understanding.',
    getKeyUrl: 'https://platform.moonshot.cn/console/api-keys',
    getKeyLabel: 'Get Moonshot API Key',
    placeholder: 'sk-...'
  }
];

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  isOpen,
  onClose,
  apiKeys,
  onSaveKeys
}) => {
  const [localKeys, setLocalKeys] = useState<UserApiKeys>(apiKeys);
  const [showKeys, setShowKeys] = useState<Record<ProviderId, boolean>>({
    gemini: false,
    groq: false,
    deepseek: false,
    kimi: false
  });
  const [testingStatus, setTestingStatus] = useState<Record<ProviderId, { status: 'idle' | 'testing' | 'valid' | 'invalid'; message?: string }>>({
    gemini: { status: 'idle' },
    groq: { status: 'idle' },
    deepseek: { status: 'idle' },
    kimi: { status: 'idle' }
  });
  const [activeTab, setActiveTab] = useState<ProviderId>('gemini');
  const [saveToast, setSaveToast] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLocalKeys(apiKeys);
      setTestingStatus({
        gemini: { status: 'idle' },
        groq: { status: 'idle' },
        deepseek: { status: 'idle' },
        kimi: { status: 'idle' }
      });
      setSaveToast(false);
    }
  }, [isOpen, apiKeys]);

  if (!isOpen) return null;

  const handleKeyChange = (provider: ProviderId, value: string) => {
    setLocalKeys(prev => ({
      ...prev,
      [provider]: value.trim()
    }));
    // Reset testing status on change
    setTestingStatus(prev => ({
      ...prev,
      [provider]: { status: 'idle' }
    }));
  };

  const handleTestKey = async (provider: ProviderId) => {
    const key = localKeys[provider]?.trim();
    if (!key) {
      setTestingStatus(prev => ({
        ...prev,
        [provider]: { status: 'invalid', message: 'Please enter an API key first' }
      }));
      return;
    }

    setTestingStatus(prev => ({
      ...prev,
      [provider]: { status: 'testing' }
    }));

    try {
      const res = await fetch('/api/validate-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: key })
      });

      const data = await res.json();
      if (res.ok && data.valid) {
        setTestingStatus(prev => ({
          ...prev,
          [provider]: { status: 'valid', message: data.message || 'Key verified and active!' }
        }));
      } else {
        setTestingStatus(prev => ({
          ...prev,
          [provider]: { status: 'invalid', message: data.error || 'Key was rejected by provider' }
        }));
      }
    } catch (err: any) {
      setTestingStatus(prev => ({
        ...prev,
        [provider]: { status: 'invalid', message: err.message || 'Network error verifying key' }
      }));
    }
  };

  const handleSave = () => {
    onSaveKeys(localKeys);
    setSaveToast(true);
    setTimeout(() => {
      setSaveToast(false);
      onClose();
    }, 800);
  };

  const handleClearKey = (provider: ProviderId) => {
    setLocalKeys(prev => ({
      ...prev,
      [provider]: ''
    }));
    setTestingStatus(prev => ({
      ...prev,
      [provider]: { status: 'idle' }
    }));
  };

  const handleClearAll = () => {
    const emptyKeys: UserApiKeys = {
      gemini: '',
      groq: '',
      deepseek: '',
      kimi: ''
    };
    setLocalKeys(emptyKeys);
    onSaveKeys(emptyKeys);
    setTestingStatus({
      gemini: { status: 'idle' },
      groq: { status: 'idle' },
      deepseek: { status: 'idle' },
      kimi: { status: 'idle' }
    });
  };

  const customKeyCount = Object.values(localKeys).filter(k => !!k && k.trim().length > 0).length;
  const currentProvider = PROVIDERS.find(p => p.id === activeTab) || PROVIDERS[0];
  const currentKeyValue = localKeys[activeTab] || '';
  const isCurrentKeyVisible = showKeys[activeTab];
  const currentTest = testingStatus[activeTab];

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800/80 bg-zinc-900/90">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-100">Custom API Keys (BYOK)</h2>
                {customKeyCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {customKeyCount} Active
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Bring Your Own Key to use your own personal quotas and models
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
          {/* Provider Sidebar Tabs */}
          <div className="w-full md:w-56 p-3 border-b md:border-b-0 md:border-r border-zinc-800/80 bg-zinc-950/40 flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible shrink-0">
            {PROVIDERS.map(p => {
              const Icon = p.icon;
              const hasKey = !!localKeys[p.id]?.trim();
              const isSelected = activeTab === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveTab(p.id)}
                  className={`flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left whitespace-nowrap ${
                    isSelected 
                      ? 'bg-zinc-800 text-zinc-100 shadow-xs' 
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{p.name}</span>
                  </div>
                  {hasKey ? (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="Custom key configured" />
                  ) : (
                    <span className="text-[10px] text-zinc-600 hidden md:inline">Default</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Provider Content */}
          <div className="flex-1 p-6 overflow-y-auto space-y-5">
            {/* Header info */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">{currentProvider.name}</h3>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border ${currentProvider.accentColor}`}>
                    {currentProvider.badge}
                  </span>
                </div>
                <a
                  href={currentProvider.getKeyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 hover:underline transition-colors"
                >
                  <span>{currentProvider.getKeyLabel}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {currentProvider.description}
              </p>
            </div>

            {/* Input field */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                <span>API Key</span>
                {currentKeyValue ? (
                  <button
                    type="button"
                    onClick={() => handleClearKey(activeTab)}
                    className="text-[11px] text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    Clear this key
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">Currently using server default</span>
                )}
              </label>

              <div className="relative flex items-center">
                <input
                  type={isCurrentKeyVisible ? 'text' : 'password'}
                  value={currentKeyValue}
                  onChange={e => handleKeyChange(activeTab, e.target.value)}
                  placeholder={currentProvider.placeholder}
                  className="w-full pl-3 pr-20 py-2.5 bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 rounded-xl text-xs font-mono text-zinc-200 placeholder:text-zinc-600 outline-hidden transition-all"
                  spellCheck={false}
                  autoComplete="off"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowKeys(prev => ({ ...prev, [activeTab]: !prev[activeTab] }))}
                    className="p-1.5 text-zinc-500 hover:text-zinc-300 rounded-md transition-colors cursor-pointer"
                    title={isCurrentKeyVisible ? 'Hide Key' : 'Show Key'}
                  >
                    {isCurrentKeyVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Test & Verification Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleTestKey(activeTab)}
                disabled={!currentKeyValue || currentTest.status === 'testing'}
                className="flex items-center justify-center gap-2 px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed border border-zinc-700/60 rounded-xl text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              >
                {currentTest.status === 'testing' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    <span>Verifying with {currentProvider.name}...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Test & Verify Key</span>
                  </>
                )}
              </button>

              {/* Status message */}
              {currentTest.status === 'valid' && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-xl">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{currentTest.message || 'Key is valid and active'}</span>
                </div>
              )}

              {currentTest.status === 'invalid' && (
                <div className="flex items-center gap-1.5 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 px-3 py-1.5 rounded-xl">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{currentTest.message || 'Verification failed'}</span>
                </div>
              )}
            </div>

            {/* Privacy & Security Note */}
            <div className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl flex items-start gap-2.5 text-zinc-400 text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-medium text-zinc-200 block">Encrypted Browser Storage</span>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Your custom keys are stored exclusively in your browser's private <code className="text-zinc-300">localStorage</code>. When sending prompts, they are transmitted securely over TLS to your active container and never sent to unauthorized third-party trackers.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800/80 bg-zinc-900/95">
          <div>
            {customKeyCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Revert all to defaults</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              {saveToast ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Key className="w-3.5 h-3.5" />
                  <span>Save Custom Keys</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ApiKeyModal;
