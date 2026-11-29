import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  User,
  Users,
  UserPlus,
  UserCheck,
  UserMinus,
  Check,
  MessageSquare,
  CheckCircle2,
  Calendar,
  Sparkles,
  Loader2,
  Share2,
  Circle
} from 'lucide-react';
import { DetailedProfile } from '../db/social.ts';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetUserId: string | null;
  currentUserId: string | null;
  getAuthToken: () => Promise<string | null>;
  onConnectionChanged?: () => void;
  onOpenChatWithUser?: (user: { uid: string; displayName: string | null }) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  targetUserId,
  currentUserId,
  getAuthToken,
  onConnectionChanged,
  onOpenChatWithUser,
}) => {
  const [profile, setProfile] = useState<DetailedProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !targetUserId) {
      setProfile(null);
      return;
    }

    let isMounted = true;
    const fetchProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await getAuthToken();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`/api/social/profile/${targetUserId}`, { headers });
        const data = await res.json();
        if (isMounted) {
          if (res.ok && data.success) {
            setProfile(data.profile);
          } else {
            setError(data.error || 'Failed to load user profile');
          }
        }
      } catch (err: any) {
        if (isMounted) setError(err.message || 'Error fetching profile');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchProfile();
    return () => {
      isMounted = false;
    };
  }, [isOpen, targetUserId]);

  if (!isOpen) return null;

  const isSelf = currentUserId && targetUserId && currentUserId === targetUserId;

  const handleSendFriendRequest = async () => {
    if (!profile || actionLoading) return;
    setActionLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/social/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ targetUserId: profile.uid }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfile(prev => prev ? {
          ...prev,
          friendStatus: data.friendship?.status === 'accepted' ? 'friends' : 'pending_sent',
          friendshipId: data.friendship?.id,
          friendsCount: data.friendship?.status === 'accepted' ? prev.friendsCount + 1 : prev.friendsCount,
        } : null);
        onConnectionChanged?.();
      }
    } catch (err) {
      console.error('Failed to send friend request:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRespondRequest = async (action: 'accept' | 'decline') => {
    if (!profile || !profile.friendshipId || actionLoading) return;
    setActionLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/social/request/respond', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ requestId: profile.friendshipId, action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setProfile(prev => prev ? {
          ...prev,
          friendStatus: action === 'accept' ? 'friends' : 'none',
          friendsCount: action === 'accept' ? prev.friendsCount + 1 : prev.friendsCount,
        } : null);
        onConnectionChanged?.();
      }
    } catch (err) {
      console.error(`Failed to ${action} friend request:`, err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUnfriend = async () => {
    if (!profile || actionLoading) return;
    setActionLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/social/friends/${profile.uid}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setProfile(prev => prev ? {
          ...prev,
          friendStatus: 'none',
          friendsCount: Math.max(0, prev.friendsCount - 1),
        } : null);
        onConnectionChanged?.();
      }
    } catch (err) {
      console.error('Failed to remove friend:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!profile || actionLoading) return;
    setActionLoading(true);
    const endpoint = profile.isFollowing ? '/api/social/unfollow' : '/api/social/follow';
    try {
      const token = await getAuthToken();
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ targetUserId: profile.uid }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const nextState = !profile.isFollowing;
        setProfile(prev => prev ? {
          ...prev,
          isFollowing: nextState,
          followersCount: nextState ? prev.followersCount + 1 : Math.max(0, prev.followersCount - 1),
        } : null);
        onConnectionChanged?.();
      }
    } catch (err) {
      console.error('Failed to toggle follow:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCopyProfile = () => {
    if (!profile) return;
    const url = `${window.location.origin}?profile=${profile.uid}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const memberYear = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric'
  }) : 'Member';

  const getStatusColor = (status?: string | null) => {
    switch (status) {
      case 'focused':
        return 'text-amber-400 bg-amber-400/10 border-amber-400/30';
      case 'away':
        return 'text-orange-400 bg-orange-400/10 border-orange-400/30';
      case 'offline':
        return 'text-zinc-500 bg-zinc-500/10 border-zinc-500/30';
      case 'online':
      default:
        return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30';
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 select-none">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/75 backdrop-blur-md cursor-pointer"
          onClick={onClose}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]"
        >
          {/* Header Banner */}
          <div className="h-28 bg-gradient-to-r from-zinc-850 via-zinc-800 to-zinc-850 relative px-6 pt-4 border-b border-zinc-800 flex items-start justify-between">
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Insight AI Member
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopyProfile}
                className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors"
                title="Copy profile link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors"
                title="Close profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Profile Content */}
          <div className="px-6 pb-6 pt-0 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-zinc-700">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-400">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                <span className="text-xs">Loading user profile...</span>
              </div>
            ) : error ? (
              <div className="py-16 text-center text-rose-400 text-sm">
                {error}
              </div>
            ) : profile ? (
              <div>
                {/* Avatar and Primary Actions */}
                <div className="flex items-end justify-between -mt-12 mb-4">
                  <div className="relative">
                    {profile.photoUrl ? (
                      <img
                        src={profile.photoUrl}
                        alt={profile.displayName || 'Avatar'}
                        referrerPolicy="no-referrer"
                        className="w-22 h-22 rounded-2xl border-4 border-zinc-900 object-cover shadow-xl bg-zinc-800"
                      />
                    ) : (
                      <div className="w-22 h-22 rounded-2xl border-4 border-zinc-900 bg-zinc-800 flex items-center justify-center text-zinc-200 text-2xl font-bold shadow-xl">
                        {(profile.displayName?.[0] || profile.email[0] || 'U').toUpperCase()}
                      </div>
                    )}
                    <div
                      className={`absolute -bottom-1 -right-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold flex items-center gap-1 shadow-md ${getStatusColor(
                        profile.status
                      )}`}
                    >
                      <Circle className="w-2 h-2 fill-current" />
                      <span className="capitalize">{profile.status || 'online'}</span>
                    </div>
                  </div>

                  {/* Top Action Buttons */}
                  {!isSelf && (
                    <div className="flex items-center gap-2 pb-1">
                      {/* Follow Button */}
                      <button
                        onClick={handleToggleFollow}
                        disabled={actionLoading}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                          profile.isFollowing
                            ? 'bg-sky-500/15 border-sky-500/30 text-sky-300 hover:bg-sky-500/25'
                            : 'bg-zinc-800 hover:bg-zinc-750 border-zinc-700 text-zinc-200'
                        }`}
                      >
                        {actionLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : profile.isFollowing ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-sky-400" />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Follow</span>
                          </>
                        )}
                      </button>

                      {/* Friend Action */}
                      {profile.friendStatus === 'friends' ? (
                        <button
                          onClick={handleUnfriend}
                          disabled={actionLoading}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-rose-500/20 hover:text-rose-300 hover:border-rose-500/40 transition-all flex items-center gap-1.5 group"
                          title="Click to Unfriend"
                        >
                          <UserCheck className="w-3.5 h-3.5 group-hover:hidden" />
                          <UserMinus className="w-3.5 h-3.5 hidden group-hover:inline text-rose-400" />
                          <span className="group-hover:hidden">Friends</span>
                          <span className="hidden group-hover:inline">Unfriend</span>
                        </button>
                      ) : profile.friendStatus === 'pending_received' ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleRespondRequest('accept')}
                            disabled={actionLoading}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white transition-colors"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => handleRespondRequest('decline')}
                            disabled={actionLoading}
                            className="px-2.5 py-1.5 rounded-xl text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
                          >
                            Decline
                          </button>
                        </div>
                      ) : profile.friendStatus === 'pending_sent' ? (
                        <span className="px-3 py-1.5 rounded-xl text-xs bg-amber-500/10 border border-amber-500/30 text-amber-300 flex items-center gap-1.5">
                          <Check className="w-3 h-3" />
                          Request Sent
                        </span>
                      ) : (
                        <button
                          onClick={handleSendFriendRequest}
                          disabled={actionLoading}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors flex items-center gap-1.5 shadow-md shadow-amber-500/10"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Friend
                        </button>
                      )}
                      {/* Message / Chat Button */}
                      <button
                        onClick={() => {
                          onClose();
                          onOpenChatWithUser?.({
                            uid: profile.uid,
                            displayName: profile.displayName,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Send Direct Message"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Identity & Bio */}
                <div className="mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-zinc-100 tracking-tight">
                      {profile.displayName || 'Insight Member'}
                    </h3>
                    {isSelf && (
                      <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-md font-mono">
                        You
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 font-mono mt-0.5">
                    {profile.email}
                  </div>

                  {profile.customStatus && (
                    <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-zinc-800/60 border border-zinc-700/60 text-xs text-zinc-300 italic flex items-center gap-2">
                      <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>"{profile.customStatus}"</span>
                    </div>
                  )}

                  <p className="mt-3 text-sm text-zinc-200 leading-relaxed font-normal whitespace-pre-line">
                    {profile.bio || 'This member has not written a personal bio yet.'}
                  </p>

                  {/* Skills / Tags */}
                  {profile.tags && profile.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {profile.tags.map((tag, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] text-zinc-400 px-2.5 py-0.5 rounded-lg bg-zinc-800/80 border border-zinc-700/60"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quantitative Metrics Grid */}
                <div className="grid grid-cols-3 gap-2.5 my-4 p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 text-center">
                  <div className="p-1">
                    <div className="text-base font-bold font-mono tabular-nums text-zinc-100">
                      {profile.friendsCount}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider mt-0.5">
                      Friends
                    </div>
                  </div>
                  <div className="p-1 border-x border-zinc-800">
                    <div className="text-base font-bold font-mono tabular-nums text-zinc-100">
                      {profile.followersCount}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider mt-0.5">
                      Followers
                    </div>
                  </div>
                  <div className="p-1">
                    <div className="text-base font-bold font-mono tabular-nums text-zinc-100">
                      {profile.followingCount}
                    </div>
                    <div className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider mt-0.5">
                      Following
                    </div>
                  </div>
                </div>

                {/* Activity & Membership Stats */}
                <div className="space-y-2 mt-4 pt-4 border-t border-zinc-800/80 text-xs text-zinc-400">
                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-zinc-400">
                      <MessageSquare className="w-3.5 h-3.5 text-zinc-500" />
                      Conversations Held
                    </span>
                    <span className="font-mono tabular-nums text-zinc-200 font-medium">
                      {profile.chatsCount} chats
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-zinc-400">
                      <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500" />
                      Tasks Completed
                    </span>
                    <span className="font-mono tabular-nums text-zinc-200 font-medium">
                      {profile.tasksCompletedCount} tasks
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-zinc-400">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      Platform Member Since
                    </span>
                    <span className="text-zinc-200 font-medium">
                      {memberYear}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
