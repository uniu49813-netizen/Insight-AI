import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Search,
  Users,
  UserPlus,
  UserCheck,
  UserMinus,
  Check,
  Clock,
  Sparkles,
  Loader2,
  SlidersHorizontal,
  ChevronRight,
  ShieldCheck,
  MessageSquare,
  Circle,
  Edit3,
  Save,
  ArrowRight,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { UserSummary, DetailedProfile } from '../db/social.ts';
import { UserProfileModal } from './UserProfileModal.tsx';
import { CommunityChatTab } from './CommunityChatTab.tsx';
import { googleSignIn } from '../lib/firebase.ts';

interface SocialHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  getAuthToken: () => Promise<string | null>;
  initialTab?: 'discover' | 'friends' | 'requests' | 'following' | 'chat' | 'profile';
  onOpenChatWithUser?: (user: { uid: string; displayName: string | null }) => void;
}

export const SocialHubModal: React.FC<SocialHubModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  getAuthToken,
  initialTab = 'discover',
  onOpenChatWithUser,
}) => {
  const [activeTab, setActiveTab] = useState<'discover' | 'friends' | 'requests' | 'following' | 'chat' | 'profile'>(initialTab);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [targetDirectUser, setTargetDirectUser] = useState<{
    uid: string;
    displayName: string | null;
    email?: string | null;
    photoUrl?: string | null;
  } | null>(null);
  
  // Search & Discover state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Lists state
  const [friendsList, setFriendsList] = useState<UserSummary[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<any[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<any[]>([]);
  const [followingList, setFollowingList] = useState<any[]>([]);
  const [followersList, setFollowersList] = useState<any[]>([]);
  const [followSubTab, setFollowSubTab] = useState<'following' | 'followers'>('following');

  // Summary counts
  const [summary, setSummary] = useState({
    pendingRequestsCount: 0,
    friendsCount: 0,
    followersCount: 0,
    followingCount: 0,
  });

  // Profile Editor state
  const [myBio, setMyBio] = useState('');
  const [myStatus, setMyStatus] = useState<'online' | 'focused' | 'away' | 'offline'>('online');
  const [myCustomStatus, setMyCustomStatus] = useState('');
  const [myTagsInput, setMyTagsInput] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Inspector modal for detailed user profile
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const [actionLoadingIds, setActionLoadingIds] = useState<Record<string, boolean>>({});

  const setItemLoading = (id: string, loading: boolean) => {
    setActionLoadingIds(prev => ({ ...prev, [id]: loading }));
  };

  // Fetch summary counts
  const refreshSummary = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch('/api/social/summary', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSummary(data.summary);
      }
    } catch (err) {
      console.error('Error fetching social summary:', err);
    }
  }, [getAuthToken]);

  // Load friends list
  const loadFriends = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch('/api/social/friends', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFriendsList(data.friends);
      }
    } catch (err) {
      console.error('Error loading friends:', err);
    }
  }, [getAuthToken]);

  // Load requests
  const loadRequests = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch('/api/social/requests', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setIncomingRequests(data.incoming || []);
        setOutgoingRequests(data.outgoing || []);
      }
    } catch (err) {
      console.error('Error loading friend requests:', err);
    }
  }, [getAuthToken]);

  // Load follow lists
  const loadFollows = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch('/api/social/follows', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFollowingList(data.following || []);
        setFollowersList(data.followers || []);
      }
    } catch (err) {
      console.error('Error loading follow lists:', err);
    }
  }, [getAuthToken]);

  // Load self profile for editor
  const loadSelfProfile = useCallback(async () => {
    if (!currentUser?.uid) return;
    try {
      const token = await getAuthToken();
      if (!token) return;
      const res = await fetch(`/api/social/profile/${currentUser.uid}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success && data.profile) {
        const p = data.profile;
        setMyBio(p.bio || '');
        setMyStatus(p.status || 'online');
        setMyCustomStatus(p.customStatus || '');
        setMyTagsInput(Array.isArray(p.tags) ? p.tags.join(', ') : '');
      }
    } catch (err) {
      console.error('Error loading self profile:', err);
    }
  }, [currentUser?.uid, getAuthToken]);

  // Trigger search
  const handleSearch = useCallback(async (query: string) => {
    setIsSearching(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/social/search?q=${encodeURIComponent(query)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSearchResults(data.users || []);
      }
    } catch (err) {
      console.error('Error searching users:', err);
    } finally {
      setIsSearching(false);
    }
  }, [getAuthToken]);

  // Initial load
  useEffect(() => {
    if (isOpen) {
      refreshSummary();
      loadFriends();
      loadRequests();
      loadFollows();
      loadSelfProfile();
      handleSearch('');
    }
  }, [isOpen, refreshSummary, loadFriends, loadRequests, loadFollows, loadSelfProfile, handleSearch]);

  // Debounced search when query changes
  useEffect(() => {
    if (!isOpen || activeTab !== 'discover') return;
    const timer = setTimeout(() => {
      handleSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, isOpen, activeTab, handleSearch]);

  // Handle Friend Request Action
  const handleSendFriendRequest = async (targetUid: string) => {
    setItemLoading(targetUid, true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/social/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ targetUserId: targetUid })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSearchResults(prev => prev.map(u => u.uid === targetUid ? {
          ...u,
          friendStatus: data.friendship?.status === 'accepted' ? 'friends' : 'pending_sent',
          friendshipId: data.friendship?.id
        } : u));
        refreshSummary();
        loadFriends();
        loadRequests();
      }
    } catch (err) {
      console.error('Failed to send friend request:', err);
    } finally {
      setItemLoading(targetUid, false);
    }
  };

  // Respond to request
  const handleRespondRequest = async (requestId: number, action: 'accept' | 'decline') => {
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/social/request/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ requestId, action })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setIncomingRequests(prev => prev.filter(r => r.id !== requestId));
        refreshSummary();
        loadFriends();
      }
    } catch (err) {
      console.error(`Failed to ${action} request:`, err);
    }
  };

  // Unfriend
  const handleUnfriend = async (targetUid: string) => {
    setItemLoading(targetUid, true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/social/friends/${targetUid}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        setFriendsList(prev => prev.filter(f => f.uid !== targetUid));
        setSearchResults(prev => prev.map(u => u.uid === targetUid ? { ...u, friendStatus: 'none' } : u));
        refreshSummary();
      }
    } catch (err) {
      console.error('Failed to unfriend:', err);
    } finally {
      setItemLoading(targetUid, false);
    }
  };

  // Toggle Follow
  const handleToggleFollow = async (targetUid: string, currentlyFollowing: boolean) => {
    setItemLoading(targetUid, true);
    const endpoint = currentlyFollowing ? '/api/social/unfollow' : '/api/social/follow';
    try {
      const token = await getAuthToken();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ targetUserId: targetUid })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const nextState = !currentlyFollowing;
        setSearchResults(prev => prev.map(u => u.uid === targetUid ? { ...u, isFollowing: nextState } : u));
        loadFollows();
        refreshSummary();
      }
    } catch (err) {
      console.error('Failed to toggle follow:', err);
    } finally {
      setItemLoading(targetUid, false);
    }
  };

  // Save self profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setSaveSuccessMsg(null);
    try {
      const token = await getAuthToken();
      const tagsArray = myTagsInput
        .split(',')
        .map(t => t.trim().replace(/^#/, ''))
        .filter(Boolean);

      const res = await fetch('/api/social/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          bio: myBio,
          status: myStatus,
          customStatus: myCustomStatus,
          tags: tagsArray
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSaveSuccessMsg('Profile updated successfully!');
        setTimeout(() => setSaveSuccessMsg(null), 3000);
      }
    } catch (err) {
      console.error('Failed to update profile:', err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <AnimatePresence>
        <div className={`fixed inset-0 z-[100] flex items-center justify-center select-none ${
          isFullScreen ? 'p-0' : 'p-0 sm:p-4'
        }`}>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-md cursor-pointer"
            onClick={onClose}
          />

          {/* Modal Container: Fullscreen on mobile, adaptive on desktop */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 12 }}
            transition={{ duration: 0.18 }}
            className={`relative bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden z-10 flex flex-col transition-all duration-200 ${
              isFullScreen
                ? 'fixed inset-0 w-full h-[100dvh] rounded-none border-0'
                : 'w-full h-[100dvh] sm:h-[85vh] sm:max-h-[820px] sm:max-w-5xl rounded-none sm:rounded-2xl'
            }`}
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-800 flex items-center justify-between shrink-0 bg-zinc-950/60">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-100 tracking-tight flex items-center gap-2 truncate">
                    Social Hub & Connections
                  </h2>
                  <p className="text-[10px] sm:text-[11px] text-zinc-400 truncate">Discover peers, live community chat & friend network</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  className="hidden sm:flex p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                  title={isFullScreen ? "Exit Fullscreen" : "Fullscreen View"}
                >
                  {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="px-6 pt-3 border-b border-zinc-800/80 bg-zinc-950/20 shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pb-2 text-xs font-medium">
                <button
                  onClick={() => setActiveTab('discover')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    activeTab === 'discover'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Discover</span>
                </button>

                <button
                  onClick={() => setActiveTab('friends')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    activeTab === 'friends'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Friends</span>
                  {summary.friendsCount > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      activeTab === 'friends' ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                    }`}>
                      {summary.friendsCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('requests')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    activeTab === 'requests'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Requests</span>
                  {summary.pendingRequestsCount > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                      activeTab === 'requests' ? 'bg-zinc-950 text-amber-400' : 'bg-amber-500 text-zinc-950'
                    }`}>
                      {summary.pendingRequestsCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('following')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    activeTab === 'following'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Network</span>
                  {(summary.followersCount + summary.followingCount) > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                      activeTab === 'following' ? 'bg-zinc-950/20 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                    }`}>
                      {summary.followingCount}/{summary.followersCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setActiveTab('chat')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    activeTab === 'chat'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Community & DMs</span>
                </button>

                <button
                  onClick={() => setActiveTab('profile')}
                  className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ml-auto ${
                    activeTab === 'profile'
                      ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>My Profile</span>
                </button>
              </div>
            </div>

            {/* Tab Body */}
            <div className={`flex-1 min-h-0 ${
              activeTab === 'chat'
                ? 'p-0 sm:p-2.5 flex flex-col overflow-hidden'
                : 'p-4 sm:p-6 overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800'
            }`}>
              {/* ================= TAB 1: DISCOVER & SEARCH ================= */}
              {activeTab === 'discover' && (
                <div className="space-y-4">
                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search users by name or email address..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="p-1 text-zinc-500 hover:text-zinc-300 absolute right-3 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Results List */}
                  {isSearching ? (
                    <div className="py-16 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                      <span>Searching registered users...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="py-16 text-center text-zinc-500 text-xs">
                      {searchQuery ? `No users matching "${searchQuery}" found` : 'No registered users found yet'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {searchResults.map((user) => {
                        const isLoading = Boolean(actionLoadingIds[user.uid]);
                        return (
                          <div
                            key={user.uid}
                            className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 hover:border-zinc-700/80 transition-all flex items-center justify-between gap-3 group"
                          >
                            <div
                              onClick={() => setInspectUserId(user.uid)}
                              className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                            >
                              {user.photoUrl ? (
                                <img
                                  src={user.photoUrl}
                                  alt={user.displayName || 'Avatar'}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-xl object-cover border border-zinc-700 shrink-0 bg-zinc-800"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 font-bold text-sm shrink-0">
                                  {(user.displayName?.[0] || user.email[0] || 'U').toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-xs text-zinc-200 group-hover:text-amber-300 transition-colors truncate">
                                    {user.displayName || 'Anonymous User'}
                                  </span>
                                  {user.status && (
                                    <span className="text-[10px] text-zinc-500 flex items-center gap-1 font-mono">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                      {user.status}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-zinc-500 font-mono truncate">
                                  {user.email}
                                </div>
                                {user.bio && (
                                  <div className="text-[11px] text-zinc-400 mt-1 line-clamp-1 italic">
                                    "{user.bio}"
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Actions Cluster */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              {/* View Profile */}
                              <button
                                onClick={() => setInspectUserId(user.uid)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                                title="View profile details"
                              >
                                Profile
                              </button>

                              {/* Follow Toggle */}
                              <button
                                onClick={() => handleToggleFollow(user.uid, user.isFollowing)}
                                disabled={isLoading}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1 ${
                                  user.isFollowing
                                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-300 hover:bg-sky-500/20'
                                    : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-750'
                                }`}
                                title={user.isFollowing ? 'Unfollow' : 'Follow'}
                              >
                                {user.isFollowing ? <Check className="w-3 h-3 text-sky-400" /> : <UserPlus className="w-3 h-3" />}
                                <span>{user.isFollowing ? 'Following' : 'Follow'}</span>
                              </button>

                              {/* Friend Action */}
                              {user.friendStatus === 'friends' ? (
                                <div className="flex items-center gap-1.5">
                                  <span className="px-2.5 py-1.5 rounded-lg text-xs bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 flex items-center gap-1">
                                    <UserCheck className="w-3 h-3" />
                                    <span>Friends</span>
                                  </span>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setTargetDirectUser({
                                        uid: user.uid,
                                        displayName: user.displayName,
                                        email: user.email,
                                        photoUrl: user.photoUrl,
                                      });
                                      setActiveTab('chat');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg text-xs bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition-all flex items-center gap-1 font-semibold cursor-pointer"
                                    title="Send Message"
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                    <span>Chat</span>
                                  </button>
                                </div>
                              ) : user.friendStatus === 'pending_received' ? (
                                <button
                                  onClick={() => user.friendshipId && handleRespondRequest(user.friendshipId, 'accept')}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
                                >
                                  Accept
                                </button>
                              ) : user.friendStatus === 'pending_sent' ? (
                                <span className="px-2.5 py-1.5 rounded-lg text-xs bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Pending</span>
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleSendFriendRequest(user.uid)}
                                  disabled={isLoading}
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors flex items-center gap-1 shadow-xs"
                                >
                                  {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                                  <span>Add</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ================= TAB 2: ACTIVE FRIENDS ================= */}
              {activeTab === 'friends' && (
                <div>
                  {friendsList.length === 0 ? (
                    <div className="py-20 text-center space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-zinc-800/80 border border-zinc-700/80 flex items-center justify-center text-zinc-400 mx-auto">
                        <Users className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-semibold text-zinc-200">No mutual friends yet</h4>
                      <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                        Search for members in the Discover tab and send them a friend request to connect!
                      </p>
                      <button
                        onClick={() => setActiveTab('discover')}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors inline-flex items-center gap-1.5 mt-2"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>Discover Members</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {friendsList.map((friend) => (
                        <div
                          key={friend.uid}
                          className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 hover:border-zinc-700/80 transition-all flex items-center justify-between gap-3 group"
                        >
                          <div
                            onClick={() => setInspectUserId(friend.uid)}
                            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                          >
                            {friend.photoUrl ? (
                              <img
                                src={friend.photoUrl}
                                alt={friend.displayName || 'Friend'}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-xl object-cover border border-zinc-700 shrink-0 bg-zinc-800"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 font-bold text-sm shrink-0">
                                {(friend.displayName?.[0] || friend.email[0] || 'U').toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-zinc-200 group-hover:text-amber-300 transition-colors truncate">
                                {friend.displayName || 'Insight Friend'}
                              </div>
                              <div className="text-[11px] text-zinc-500 font-mono truncate">
                                {friend.email}
                              </div>
                              {friend.bio && (
                                <div className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1 italic">
                                  "{friend.bio}"
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setTargetDirectUser({
                                  uid: friend.uid,
                                  displayName: friend.displayName,
                                  email: friend.email,
                                  photoUrl: friend.photoUrl,
                                });
                                setActiveTab('chat');
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                              title="Direct Message"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Chat</span>
                            </button>
                            <button
                              onClick={() => setInspectUserId(friend.uid)}
                              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-750 text-zinc-300 transition-colors"
                            >
                              Profile
                            </button>
                            <button
                              onClick={() => handleUnfriend(friend.uid)}
                              className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                              title="Unfriend"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ================= TAB 3: FRIEND REQUESTS ================= */}
              {activeTab === 'requests' && (
                <div className="space-y-6">
                  {/* Incoming Requests */}
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                      <span>Incoming Requests</span>
                      <span className="font-mono text-amber-400">{incomingRequests.length}</span>
                    </h4>

                    {incomingRequests.length === 0 ? (
                      <div className="p-6 rounded-xl bg-zinc-950/30 border border-zinc-800/60 text-center text-xs text-zinc-500">
                        No pending friend requests
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {incomingRequests.map((req) => (
                          <div
                            key={req.id}
                            className="p-3.5 rounded-xl bg-zinc-950/60 border border-amber-500/20 flex items-center justify-between gap-3"
                          >
                            <div
                              onClick={() => setInspectUserId(req.requesterUid)}
                              className="flex items-center gap-3 min-w-0 cursor-pointer"
                            >
                              {req.photoUrl ? (
                                <img
                                  src={req.photoUrl}
                                  alt={req.displayName || 'User'}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-xl object-cover border border-zinc-700 bg-zinc-800 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200 font-bold text-sm shrink-0">
                                  {(req.displayName?.[0] || req.email[0] || 'U').toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-zinc-100 truncate">
                                  {req.displayName || 'Insight Member'}
                                </div>
                                <div className="text-[11px] text-zinc-500 font-mono truncate">
                                  {req.email}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => handleRespondRequest(req.id, 'accept')}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
                              >
                                Accept
                              </button>
                              <button
                                onClick={() => handleRespondRequest(req.id, 'decline')}
                                className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 transition-colors"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Outgoing Requests */}
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                      <span>Outgoing Requests</span>
                      <span className="font-mono text-zinc-500">{outgoingRequests.length}</span>
                    </h4>

                    {outgoingRequests.length === 0 ? (
                      <div className="p-4 rounded-xl bg-zinc-950/30 border border-zinc-800/60 text-center text-xs text-zinc-500">
                        No pending sent requests
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {outgoingRequests.map((req) => (
                          <div
                            key={req.id}
                            className="p-3 rounded-xl bg-zinc-950/30 border border-zinc-800/60 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-zinc-400">Request sent to</span>
                              <span className="font-semibold text-zinc-200 truncate">{req.displayName || req.email}</span>
                            </div>
                            <span className="text-[11px] font-mono text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-md">
                              Pending
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= TAB 4: FOLLOWING & FOLLOWERS ================= */}
              {activeTab === 'following' && (
                <div className="space-y-4">
                  {/* Sub-selector */}
                  <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                    <button
                      onClick={() => setFollowSubTab('following')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        followSubTab === 'following'
                          ? 'bg-zinc-800 text-zinc-100 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Following ({followingList.length})
                    </button>
                    <button
                      onClick={() => setFollowSubTab('followers')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        followSubTab === 'followers'
                          ? 'bg-zinc-800 text-zinc-100 font-semibold'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Followers ({followersList.length})
                    </button>
                  </div>

                  {followSubTab === 'following' ? (
                    followingList.length === 0 ? (
                      <div className="py-16 text-center text-xs text-zinc-500">
                        You are not following anyone yet. Discover members to follow their updates!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {followingList.map((user) => (
                          <div
                            key={user.uid}
                            className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex items-center justify-between gap-3"
                          >
                            <div
                              onClick={() => setInspectUserId(user.uid)}
                              className="flex items-center gap-3 min-w-0 cursor-pointer"
                            >
                              {user.photoUrl ? (
                                <img
                                  src={user.photoUrl}
                                  alt={user.displayName || 'Avatar'}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-xl object-cover border border-zinc-700 bg-zinc-800 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200 font-bold text-xs shrink-0">
                                  {(user.displayName?.[0] || user.email[0] || 'U').toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-zinc-200 truncate">
                                  {user.displayName || 'User'}
                                </div>
                                <div className="text-[11px] text-zinc-500 font-mono truncate">
                                  {user.email}
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => handleToggleFollow(user.uid, true)}
                              className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                            >
                              Unfollow
                            </button>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    followersList.length === 0 ? (
                      <div className="py-16 text-center text-xs text-zinc-500">
                        No followers yet. Fill in your profile to let peers discover you!
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {followersList.map((user) => (
                          <div
                            key={user.uid}
                            className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex items-center justify-between gap-3"
                          >
                            <div
                              onClick={() => setInspectUserId(user.uid)}
                              className="flex items-center gap-3 min-w-0 cursor-pointer"
                            >
                              {user.photoUrl ? (
                                <img
                                  src={user.photoUrl}
                                  alt={user.displayName || 'Avatar'}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-xl object-cover border border-zinc-700 bg-zinc-800 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200 font-bold text-xs shrink-0">
                                  {(user.displayName?.[0] || user.email[0] || 'U').toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-zinc-200 truncate">
                                  {user.displayName || 'User'}
                                </div>
                                <div className="text-[11px] text-zinc-500 font-mono truncate">
                                  {user.email}
                                </div>
                              </div>
                            </div>

                            <button
                              onClick={() => setInspectUserId(user.uid)}
                              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                            >
                              View Profile
                            </button>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </div>
              )}

              {/* ================= TAB 5: MY PROFILE EDITOR ================= */}
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  {saveSuccessMsg && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-2">
                      <Check className="w-4 h-4" />
                      <span>{saveSuccessMsg}</span>
                    </div>
                  )}

                  {/* Presence Status */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Online Presence Status
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['online', 'focused', 'away', 'offline'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setMyStatus(status)}
                          className={`p-2 rounded-xl text-xs font-medium border capitalize flex items-center justify-center gap-1.5 transition-all ${
                            myStatus === status
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold'
                              : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
                          }`}
                        >
                          <Circle className="w-2 h-2 fill-current" />
                          <span>{status}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Status */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Custom Status Headline
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Exploring Gemini 2.5 Flash & Full-Stack Apps"
                      value={myCustomStatus}
                      onChange={(e) => setMyCustomStatus(e.target.value)}
                      maxLength={80}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30"
                    />
                  </div>

                  {/* Personal Bio */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-zinc-300">
                        About You / Personal Bio
                      </label>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {myBio.length}/300
                      </span>
                    </div>
                    <textarea
                      placeholder="Share a short introduction, what you're working on, or how you like to collaborate..."
                      value={myBio}
                      onChange={(e) => setMyBio(e.target.value.slice(0, 300))}
                      rows={4}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 resize-none leading-relaxed"
                    />
                  </div>

                  {/* Skills & Interest Tags */}
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Specialties & Tags (Comma Separated)
                    </label>
                    <input
                      type="text"
                      placeholder="React, AI Prompting, TypeScript, Research, Design"
                      value={myTagsInput}
                      onChange={(e) => setMyTagsInput(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30"
                    />
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors flex items-center gap-2 shadow-lg shadow-amber-500/10 cursor-pointer"
                    >
                      {isSavingProfile ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Saving Changes...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Save Public Profile</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* ================= TAB 6: COMMUNITY & DIRECT CHAT ================= */}
              {activeTab === 'chat' && (
                <div className="h-full flex-1 flex flex-col min-h-0 overflow-hidden">
                  <CommunityChatTab
                    currentUser={currentUser}
                    targetDirectUser={targetDirectUser}
                    onClearTargetDirectUser={() => setTargetDirectUser(null)}
                    onViewUserProfile={(uid) => setInspectUserId(uid)}
                    onRequireSignIn={googleSignIn}
                  />
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </AnimatePresence>

      {/* Profile Inspection Modal */}
      {inspectUserId && (
        <UserProfileModal
          isOpen={Boolean(inspectUserId)}
          onClose={() => setInspectUserId(null)}
          targetUserId={inspectUserId}
          currentUserId={currentUser?.uid || null}
          getAuthToken={getAuthToken}
          onConnectionChanged={() => {
            refreshSummary();
            loadFriends();
            loadRequests();
            loadFollows();
            handleSearch(searchQuery);
          }}
          onOpenChatWithUser={(user) => {
            setInspectUserId(null);
            setTargetDirectUser(user);
            setActiveTab('chat');
          }}
        />
      )}
    </>
  );
};
