import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  Video,
  StickyNote,
  Search,
  Plus,
  Send,
  Trash2,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  FileText,
  X,
  User as UserIcon,
  LogOut,
  Sparkles,
  ArrowRight,
  VideoOff,
  Copy,
  Check,
  Pin,
  Tag,
  Palette,
  CheckSquare,
  Users
} from 'lucide-react';
import {
  getAccessToken,
  googleSignIn,
  syncWorkspace,
  onTokenChange,
  logoutGoogle,
  auth,
  db,
  handleFirestoreError,
  OperationType
} from '../lib/firebase';
import {
  fetchChatSpaces,
  fetchChatMessages,
  sendChatMessage,
  ChatSpaceItem,
  ChatMessageItem,
  createGoogleMeetSpace,
  GoogleMeetSpace,
  KeepNoteItem
} from '../lib/workspace';
import { GoogleTasksView } from './GoogleTasksView';
import { GoogleDocsView } from './GoogleDocsView';
import { GoogleContactsView } from './GoogleContactsView';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  query,
  orderBy
} from 'firebase/firestore';

export type WorkspaceTab = 'tasks' | 'docs' | 'contacts' | 'meet' | 'keep' | 'chat';

interface GoogleWorkspaceHubProps {
  onClose?: () => void;
  defaultTab?: WorkspaceTab;
}

const NOTE_COLORS = [
  { id: 'default', bg: 'bg-zinc-900', border: 'border-white/10', text: 'text-white' },
  { id: 'red', bg: 'bg-red-950/40', border: 'border-red-500/30', text: 'text-red-200' },
  { id: 'amber', bg: 'bg-amber-950/40', border: 'border-amber-500/30', text: 'text-amber-200' },
  { id: 'green', bg: 'bg-emerald-950/40', border: 'border-emerald-500/30', text: 'text-emerald-200' },
  { id: 'blue', bg: 'bg-blue-950/40', border: 'border-blue-500/30', text: 'text-blue-200' },
  { id: 'purple', bg: 'bg-purple-950/40', border: 'border-purple-500/30', text: 'text-purple-200' }
];

