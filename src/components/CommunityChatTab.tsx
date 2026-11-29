import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Sparkles,
  Code,
  Send,
  Users,
  Search,
  Hash,
  Loader2,
  Circle,
  Clock,
  User,
  Shield,
  Smile,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  LogIn,
} from 'lucide-react';
import {
  CommunityRoom,
  ChatMessage,
  DirectChatSummary,
  DEFAULT_COMMUNITY_ROOMS,
  subscribeToCommunityRooms,
  subscribeToCommunityMessages,
  sendCommunityMessage,
  subscribeToUserDirectChats,
  subscribeToDirectMessages,
  sendDirectMessage,
  getCanonicalChatId,
} from '../lib/chat.ts';

interface CommunityChatTabProps {
  currentUser: any;
  targetDirectUser?: {
    uid: string;
    displayName: string | null;
    email?: string | null;
    photoUrl?: string | null;
  } | null;
  onClearTargetDirectUser?: () => void;
  onViewUserProfile?: (uid: string) => void;
  onRequireSignIn?: () => void;
}

export const CommunityChatTab: React.FC<CommunityChatTabProps> = ({
  currentUser,
  targetDirectUser,
  onClearTargetDirectUser,
  onViewUserProfile,
  onRequireSignIn,
}) => {
  // Navigation / active target
  const [activeMode, setActiveMode] = useState<'rooms' | 'direct'>('rooms');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('general');
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [activeRecipient, setActiveRecipient] = useState<{
    uid: string;
    displayName: string | null;
    email?: string | null;
    photoUrl?: string | null;
  } | null>(null);
  // Responsive mobile pane view: 'list' shows channel/chat list, 'chat' shows full-page message thread
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>('list');

  // Data states
  const [rooms, setRooms] = useState<CommunityRoom[]>(DEFAULT_COMMUNITY_ROOMS);
  const [directChats, setDirectChats] = useState<DirectChatSummary[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(true);
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const quickEmojis = ['👍', '🔥', '🚀', '❤️', '✨', '💡', '👋', '🎉'];

  // Scroll to bottom
  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  };

  useEffect(() => {
    scrollToBottom(false);
  }, [messages]);

  // Handle external direct message target prop (e.g. from user profile or friends list)
  useEffect(() => {
    if (targetDirectUser && currentUser) {
      setActiveMode('direct');
      setActiveRecipient(targetDirectUser);
      const canonical = getCanonicalChatId(currentUser.uid, targetDirectUser.uid);
      setSelectedChatId(canonical);
      setMobilePane('chat');
      onClearTargetDirectUser?.();
    }
  }, [targetDirectUser, currentUser, onClearTargetDirectUser]);

  // Subscribe to community rooms list
  useEffect(() => {
    const unsubscribe = subscribeToCommunityRooms((fetchedRooms) => {
      setRooms(fetchedRooms.length > 0 ? fetchedRooms : DEFAULT_COMMUNITY_ROOMS);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to direct chats list
  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsubscribe = subscribeToUserDirectChats(currentUser.uid, (chats) => {
      setDirectChats(chats);
    });
    return () => unsubscribe();
  }, [currentUser?.uid]);

  // Subscribe to messages of active room or direct chat
  useEffect(() => {
    setIsLoadingMessages(true);
    setMessages([]);

    let unsubscribe: () => void;

    if (activeMode === 'rooms' && selectedRoomId) {
      unsubscribe = subscribeToCommunityMessages(selectedRoomId, (msgs) => {
        setMessages(msgs);
        setIsLoadingMessages(false);
      });
    } else if (activeMode === 'direct' && selectedChatId) {
      unsubscribe = subscribeToDirectMessages(selectedChatId, (msgs) => {
        setMessages(msgs);
        setIsLoadingMessages(false);
      });
    } else {
      setIsLoadingMessages(false);
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeMode, selectedRoomId, selectedChatId]);

  // Handle message send
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSending || !currentUser) return;

    setIsSending(true);
    setInputText('');
    setShowEmojiPicker(false);

    try {
      if (activeMode === 'rooms') {
        await sendCommunityMessage(selectedRoomId, currentUser, trimmed);
      } else if (activeMode === 'direct' && activeRecipient) {
        await sendDirectMessage(currentUser, activeRecipient, trimmed);
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      // restore text on error
      setInputText(trimmed);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  };

  // Add emoji
  const handleAddEmoji = (emoji: string) => {
    setInputText((prev) => prev + emoji);
    setShowEmojiPicker(false);
    inputRef.current?.focus();
  };

  // Format timestamp nicely
  const formatTime = (timestamp: number) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return (
      date.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
      ' ' +
      date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );
  };

  const activeRoom = rooms.find((r) => r.id === selectedRoomId);

  return (
    <div className="flex flex-1 h-full w-full border-0 sm:border border-zinc-800 rounded-none sm:rounded-2xl overflow-hidden bg-zinc-950/60 shadow-none sm:shadow-xl">
      {/* ================= LEFT SIDEBAR ================= */}
      <div className={`flex-col bg-zinc-950/90 shrink-0 ${
        mobilePane === 'list'
          ? 'flex w-full sm:w-72 sm:border-r border-zinc-800'
          : 'hidden sm:flex sm:w-72 sm:border-r border-zinc-800'
      }`}>
        {/* Mode Switcher Tabs */}
        <div className="p-3 border-b border-zinc-800/80 bg-zinc-900/40">
          <div className="grid grid-cols-2 p-1 bg-zinc-950 rounded-xl border border-zinc-800 text-xs font-semibold">
            <button
              onClick={() => setActiveMode('rooms')}
              className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMode === 'rooms'
                  ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Channels</span>
            </button>
            <button
              onClick={() => setActiveMode('direct')}
              className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMode === 'direct'
                  ? 'bg-amber-500 text-zinc-950 font-bold shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Direct DMs</span>
            </button>
          </div>
        </div>

        {/* Sidebar Item List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 scrollbar-thin scrollbar-thumb-zinc-800">
          {activeMode === 'rooms' ? (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                Community Topics
              </div>
              {rooms.map((room) => {
                const isSelected = selectedRoomId === room.id;
                return (
                  <button
                    key={room.id}
                    onClick={() => {
                      setSelectedRoomId(room.id);
                      setMobilePane('chat');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-2.5 cursor-pointer group ${
                      isSelected
                        ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                        : 'hover:bg-zinc-900 border border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                        isSelected
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-800 text-zinc-400 group-hover:text-zinc-200'
                      }`}
                    >
                      #
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold tracking-tight truncate">
                        {room.name}
                      </div>
                      <div className="text-[10px] text-zinc-500 line-clamp-1 leading-tight mt-0.5">
                        {room.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1">
              <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 flex items-center justify-between">
                <span>Recent Conversations</span>
                <span className="font-mono text-zinc-400">{directChats.length}</span>
              </div>

              {directChats.length === 0 ? (
                <div className="py-12 px-3 text-center text-xs text-zinc-500 space-y-2">
                  <MessageSquare className="w-6 h-6 text-zinc-600 mx-auto opacity-60" />
                  <p>No active conversations yet.</p>
                  <p className="text-[11px] text-zinc-600">
                    Visit the Friends or Discover tab and click "Message" to start a chat!
                  </p>
                </div>
              ) : (
                directChats.map((chat) => {
                  const otherUid = chat.participants.find((id) => id !== currentUser?.uid);
                  const otherDetails = otherUid ? chat.participantDetails?.[otherUid] : null;
                  const isSelected = selectedChatId === chat.id;

                  return (
                    <button
                      key={chat.id}
                      onClick={() => {
                        setSelectedChatId(chat.id);
                        if (otherUid) {
                          setActiveRecipient({
                            uid: otherUid,
                            displayName: otherDetails?.displayName || null,
                            email: otherDetails?.email || null,
                            photoUrl: otherDetails?.photoUrl || null,
                          });
                        }
                        setMobilePane('chat');
                      }}
                      className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center gap-2.5 cursor-pointer group ${
                        isSelected
                          ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300'
                          : 'hover:bg-zinc-900 border border-transparent text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {otherDetails?.photoUrl ? (
                        <img
                          src={otherDetails.photoUrl}
                          alt="Avatar"
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-lg object-cover border border-zinc-700 bg-zinc-800 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 font-bold text-xs shrink-0">
                          {(otherDetails?.displayName?.[0] || otherDetails?.email?.[0] || 'U').toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold tracking-tight text-zinc-200 truncate">
                            {otherDetails?.displayName || 'Insight Member'}
                          </span>
                          <span className="text-[9px] text-zinc-500 font-mono shrink-0">
                            {formatTime(chat.updatedAt)}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                          {chat.lastSenderId === currentUser?.uid ? 'You: ' : ''}
                          {chat.lastMessage || 'Started a conversation'}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* User Identity Footer */}
        <div className="p-3 border-t border-zinc-800/80 bg-zinc-900/30 flex items-center gap-2.5 text-xs">
          <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-zinc-300 truncate">
              {currentUser?.displayName || currentUser?.email || 'Guest User'}
            </div>
            <div className="text-[10px] text-emerald-400/80 font-mono">Live Firestore Synced</div>
          </div>
        </div>
      </div>

      {/* ================= RIGHT MAIN CHAT VIEW ================= */}
      <div className={`flex-1 flex flex-col bg-zinc-950/30 min-w-0 ${
        mobilePane === 'chat' ? 'flex w-full' : 'hidden sm:flex'
      }`}>
        {/* Chat Header */}
        <div className="px-3 sm:px-5 py-3 border-b border-zinc-800 bg-zinc-950/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            {/* Mobile Back Button to return to Channel / DM list */}
            <button
              type="button"
              onClick={() => setMobilePane('list')}
              className="sm:hidden flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-amber-400 font-semibold text-xs hover:bg-zinc-800 active:scale-95 transition-all mr-1 shrink-0 cursor-pointer shadow-xs"
              title="Back to Channels / Chats"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="text-[11px]">{activeMode === 'rooms' ? 'Channels' : 'Chats'}</span>
            </button>
            {activeMode === 'rooms' ? (
              <>
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold text-sm shrink-0">
                  #
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs text-zinc-100 flex items-center gap-1.5">
                    <span>{activeRoom?.name || 'Channel'}</span>
                    <span className="text-[10px] font-normal text-zinc-500 px-1.5 py-0.2 rounded-md bg-zinc-900 border border-zinc-800">
                      Public
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate mt-0.5">
                    {activeRoom?.description}
                  </div>
                </div>
              </>
            ) : activeRecipient ? (
              <>
                {activeRecipient.photoUrl ? (
                  <img
                    src={activeRecipient.photoUrl}
                    alt="Recipient"
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-xl object-cover border border-zinc-700 bg-zinc-800 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 font-bold text-xs shrink-0">
                    {(activeRecipient.displayName?.[0] || activeRecipient.email?.[0] || 'U').toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-bold text-xs text-zinc-100 flex items-center gap-2">
                    <span className="truncate">
                      {activeRecipient.displayName || 'Direct Message'}
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono truncate">
                    {activeRecipient.email || 'Direct 1-on-1'}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xs text-zinc-400">Select a contact to start chatting</div>
            )}
          </div>

          {activeMode === 'direct' && activeRecipient && onViewUserProfile && (
            <button
              onClick={() => onViewUserProfile(activeRecipient.uid)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              View Profile
            </button>
          )}
        </div>

        {/* Message Thread Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-zinc-800">
          {isLoadingMessages ? (
            <div className="h-full flex flex-col items-center justify-center text-xs text-zinc-500 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              <span>Connecting live stream...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-zinc-500 max-w-sm mx-auto space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="font-semibold text-zinc-300">
                {activeMode === 'rooms'
                  ? `Welcome to #${activeRoom?.name || 'Channel'}!`
                  : 'Start of your direct message history'}
              </p>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                {activeMode === 'rooms'
                  ? 'Be the first to post a message in this topic room for all community members to see.'
                  : `Send a hello to ${activeRecipient?.displayName || 'your friend'} to begin direct real-time chatting.`}
              </p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const isOwnMessage = msg.senderId === currentUser?.uid;
              const prevMsg = index > 0 ? messages[index - 1] : null;
              const isSameSenderAsPrev = prevMsg && prevMsg.senderId === msg.senderId;

              return (
                <div
                  key={msg.id || index}
                  className={`flex gap-2.5 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                >
                  {/* Left Avatar for other users */}
                  {!isOwnMessage && (
                    <div className="shrink-0 mt-0.5">
                      {msg.senderPhoto ? (
                        <img
                          src={msg.senderPhoto}
                          alt={msg.senderName}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-lg object-cover border border-zinc-700 bg-zinc-800"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-[10px] text-zinc-300 font-bold">
                          {(msg.senderName?.[0] || 'U').toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Message Bubble Container */}
                  <div className={`max-w-[80%] sm:max-w-[70%] ${isOwnMessage ? 'items-end' : 'items-start'}`}>
                    {!isOwnMessage && !isSameSenderAsPrev && (
                      <div className="text-[10px] font-semibold text-zinc-400 mb-1 ml-1 flex items-center gap-1.5">
                        <span
                          onClick={() => onViewUserProfile?.(msg.senderId)}
                          className="hover:text-amber-400 cursor-pointer transition-colors"
                        >
                          {msg.senderName}
                        </span>
                        <span className="text-[9px] text-zinc-600 font-mono">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed break-words shadow-xs ${
                        isOwnMessage
                          ? 'bg-amber-500 text-zinc-950 font-medium rounded-br-xs'
                          : 'bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-bl-xs'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {isOwnMessage && (
                      <div className="text-[9px] text-zinc-500 font-mono text-right mt-0.5 mr-1">
                        {formatTime(msg.createdAt)}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input Bar */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-950/80 relative">
          {/* Quick Emoji Bar */}
          {showEmojiPicker && (
            <div className="absolute bottom-16 left-4 bg-zinc-900 border border-zinc-800 rounded-xl p-2 shadow-2xl flex items-center gap-1.5 z-20">
              {quickEmojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleAddEmoji(emoji)}
                  className="p-1.5 hover:bg-zinc-800 rounded-lg text-sm cursor-pointer transition-transform hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {!currentUser ? (
            <div className="p-3 bg-zinc-900/90 border border-zinc-800/80 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
              <div className="text-zinc-300 text-center sm:text-left">
                <span className="font-semibold text-zinc-100">Browsing in read-only mode.</span>{' '}
                <span className="text-zinc-400">Sign in to post messages and chat directly with peers.</span>
              </div>
              <button
                type="button"
                onClick={() => onRequireSignIn?.()}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold rounded-lg transition-all flex items-center gap-1.5 shrink-0 shadow-xs cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In with Google</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="p-2 text-zinc-400 hover:text-amber-400 hover:bg-zinc-800/80 rounded-xl transition-colors cursor-pointer"
                title="Add Emoji"
              >
                <Smile className="w-4 h-4" />
              </button>

              <input
                ref={inputRef}
                type="text"
                placeholder={
                  activeMode === 'rooms'
                    ? `Message #${activeRoom?.name || 'Channel'}...`
                    : activeRecipient
                    ? `Message ${activeRecipient.displayName || 'friend'}...`
                    : 'Select a conversation...'
                }
                value={inputText}
                onChange={(e) => setInputText(e.target.value.slice(0, 1000))}
                disabled={activeMode === 'direct' && !activeRecipient}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isSending || (activeMode === 'direct' && !activeRecipient)}
                className="p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:hover:bg-amber-500 text-zinc-950 font-bold transition-all cursor-pointer shadow-md shadow-amber-500/10 flex items-center justify-center"
                title="Send Message"
              >
                {isSending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
