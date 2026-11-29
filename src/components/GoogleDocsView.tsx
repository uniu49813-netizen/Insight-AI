import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Search,
  ExternalLink,
  RefreshCw,
  Clock,
  Eye,
  FileEdit,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  fetchGoogleDocsList,
  fetchGoogleDocContent,
  createGoogleDoc,
  GoogleDocItem
} from '../lib/workspace';

interface GoogleDocsViewProps {
  token: string | null;
  onOpenConfirm: (config: {
    title: string;
    description: string;
    confirmText: string;
    isDestructive: boolean;
    onConfirm: () => Promise<void>;
  }) => void;
  showToast: (msg: string, isErr?: boolean) => void;
  onSyncWorkspace?: () => void;
}

export function GoogleDocsView({ token, onOpenConfirm, showToast, onSyncWorkspace }: GoogleDocsViewProps) {
  const [docs, setDocs] = useState<GoogleDocItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Selected doc reader
  const [selectedDoc, setSelectedDoc] = useState<GoogleDocItem | null>(null);
  const [docContent, setDocContent] = useState<string>('');
  const [loadingContent, setLoadingContent] = useState(false);

  // New Doc creator
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const loadDocs = async (query = searchQuery) => {
    if (!token) return;
    setLoading(true);
    try {
      const list = await fetchGoogleDocsList(token, query);
      setDocs(list);
      setAuthError(null);
    } catch (err: any) {
      const msg = err.message || 'Error loading Google Docs';
      if (msg.toLowerCase().includes('scope') || msg.includes('401') || msg.includes('403') || msg.toLowerCase().includes('credential')) {
        setAuthError(msg);
      }
      showToast(msg, true);
    } finally {
      setLoading(false);
    }
  };

  const loadDocDetail = async (docItem: GoogleDocItem) => {
    if (!token) return;
    setSelectedDoc(docItem);
    setLoadingContent(true);
    setDocContent('');
    try {
      const data = await fetchGoogleDocContent(token, docItem.id);
      setDocContent(data.text || '(Empty document)');
    } catch (err: any) {
      setDocContent('Unable to preview content. Please open document directly in Google Docs.');
    } finally {
      setLoadingContent(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadDocs();
    }
  }, [token]);

  const handleCreateDocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    onOpenConfirm({
      title: 'Create Google Document',
      description: `Create a new Google Document named "${newTitle.trim()}" in your Google Drive?`,
      confirmText: 'Create Document',
      isDestructive: false,
      onConfirm: async () => {
        if (!token) return;
        setIsCreating(true);
        try {
          const created = await createGoogleDoc(token, newTitle.trim(), newContent.trim() || undefined);
          showToast(`Document "${created.title}" created successfully!`);
          setNewTitle('');
          setNewContent('');
          setIsNewDocOpen(false);
          loadDocs();
        } catch (err: any) {
          showToast(err.message || 'Failed to create Google Doc', true);
        } finally {
          setIsCreating(false);
        }
      }
    });
  };

  return (
    <div className="h-full flex flex-col md:flex-row gap-3">
      {/* Left List of Docs */}
      <div className="w-full md:w-1/2 flex flex-col space-y-2.5 h-full">
        {/* Search & Actions */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              placeholder="Search Docs..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && loadDocs(searchQuery)}
              className="w-full pl-8 pr-3 py-1.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-white/40 focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <button
            onClick={() => loadDocs(searchQuery)}
            disabled={loading}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white"
            title="Search Docs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-400' : ''}`} />
          </button>

          <button
            onClick={() => setIsNewDocOpen(prev => !prev)}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-medium shadow-sm transition-all whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Doc</span>
          </button>
        </div>

        {/* Auth / Scope Error Banner */}
        {authError && (
          <div className="flex items-center justify-between gap-3 p-3 bg-amber-500/15 border border-amber-500/30 rounded-xl text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Google Docs & Drive authorization required or expired.</span>
            </div>
            {onSyncWorkspace && (
              <button
                onClick={onSyncWorkspace}
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[11px] font-medium transition-colors shrink-0"
              >
                Re-sync Account
              </button>
            )}
          </div>
        )}

        {/* Create Modal/Drawer */}
        {isNewDocOpen && (
          <form
            onSubmit={handleCreateDocSubmit}
            className="p-3 bg-blue-950/20 border border-blue-500/30 rounded-2xl space-y-2 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-blue-200">Create New Google Doc</span>
              <button
                type="button"
                onClick={() => setIsNewDocOpen(false)}
                className="text-white/40 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="Document Title (e.g. Project Proposal)"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              className="w-full px-3 py-1.5 bg-black/50 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-500/50"
            />

            <textarea
              rows={3}
              placeholder="Initial text content (optional)..."
              value={newContent}
              onChange={e => setNewContent(e.target.value)}
              className="w-full px-3 py-1.5 bg-black/50 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-500/50 resize-none"
            />

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isCreating || !newTitle.trim()}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-all disabled:opacity-50"
              >
                {isCreating ? 'Creating...' : 'Create & Open'}
              </button>
            </div>
          </form>
        )}

        {/* Docs List */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-blue-400" />
              <span>Loading Google Docs...</span>
            </div>
          ) : docs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-white/40 text-xs gap-2 border border-dashed border-white/10 rounded-2xl">
              <FileText className="w-8 h-8 text-white/20" />
              <span>No Google Docs found. Click &quot;New Doc&quot; to create one.</span>
            </div>
          ) : (
            docs.map((item, idx) => (
              <div
                key={`${item.id || 'doc'}-${idx}`}
                onClick={() => loadDocDetail(item)}
                className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group ${
                  selectedDoc?.id === item.id
                    ? 'bg-blue-500/15 border-blue-500/30 text-blue-200'
                    : 'bg-white/5 hover:bg-white/[0.08] border-white/10 text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-blue-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <h4 className="text-xs font-medium truncate">{item.title}</h4>
                    {item.modifiedTime && (
                      <p className="text-[10px] text-white/40">
                        Modified {new Date(item.modifiedTime).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {item.webViewLink && (
                    <a
                      href={item.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
                      title="Open in Google Docs Web"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Right Preview Panel */}
      <div className="hidden md:flex flex-1 flex-col bg-white/[0.02] border border-white/10 rounded-2xl p-4 overflow-y-auto">
        {selectedDoc ? (
          <div className="h-full flex flex-col space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-white">{selectedDoc.title}</h3>
                <p className="text-[11px] text-white/50">Google Docs Document Preview</p>
              </div>

              {selectedDoc.webViewLink && (
                <a
                  href={selectedDoc.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-medium transition-colors"
                >
                  <span>Edit in Google Docs</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="flex-1 bg-black/30 border border-white/5 rounded-xl p-4 overflow-y-auto text-xs text-white/80 whitespace-pre-wrap font-sans leading-relaxed">
              {loadingContent ? (
                <div className="h-32 flex items-center justify-center text-white/40 gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
                  <span>Loading document contents...</span>
                </div>
              ) : (
                docContent
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-white/30 text-xs gap-2">
            <FileText className="w-8 h-8 text-white/20" />
            <span>Select a document on the left to preview its content</span>
          </div>
        )}
      </div>
    </div>
  );
}