export function GoogleWorkspaceHub({ onClose, defaultTab = 'tasks' }: GoogleWorkspaceHubProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(defaultTab);
  const [token, setToken] = useState<string | null>(getAccessToken());
  const [currentUser, setCurrentUser] = useState(auth.currentUser);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Status & Notification
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Confirmation Modal State (MANDATORY for mutating Workspace operations)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    onConfirm: () => Promise<void>;
    isDestructive?: boolean;
  }>({
    isOpen: false,
    title: '',
    description: '',
    confirmText: 'Confirm',
    onConfirm: async () => {},
    isDestructive: false
  });

  // --- CHAT STATES ---
  const [spaces, setSpaces] = useState<ChatSpaceItem[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<ChatSpaceItem | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);

  // --- MEET STATES ---
  const [meetSpaces, setMeetSpaces] = useState<GoogleMeetSpace[]>([]);
  const [isCreatingMeet, setIsCreatingMeet] = useState(false);
  const [latestMeet, setLatestMeet] = useState<GoogleMeetSpace | null>(null);

  // --- KEEP / NOTES STATES ---
  const [keepNotes, setKeepNotes] = useState<KeepNoteItem[]>([]);
  const [loadingKeep, setLoadingKeep] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [noteColor, setNoteColor] = useState('default');
  const [noteSearch, setNoteSearch] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  // Auth and Token sync
  useEffect(() => {
    setToken(getAccessToken());
    setCurrentUser(auth.currentUser);

    const unsubToken = onTokenChange((newToken) => {
      setToken(newToken);
    });

    const unsubscribe = auth.onAuthStateChanged((u) => {
      setCurrentUser(u);
      setToken(getAccessToken());
    });

    return () => {
      unsubToken();
      unsubscribe();
    };
  }, []);

  // Show temporary toast
  const showToast = (msg: string, isErr = false) => {
    if (isErr) {
      setActionError(msg);
      setTimeout(() => setActionError(null), 4000);
    } else {
      setActionSuccess(msg);
      setTimeout(() => setActionSuccess(null), 4000);
    }
  };

  // Google Login & Workspace Sync Handler
  const handleGoogleLogin = async () => {
    setIsAuthenticating(true);
    setAuthError(null);
    try {
      const res = await syncWorkspace();
      if (res) {
        setToken(res.accessToken);
        setCurrentUser(res.user);
        showToast(`Workspace synced with ${res.user.email}`);
      }
    } catch (err: any) {
      const errStr = (
        String(err?.code || '') + ' ' + 
        String(err?.message || '') + ' ' + 
        String(err || '')
      ).toLowerCase();

      const isUserDismissed =
        errStr.includes('popup-closed-by-user') ||
        errStr.includes('cancelled-popup-request') ||
        errStr.includes('popup_closed_by_user') ||
        errStr.includes('popup-blocked') ||
        errStr.includes('popup_blocked');

      if (!isUserDismissed) {
        console.error('Sign in failed:', err);
        setAuthError(err?.message || 'Failed to sync with Google Workspace');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Google Logout Handler
  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setToken(null);
    setCurrentUser(null);
    setSpaces([]);
    showToast('Signed out of Google Workspace');
  };

  // --- CHAT ACTIONS ---
  const loadSpaces = async () => {
    if (!token) return;
    setLoadingSpaces(true);
    try {
      const data = await fetchChatSpaces(token);
      setSpaces(data);
      if (data.length > 0 && !selectedSpace) {
        setSelectedSpace(data[0]);
      }
    } catch (err: any) {
      showToast(err.message || 'Error loading Chat spaces', true);
    } finally {
      setLoadingSpaces(false);
    }
  };

  const loadMessages = async (spaceName: string) => {
    if (!token) return;
    setLoadingMessages(true);
    try {
      const data = await fetchChatMessages(token, spaceName);
      setChatMessages(data);
    } catch (err: any) {
      showToast(err.message || 'Error loading Chat messages', true);
    } finally {
      setLoadingMessages(false);
    }
  };

  const requestSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpace || !chatInput.trim()) return;

    const spaceLabel = selectedSpace.displayName || selectedSpace.name;
    const msgText = chatInput.trim();

    setConfirmModal({
      isOpen: true,
      title: 'Send Google Chat Message',
      description: `Post message to "${spaceLabel}":\n\n"${msgText}"`,
      confirmText: 'Send Message',
      isDestructive: false,
      onConfirm: async () => {
        if (!token || !selectedSpace) return;
        setIsSendingChat(true);
        try {
          await sendChatMessage(token, selectedSpace.name, msgText);
          showToast('Message posted to Google Chat!');
          setChatInput('');
          loadMessages(selectedSpace.name);
        } catch (err: any) {
          showToast(err.message || 'Failed to post message to Chat', true);
        } finally {
          setIsSendingChat(false);
        }
      }
    });
  };

  // --- MEET ACTIONS ---
  const handleCreateInstantMeet = async () => {
    if (!token) return;
    setIsCreatingMeet(true);
    try {
      const meet = await createGoogleMeetSpace(token);
      setLatestMeet(meet);
      setMeetSpaces(prev => [meet, ...prev.filter(m => m.meetingUri !== meet.meetingUri)]);
      showToast('Instant Google Meet room created!');
    } catch (err: any) {
      showToast(err.message || 'Failed to create Meet room', true);
    } finally {
      setIsCreatingMeet(false);
    }
  };

  const copyMeetLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    showToast('Meet link copied to clipboard!');
  };

  // --- KEEP / NOTES ACTIONS ---
  const loadKeepNotes = async () => {
    setLoadingKeep(true);
    try {
      // Fetch user's Keep notes from Firestore if authenticated
      if (currentUser?.uid) {
        const path = `users/${currentUser.uid}/keep_notes`;
        try {
          const snap = await getDocs(collection(db, path));
          const items: KeepNoteItem[] = [];
          snap.forEach(d => {
            items.push({ id: d.id, ...(d.data() as any) });
          });
          items.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
          setKeepNotes(items);
        } catch (err: any) {
          console.warn('Firestore keep notes unavailable, falling back to local:', err);
          const saved = localStorage.getItem('local_keep_notes');
          if (saved) {
            try { setKeepNotes(JSON.parse(saved)); } catch (e) {}
          }
        }
      } else {
        // Local state fallback
        const saved = localStorage.getItem('local_keep_notes');
        if (saved) {
          try { setKeepNotes(JSON.parse(saved)); } catch (e) {}
        }
      }
    } catch (err: any) {
      console.warn('Keep sync error:', err);
    } finally {
      setLoadingKeep(false);
    }
  };

  const handleSaveNote = async () => {
    if (!noteTitle.trim() && !noteText.trim()) return;

    setIsSavingNote(true);
    const newNote: KeepNoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: noteTitle.trim() || 'Untitled Note',
      text: noteText.trim(),
      color: noteColor,
      pinned: false,
      updatedAt: new Date().toISOString()
    };

    try {
      if (currentUser?.uid) {
        const path = `users/${currentUser.uid}/keep_notes`;
        try {
          await setDoc(doc(db, path, newNote.id), newNote);
        } catch (err: any) {
          console.warn('Failed to save to Firestore, saving locally:', err);
          const updated = [newNote, ...keepNotes];
          localStorage.setItem('local_keep_notes', JSON.stringify(updated));
        }
      } else {
        const updated = [newNote, ...keepNotes];
        localStorage.setItem('local_keep_notes', JSON.stringify(updated));
      }
      setKeepNotes(prev => [newNote, ...prev]);
      setNoteTitle('');
      setNoteText('');
      setNoteColor('default');
      showToast('Note saved to Google Keep collection!');
    } catch (err: any) {
      showToast('Failed to save note', true);
    } finally {
      setIsSavingNote(false);
    }
  };

  const togglePinNote = async (note: KeepNoteItem) => {
    const updatedNote = { ...note, pinned: !note.pinned, updatedAt: new Date().toISOString() };
    setKeepNotes(prev =>
      prev
        .map(n => (n.id === note.id ? updatedNote : n))
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    );

    if (currentUser?.uid) {
      try {
        await setDoc(doc(db, `users/${currentUser.uid}/keep_notes`, note.id), updatedNote);
      } catch (err: any) {
        console.warn('Failed to sync pinned status to Firestore:', err);
      }
    }
  };

  const requestDeleteNote = (note: KeepNoteItem) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Google Keep Note',
      description: `Are you sure you want to delete note "${note.title}"?`,
      confirmText: 'Delete Note',
      isDestructive: true,
      onConfirm: async () => {
        setKeepNotes(prev => prev.filter(n => n.id !== note.id));
        if (currentUser?.uid) {
          try {
            await deleteDoc(doc(db, `users/${currentUser.uid}/keep_notes`, note.id));
          } catch (err: any) {
            console.warn('Failed to delete note from Firestore:', err);
          }
        } else {
          const updated = keepNotes.filter(n => n.id !== note.id);
          localStorage.setItem('local_keep_notes', JSON.stringify(updated));
        }
        showToast('Note deleted');
      }
    });
  };

  // Load active tab data on switch
  useEffect(() => {
    if (!token) return;
    if (activeTab === 'chat') loadSpaces();
    if (activeTab === 'keep') loadKeepNotes();
  }, [activeTab, token]);

  useEffect(() => {
    if (token && selectedSpace) {
      loadMessages(selectedSpace.name);
    }
  }, [selectedSpace, token]);

  return (
    <div className="flex flex-col h-full bg-zinc-950 text-white rounded-3xl overflow-hidden select-none">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-zinc-900/60 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center shadow-inner">
            <Sparkles className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white tracking-wide flex items-center gap-2">
              Google Workspace Suite
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Live APIs
              </span>
            </h2>
            <p className="text-[11px] text-white/50">Tasks, Docs, Contacts, Meet, Keep & Chat</p>
          </div>
        </div>

        {/* User / Sign-In Status */}
        <div className="flex items-center gap-2.5">
          {token && currentUser ? (
            <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full pl-2.5 pr-2 py-1 text-xs">
              {currentUser.photoURL ? (
                <img src={currentUser.photoURL} alt="" className="w-5 h-5 rounded-full" />
              ) : (
                <UserIcon className="w-4 h-4 text-white/70" />
              )}
              <span className="text-white/80 max-w-[140px] truncate">{currentUser.email}</span>
              <button
                onClick={handleGoogleLogin}
                title="Refresh Workspace Sync"
                disabled={isAuthenticating}
                className="text-white/40 hover:text-cyan-400 transition-colors ml-1 p-0.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAuthenticating ? 'animate-spin text-cyan-400' : ''}`} />
              </button>
              <button
                onClick={handleGoogleLogout}
                title="Disconnect Workspace"
                className="text-white/40 hover:text-red-400 transition-colors p-0.5"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : currentUser ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/60 hidden sm:inline truncate max-w-[120px]">{currentUser.email}</span>
              <button
                onClick={handleGoogleLogin}
                disabled={isAuthenticating}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs font-medium transition-all shadow-md active:scale-95 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAuthenticating ? 'animate-spin' : ''}`} />
                <span>{isAuthenticating ? 'Syncing...' : 'Sync Workspace'}</span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleLogin}
              disabled={isAuthenticating}
              className="flex items-center gap-2 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs font-medium transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>{isAuthenticating ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Workspace Tabs Navigation */}
      <div className="flex items-center gap-1.5 px-5 py-2.5 bg-black/40 border-b border-white/10 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('tasks')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'tasks'
              ? 'bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <CheckSquare className="w-3.5 h-3.5 text-cyan-400" />
          <span>Tasks</span>
        </button>

        <button
          onClick={() => setActiveTab('docs')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'docs'
              ? 'bg-sky-600/30 text-sky-300 border border-sky-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-sky-400" />
          <span>Docs</span>
        </button>

        <button
          onClick={() => setActiveTab('contacts')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'contacts'
              ? 'bg-amber-600/30 text-amber-300 border border-amber-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <Users className="w-3.5 h-3.5 text-amber-400" />
          <span>Contacts</span>
        </button>

        <button
          onClick={() => setActiveTab('meet')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'meet'
              ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <Video className="w-3.5 h-3.5 text-emerald-400" />
          <span>Meet</span>
        </button>

        <button
          onClick={() => setActiveTab('keep')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'keep'
              ? 'bg-orange-600/30 text-orange-300 border border-orange-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <StickyNote className="w-3.5 h-3.5 text-orange-400" />
          <span>Keep</span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
            activeTab === 'chat'
              ? 'bg-teal-600/30 text-teal-300 border border-teal-500/40 shadow-sm'
              : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5 text-teal-400" />
          <span>Chat</span>
        </button>
      </div>

      {/* Feedback Toasts */}
      <AnimatePresence>
        {actionSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 mx-5 my-2 px-3.5 py-2 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{actionSuccess}</span>
          </motion.div>
        )}
        {actionError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 mx-5 my-2 px-3.5 py-2 bg-red-500/20 border border-red-500/30 text-red-300 rounded-xl text-xs"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{actionError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Tab Content */}
      <div className="flex-1 overflow-hidden p-4 sm:p-5">
        {!token ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-white/[0.02] border border-white/10 rounded-2xl">
            <div className="w-14 h-14 rounded-3xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-4">
              <Sparkles className="w-7 h-7 text-blue-400" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">
              {currentUser ? `Sync Google Account: ${currentUser.email}` : 'Connect Google Workspace'}
            </h3>
            <p className="text-xs text-white/60 max-w-md mb-6 leading-relaxed">
              {currentUser
                ? 'Your Google account is signed in. Authorize Google Workspace permissions to sync your live Google Tasks, Docs, Contacts, and Calendar events.'
                : 'Sign in with your Google account to access your Google Tasks, Docs, Contacts, Google Meet sessions, Keep notes, and Chat.'}
            </p>
            <button
              onClick={handleGoogleLogin}
              disabled={isAuthenticating}
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-500/25 transition-all hover:scale-105 active:scale-95"
            >
              <RefreshCw className={`w-4 h-4 ${isAuthenticating ? 'animate-spin' : ''}`} />
              <span>{isAuthenticating ? 'Authorizing Google...' : (currentUser ? 'Authorize & Sync Workspace' : 'Sign in with Google')}</span>
            </button>
            {authError && (
              <p className="text-xs text-red-400 mt-4 bg-red-500/10 px-4 py-2 rounded-xl border border-red-500/20">
                {authError}
              </p>
            )}
          </div>
        ) : (
          <div className="h-full">
            {/* 1. GOOGLE TASKS VIEW */}
            {activeTab === 'tasks' && (
              <GoogleTasksView
                token={token}
                onOpenConfirm={(config) => setConfirmModal({ ...config, isOpen: true })}
                showToast={showToast}
                onSyncWorkspace={handleGoogleLogin}
              />
            )}

            {/* 3. GOOGLE DOCS VIEW */}
            {activeTab === 'docs' && (
              <GoogleDocsView
                token={token}
                onOpenConfirm={(config) => setConfirmModal({ ...config, isOpen: true })}
                showToast={showToast}
                onSyncWorkspace={handleGoogleLogin}
              />
            )}

            {/* 4. GOOGLE CONTACTS VIEW */}
            {activeTab === 'contacts' && (
              <GoogleContactsView
                token={token}
                onOpenConfirm={(config) => setConfirmModal({ ...config, isOpen: true })}
                showToast={showToast}
                onSyncWorkspace={handleGoogleLogin}
              />
            )}

            {/* 5. GOOGLE MEET VIEW */}
            {activeTab === 'meet' && (
              <div className="h-full flex flex-col space-y-4">
                <div className="p-4 bg-emerald-950/30 border border-emerald-500/25 rounded-2xl flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Video className="w-5 h-5 text-emerald-400" />
                      <h3 className="text-xs font-semibold text-emerald-200">Instant Video Meetings</h3>
                    </div>
                    <p className="text-[11px] text-emerald-300/70">
                      Create secure, HD video meetings directly powered by Google Meet.
                    </p>
                  </div>

                  <button
                    onClick={handleCreateInstantMeet}
                    disabled={isCreatingMeet}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isCreatingMeet ? 'Creating Room...' : 'Start New Meeting'}</span>
                  </button>
                </div>

                {latestMeet && (
                  <div className="p-4 bg-zinc-900 border border-white/15 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-white/70">Active Room Created</span>
                      <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        {latestMeet.meetingCode || 'Live'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 bg-black/50 p-2 rounded-xl border border-white/10">
                      <span className="text-xs font-mono text-white/90 truncate flex-1 pl-1">
                        {latestMeet.meetingUri}
                      </span>
                      <button
                        onClick={() => copyMeetLink(latestMeet.meetingUri || '')}
                        className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white text-xs flex items-center gap-1 transition-colors"
                        title="Copy meeting link"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={latestMeet.meetingUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md transition-colors"
                      >
                        <Video className="w-4 h-4" />
                        <span>Join Meeting Now</span>
                      </a>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto space-y-2">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-medium text-white/60">Recent Meeting Sessions</span>
                  </div>

                  {meetSpaces.length === 0 && !latestMeet ? (
                    <div className="flex flex-col items-center justify-center h-36 text-white/40 text-xs gap-2 border border-dashed border-white/10 rounded-2xl">
                      <VideoOff className="w-6 h-6 text-white/20" />
                      <span>No meetings started yet. Click &quot;Start New Meeting&quot; above.</span>
                    </div>
                  ) : (
                    meetSpaces.map((m, idx) => (
                      <div
                        key={`meet-${m.meetingUri || 'space'}-${idx}`}
                        className="p-3 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Video className="w-4 h-4 text-emerald-400" />
                          <span className="font-mono text-white/80">{m.meetingUri}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => copyMeetLink(m.meetingUri || '')}
                            className="p-1 text-white/40 hover:text-white"
                            title="Copy link"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <a
                            href={m.meetingUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white rounded-lg text-[11px] font-medium"
                          >
                            Join
                          </a>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 3. GOOGLE KEEP VIEW */}
            {activeTab === 'keep' && (
              <div className="h-full flex flex-col space-y-3">
                {/* Note Creator Input */}
                <div className="p-3.5 bg-zinc-900 border border-white/15 rounded-2xl space-y-2.5 shadow-md">
                  <input
                    type="text"
                    placeholder="Title"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className="w-full bg-transparent text-xs font-semibold text-white placeholder-white/40 focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    placeholder="Take a note..."
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="w-full bg-transparent text-xs text-white/80 placeholder-white/40 focus:outline-none resize-none"
                  />

                  <div className="flex items-center justify-between pt-1 border-t border-white/10">
                    <div className="flex items-center gap-1.5">
                      {NOTE_COLORS.map(c => (
                        <button
                          key={c.id}
                          onClick={() => setNoteColor(c.id)}
                          className={`w-4 h-4 rounded-full border ${c.bg} ${
                            noteColor === c.id ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href="https://keep.google.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-amber-400/80 hover:text-amber-300 flex items-center gap-1 pr-1"
                        title="Open Google Keep Web"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Google Keep</span>
                      </a>

                      <button
                        onClick={handleSaveNote}
                        disabled={isSavingNote || (!noteTitle.trim() && !noteText.trim())}
                        className="px-3.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-medium transition-all disabled:opacity-40"
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                </div>

                {/* Notes Grid */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {loadingKeep ? (
                    <div className="flex flex-col items-center justify-center h-36 text-white/40 text-xs gap-2">
                      <RefreshCw className="w-5 h-5 animate-spin text-amber-400" />
                      <span>Loading notes...</span>
                    </div>
                  ) : keepNotes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-36 text-white/40 text-xs gap-2 border border-dashed border-white/10 rounded-2xl">
                      <StickyNote className="w-6 h-6 text-white/20" />
                      <span>Notes you add appear here.</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {keepNotes.map((note, idx) => {
                        const colScheme = NOTE_COLORS.find(c => c.id === note.color) || NOTE_COLORS[0];
                        return (
                          <div
                            key={`${note.id || 'note'}-${idx}`}
                            className={`p-3.5 rounded-2xl border ${colScheme.bg} ${colScheme.border} flex flex-col justify-between space-y-2 group transition-all`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <h4 className="text-xs font-semibold text-white">{note.title}</h4>
                                <button
                                  onClick={() => togglePinNote(note)}
                                  className={`p-1 rounded-md transition-colors ${
                                    note.pinned ? 'text-amber-400' : 'text-white/30 hover:text-white'
                                  }`}
                                  title={note.pinned ? 'Unpin note' : 'Pin note'}
                                >
                                  <Pin className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-xs text-white/70 whitespace-pre-wrap leading-relaxed">
                                {note.text}
                              </p>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] text-white/40">
                              <span>
                                {new Date(note.updatedAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric'
                                })}
                              </span>
                              <button
                                onClick={() => requestDeleteNote(note)}
                                className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity p-1"
                                title="Delete note"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* GOOGLE CHAT VIEW */}
            {activeTab === 'chat' && (
              <div className="h-full flex flex-col md:flex-row gap-3">
                <div className="w-full md:w-1/3 flex flex-col space-y-2 border-r border-white/10 pr-2">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-semibold text-white/80">Spaces & DMs</span>
                    <button onClick={loadSpaces} className="text-white/40 hover:text-white p-1">
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1">
                    {spaces.map((sp, idx) => (
                      <button
                        key={`${sp.name || 'space'}-${idx}`}
                        onClick={() => setSelectedSpace(sp)}
                        className={`w-full text-left p-2.5 rounded-xl text-xs transition-all flex items-center gap-2 ${
                          selectedSpace?.name === sp.name
                            ? 'bg-teal-500/20 text-teal-200 border border-teal-500/30'
                            : 'text-white/70 hover:bg-white/5'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-teal-400 flex-shrink-0" />
                        <span className="truncate">{sp.displayName || sp.name}</span>
                      </button>
                    ))}
                    {spaces.length === 0 && !loadingSpaces && (
                      <p className="text-[11px] text-white/40 text-center py-6">No Chat spaces found.</p>
                    )}
                  </div>
                </div>

                <div className="flex-1 flex flex-col bg-white/[0.02] border border-white/10 rounded-2xl p-3">
                  {selectedSpace ? (
                    <div className="h-full flex flex-col">
                      <div className="border-b border-white/10 pb-2 mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">
                          {selectedSpace.displayName || selectedSpace.name}
                        </span>
                        <span className="text-[10px] text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded-full">
                          Google Chat
                        </span>
                      </div>

                      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                        {loadingMessages ? (
                          <div className="flex items-center justify-center h-32 text-white/40 text-xs">
                            <RefreshCw className="w-4 h-4 animate-spin text-teal-400 mr-2" />
                            Loading messages...
                          </div>
                        ) : chatMessages.length === 0 ? (
                          <div className="flex items-center justify-center h-32 text-white/40 text-xs">
                            No messages in this space.
                          </div>
                        ) : (
                          chatMessages.map((msg, i) => (
                            <div key={`chat-${msg.createTime || i}-${i}`} className="p-2.5 bg-white/5 rounded-xl text-xs space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-white/40">
                                <span className="font-semibold text-teal-300">
                                  {msg.sender?.displayName || 'User'}
                                </span>
                                <span>{msg.createTime ? new Date(msg.createTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                              </div>
                              <p className="text-white/80">{msg.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      <form onSubmit={requestSendChat} className="pt-2 flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Type a message to post..."
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-500/50"
                        />
                        <button
                          type="submit"
                          disabled={isSendingChat || !chatInput.trim()}
                          className="p-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-medium disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center text-white/30 text-xs">
                      Select a space to view discussion
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CONFIRMATION DIALOG (Mandatory for mutating Workspace APIs) */}
      <AnimatePresence>
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/85 backdrop-blur-sm"
              onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-zinc-950 border border-white/20 rounded-3xl shadow-2xl overflow-hidden z-10 text-white p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-2xl border ${
                    confirmModal.isDestructive
                      ? 'bg-red-500/20 text-red-400 border-red-500/30'
                      : 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                  }`}
                >
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">{confirmModal.title}</h3>
                  <p className="text-[11px] text-white/50">User Action Confirmation Required</p>
                </div>
              </div>

              <p className="text-xs text-white/80 leading-relaxed bg-white/5 p-3 rounded-2xl border border-white/10 whitespace-pre-wrap">
                {confirmModal.description}
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs font-medium text-white/70 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmModal(prev => ({ ...prev, isOpen: false }));
                    await confirmModal.onConfirm();
                  }}
                  className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-lg ${
                    confirmModal.isDestructive
                      ? 'bg-red-600 hover:bg-red-500 text-white'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  {confirmModal.confirmText}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
