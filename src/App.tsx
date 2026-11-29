import React, { useState, useRef, useEffect, useMemo } from 'react';
import { 
  Send, Sparkles, User, Loader2, Copy, Check, Plus, Trash2, 
  MessageSquare, PanelLeftClose, PanelLeftOpen, ChevronDown, ChevronRight, Tv,
  Cpu, Pin, Brain, Zap, Lock, Mail, Key, LogOut, 
  Cloud, Database, AlertTriangle, ClipboardCheck, Clipboard,
  Volume2, VolumeX, X, Paperclip, FileText, Music, Search, Play, Pause, Volume1, ListMusic,
  SkipBack, SkipForward, ArrowLeft, Disc, Layers, Image,
  Bell, BellOff, ExternalLink, Calendar, Video, VideoOff, Upload, StickyNote,
  QrCode, Briefcase, Heart, Compass, HelpCircle, Smartphone, Monitor,
  SlidersHorizontal, MoreHorizontal, MessageSquareHeart, Users
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import { Message, ChatSession, UserApiKeys } from './types';
import { cn } from './lib/utils';
import { saveVideoToIndexedDB, getVideoFromIndexedDB } from './lib/videoStorage';
import { renderTextWithEmojis } from './lib/emoji';
import { isAdultContent, isAffirmativeConfirmation, isNegativeConfirmation } from './lib/moderation';
import { SmoothMessageText } from './components/SmoothMessageText';
import { WavingLightText } from './components/WavingLightText';
import { ImageGenerationSkeleton } from './components/ImageGenerationSkeleton';
import { LiveNotificationBanner, LocationFeedData } from './components/LiveNotificationBanner';
import { CrisisSupportBanner } from './components/CrisisSupportBanner';
import { detectCrisisIntent, checkAndSanitizeBotReply } from './lib/crisisSupport';
import { parseTaskIntent, type TaskItem } from './components/SidebarTaskArea';
import { ApiKeyModal } from './components/ApiKeyModal';
import { FeedbackModal } from './components/FeedbackModal';
import { SocialHubModal } from './components/SocialHubModal';
import { LiveCameraModal } from './components/LiveCameraModal';
import { BluetoothModal, type BluetoothDeviceInfo } from './components/BluetoothModal';
import { CleanBrowserModal } from './components/CleanBrowserModal';
import { Radio, MapPin, Bluetooth, Globe } from 'lucide-react';
import { generateRandomUuid } from './lib/supabase';
import { GoogleWorkspaceHub, WorkspaceTab } from './components/GoogleWorkspaceHub';
import { useDeviceDetection } from './utils/deviceCookie';
import { updateMusicThumbnailColor } from './utils/musicColorExtractor';
import { WorkspaceErrorBoundary } from './components/WorkspaceErrorBoundary';
import { ChatInputBox, ChatInputBoxHandle } from './components/ChatInputBox';
import { 
  createGoogleTask, 
  createCalendarEvent, 
  updateGoogleTaskStatus, 
  deleteGoogleTask, 
  createGoogleDoc,
  KeepNoteItem 
} from './lib/workspace';
import { auth, googleSignIn, logoutGoogle, onAuthStateChanged, db, handleFirestoreError, OperationType, getAccessToken } from './lib/firebase';
import { cloudSqlApi } from './lib/cloudsql-client';
import { doc as firestoreDoc, setDoc, deleteDoc as firestoreDeleteDoc, getDocs, collection as firestoreCollection } from 'firebase/firestore';
import insightLogo from './assets/images/app_logo_hook_1790818119587.jpg';

const LOGO_SRC = insightLogo || '/logo.jpg';
const APP_BACKGROUND_IMAGE = '/assets/aistudio/upside_down_with_a_white_outline_and_no_colour-removebg-preview_fc3b4bd9.png';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
    }
  }
} as const;

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.97 },
  show: { 
    opacity: 1, 
    y: 0, 
    scale: 1,
    transition: {
      type: "spring" as const,
      stiffness: 140,
      damping: 18,
      mass: 0.8
    }
  },
  exit: { 
    opacity: 0, 
    scale: 0.95, 
    transition: { duration: 0.15 } 
  }
} as const;

const glassRevealContainerVariants = {
  hidden: {
    opacity: 0
  },
  visible: {
    opacity: 1
  }
} as const;

const glassRevealItemVariants = {
  hidden: { 
    filter: "blur(12px)", 
    opacity: 0, 
    y: -15 
  },
  visible: (customIndex: number) => {
    // Generate a pseudo-random deterministic delay to create an irregular natural dripping timing
    const irregularOffset = (Math.sin(customIndex * 9.8) + 1) * 0.12; 
    const baseDelay = customIndex * 0.08;
    return { 
      filter: ["blur(12px)", "blur(1px)", "blur(6px)", "blur(0px)"], 
      opacity: [0.15, 0.95, 0.45, 1], 
      y: [-15, 8, -2, 0],
      transition: {
        duration: 0.95,
        times: [0, 0.35, 0.7, 1],
        ease: ["easeOut", "easeIn", "easeOut"] as any,
        delay: baseDelay + irregularOffset
      }
    };
  }
};

interface FocusTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  url: string;
  genre?: string;
  badge?: string;
  isLyric?: boolean;
  isPhonk?: boolean;
  isOfficialMV?: boolean;
  youtubeId: string;
  thumbnail?: string;
  isPlaylist?: boolean;
}

const FOCUS_TRACKS: FocusTrack[] = [
  { 
    id: 'track-lofi-1', 
    title: '1 A.M Study Session (Chill Lo-Fi Beats)', 
    artist: 'Lofi Girl Focus', 
    duration: '2:40', 
    url: '/audio/track1.mp3', 
    genre: 'Lofi Beats',
    badge: 'LOFI',
    youtubeId: 'lTRiuFIWV54',
    thumbnail: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=300&q=80'
  },
  { 
    id: 'track-lofi-2', 
    title: 'Midnight Focus Melody (Chill Beats)', 
    artist: 'Chill Study Lab', 
    duration: '2:15', 
    url: '/audio/track2.mp3', 
    genre: 'Lofi Beats',
    badge: 'FOCUS',
    youtubeId: '5qap5aO4i9A',
    thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80'
  },
  { 
    id: 'track-noise-3', 
    title: 'Deep Focus Pink Noise Ambience', 
    artist: 'Sound Wave Acoustic', 
    duration: '0:30', 
    url: '/audio/track3.mp3', 
    genre: 'Soundscape',
    badge: 'AMBIENCE',
    youtubeId: '',
    thumbnail: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&q=80'
  },
  { 
    id: 'track-theta-4', 
    title: 'Theta Wave Meditation 220Hz', 
    artist: 'Zen Meditation Lab', 
    duration: '0:30', 
    url: '/audio/track4.mp3', 
    genre: 'Meditation',
    badge: 'ZEN',
    youtubeId: '',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&q=80'
  },
  { 
    id: 'yt-phonk-1', 
    title: 'Murder In My Mind (Remix)', 
    artist: 'Kordhell', 
    duration: '2:25', 
    url: '/audio/track1.mp3', 
    genre: 'Phonk Music',
    badge: 'PHONK',
    isPhonk: true,
    youtubeId: 'w-sQRS-Mun8',
    thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80'
  },
  { 
    id: 'yt-phonk-2', 
    title: 'Close Eyes (Phonk Beats)', 
    artist: 'DVRST', 
    duration: '2:12', 
    url: '/audio/track2.mp3', 
    genre: 'Phonk Music',
    badge: 'PHONK',
    isPhonk: true,
    youtubeId: 'YTCSXj8y75A',
    thumbnail: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300&q=80'
  },
  { 
    id: 'yt-lyrics-1', 
    title: 'Viva La Vida (Acoustic Study)', 
    artist: 'Coldplay', 
    duration: '4:02', 
    url: '/audio/track1.mp3', 
    genre: 'Lyrics Video',
    badge: 'LYRICS',
    isLyric: true,
    youtubeId: 'dvgZkm1xWPE',
    thumbnail: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&q=80'
  },
  { 
    id: 'yt-lyrics-2', 
    title: 'Bones (Official Focus Mix)', 
    artist: 'Imagine Dragons', 
    duration: '2:45', 
    url: '/audio/track2.mp3', 
    genre: 'Lyrics Video',
    badge: 'LYRICS',
    isLyric: true,
    youtubeId: 'TO-_3tck2tg',
    thumbnail: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&q=80'
  },
  { 
    id: 'yt-mv-1', 
    title: 'Blinding Lights (Ambient Mix)', 
    artist: 'The Weeknd', 
    duration: '4:20', 
    url: '/audio/track1.mp3', 
    genre: 'Music Video',
    badge: 'OFFICIAL MV',
    isOfficialMV: true,
    youtubeId: '4NRXx6U8ABQ',
    thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80'
  },
  { 
    id: 'yt-mv-2', 
    title: 'Cornfield Chase (Interstellar OST)', 
    artist: 'Hans Zimmer', 
    duration: '2:06', 
    url: '/audio/track2.mp3', 
    genre: 'Music Video',
    badge: 'OFFICIAL MV',
    isOfficialMV: true,
    youtubeId: '1V_xRb0x9aw',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=300&q=80'
  }
];

// Helper to guarantee ultra high-definition (1080p/1440p) resolution for all artwork and wallpaper backdrops
const getTopQualityArtworkUrl = (track: any): string => {
  if (!track) return '';
  const ytId = track.youtubeId || (typeof track.id === 'string' && !track.id.startsWith('pl-') && track.id.replace('yt-', '').length === 11 ? track.id.replace('yt-', '') : null);
  
  if (ytId) {
    // 1080p Full HD artwork for YouTube videos
    return `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`;
  }
  
  let thumb = track.thumbnail || (track as any)?.artwork || '';
  if (typeof thumb === 'string') {
    if (thumb.includes('unsplash.com')) {
      // 1440p / 2K crystal-clear Unsplash rendering
      thumb = thumb.replace(/([?&])w=\d+/, '$1w=2560').replace(/([?&])q=\d+/, '$1q=95');
      if (!thumb.includes('w=2560')) thumb += (thumb.includes('?') ? '&' : '?') + 'w=2560&q=95&auto=format';
    } else if (thumb.includes('ytimg.com') || thumb.includes('googleusercontent.com')) {
      thumb = thumb
        .replace('/hqdefault.jpg', '/maxresdefault.jpg')
        .replace('/mqdefault.jpg', '/maxresdefault.jpg')
        .replace('/sddefault.jpg', '/maxresdefault.jpg')
        .replace('/default.jpg', '/maxresdefault.jpg')
        .replace(/=s\d+/, '=s2048')
        .replace(/=w\d+-h\d+/, '=w2560-h1440');
    }
  }
  return thumb;
};

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('tasks');
  const [isSyncing, setIsSyncing] = useState(false);

  // Manual Backup / Cloud SQL Sync States
  const [backupSuccess, setBackupSuccess] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Listen to Firebase Auth & synchronize user + sessions with Cloud SQL
  useEffect(() => {
    try {
      const unsubscribe = onAuthStateChanged(auth, async (u) => {
        setFirebaseUser(u);
        if (u) {
          try {
            // 1. Sync User to Cloud SQL
            await cloudSqlApi.syncUser();

            // 2. Fetch and merge Cloud SQL sessions
            setIsSyncing(true);
            const remoteSessions = await cloudSqlApi.getSessions();
            if (remoteSessions && remoteSessions.length > 0) {
              setSessions(prev => {
                const combined = [...remoteSessions];
                prev.forEach(p => {
                  if (!combined.some(c => c.id === p.id)) {
                    combined.push(p);
                  }
                });
                try {
                  localStorage.setItem('warm_ai_sessions', JSON.stringify(combined));
                } catch (e) {}
                return combined;
              });
            }

            // 3. Firestore Tasks sync
            const tasksPath = `users/${u.uid}/tasks`;
            const tasksCol = firestoreCollection(db, 'users', u.uid, 'tasks');
            getDocs(tasksCol).then((snapshot) => {
              if (!snapshot.empty) {
                const remoteTasks: TaskItem[] = [];
                snapshot.forEach((d) => {
                  remoteTasks.push({ id: d.id, ...d.data() } as TaskItem);
                });
                setTasks(prev => {
                  const combined = [...remoteTasks];
                  prev.forEach(p => {
                    if (!combined.some(c => c.id === p.id)) {
                      combined.push(p);
                    }
                  });
                  return combined;
                });
              }
            }).catch(err => {
              console.warn('Firebase tasks fetch warning:', err);
              handleFirestoreError(err, OperationType.LIST, tasksPath);
            });
          } catch (err: any) {
            console.warn('Cloud SQL initial sync warning:', err);
          } finally {
            setIsSyncing(false);
          }
        }
      });
      return () => unsubscribe();
    } catch (e) {
      console.warn('Firebase onAuthStateChanged error:', e);
    }
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const userCred = await googleSignIn();
      if (userCred?.user) {
        setFirebaseUser(userCred.user);
        await cloudSqlApi.syncUser();
        // Sync sessions immediately
        const synced = await cloudSqlApi.syncAllSessions(sessions);
        if (synced && synced.length > 0) {
          setSessions(synced);
          try {
            localStorage.setItem('warm_ai_sessions', JSON.stringify(synced));
          } catch (e) {}
        }
        setBackupSuccess("Google sign in successful! Cloud SQL database connected.");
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
        console.error("Google sign in error:", err);
        setAuthError(err?.message || "Failed to sign in with Google.");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutGoogle();
      setFirebaseUser(null);
      setBackupSuccess(null);
    } catch (err: any) {
      console.error("Sign out error:", err);
    }
  };

  const handleManualBackup = async () => {
    if (!firebaseUser) return;
    setBackupLoading(true);
    setBackupSuccess(null);
    setBackupError(null);
    try {
      const synced = await cloudSqlApi.syncAllSessions(sessions);
      if (synced && synced.length > 0) {
        setSessions(synced);
        try {
          localStorage.setItem('warm_ai_sessions', JSON.stringify(synced));
        } catch (e) {}
      }
      setBackupSuccess(`Successfully synchronized ${synced.length} chats with Cloud SQL (asia-southeast1)!`);
    } catch (err: any) {
      console.error("Manual Cloud SQL backup failed:", err);
      setBackupError(err.message || "Failed to backup chats to Cloud SQL.");
    } finally {
      setBackupLoading(false);
    }
  };

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem('warm_ai_sessions');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to load sessions', e);
    }
    return [];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      const savedActive = localStorage.getItem('warm_ai_active_session_id');
      if (savedActive) return savedActive;
    } catch (e) {}
    return 'welcome';
  });

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const savedActive = localStorage.getItem('warm_ai_active_session_id');
      const savedSessions = localStorage.getItem('warm_ai_sessions');
      if (savedActive && savedSessions) {
        const parsedSessions: ChatSession[] = JSON.parse(savedSessions);
        const current = parsedSessions.find(s => s.id === savedActive);
        if (current) return current.messages;
      }
    } catch (e) {}
    return [
      {
        id: 'welcome',
        role: 'model',
        text: 'Hello! I am Insight AI. I am here to help you think through complex problems, write clearly, explore creative ideas, or simply have a thoughtful conversation. What is on your mind today?'
      }
    ];
  });

  // Automatic Cookie-based Device Detection (Phone vs Big Screen)
  const device = useDeviceDetection();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const width = window.innerWidth;
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
        const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent);
        const isPhone = width < 768 || (isMobileUA && width < 840);
        // Default to collapsed only on phone screens; PC screens and desktops always default to open!
        return isPhone;
      }
      return false;
    } catch (e) {
      return false;
    }
  });

  const chatInputRef = useRef<ChatInputBoxHandle>(null);
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);

  const getFlowSpeed = () => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.role === 'model') {
        if (msg.text.includes('FLOW_SLOW')) return 'slow';
        if (msg.text.includes('FLOW_FAST')) return 'fast';
        if (msg.text.includes('FLOW_NORMAL')) return 'normal';
      }
    }
    return 'normal';
  };
  
  // Global upgrade tier states and helper actions
  const [isAppGloballyUpgraded, setIsAppGloballyUpgraded] = useState(false);
  const [isPaymentCardExpanded, setIsPaymentCardExpanded] = useState<boolean>(true);
  const [isUpgradeBannerDismissed, setIsUpgradeBannerDismissed] = useState(() => {
    try {
      const saved = sessionStorage.getItem('warm_ai_upgrade_banner_dismissed');
      return saved === 'true';
    } catch (e) {
      return false;
    }
  });
  const [isRequesting, setIsRequesting] = useState(false);
  const [requestStatusMessage, setRequestStatusMessage] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [preferredPlatform, setPreferredPlatform] = useState("PayPal (Global)");
  const [isUpiQrModalOpen, setIsUpiQrModalOpen] = useState(false);
  const [copiedUpiId, setCopiedUpiId] = useState(false);

  // YouTube Channel Subscription status & Toast state
  const [isYoutubeSubscribed, setIsYoutubeSubscribed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('insight_youtube_subscribed') === 'true';
    } catch {
      return false;
    }
  });

  const [youtubeToast, setYoutubeToast] = useState<{ show: boolean; message: string }>({
    show: false,
    message: ''
  });
  const youtubeToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleYoutubeSubscribeClick = () => {
    setIsYoutubeSubscribed(true);
    try {
      localStorage.setItem('insight_youtube_subscribed', 'true');
    } catch (e) {}

    if (youtubeToastTimeoutRef.current) {
      clearTimeout(youtubeToastTimeoutRef.current);
    }
    setYoutubeToast({
      show: true,
      message: 'Thank you for subscribing to @uniuni-u3v on YouTube! 🎉 Your subscription has been verified.'
    });
    youtubeToastTimeoutRef.current = setTimeout(() => {
      setYoutubeToast({ show: false, message: '' });
    }, 5000);
  };

  // Quota & Rate Limit State - disables chatbox when limits are reached
  const [isQuotaReached, setIsQuotaReached] = useState(false);

  // 18+ Adult Content Confirmation State - remembered across messages and sessions
  const [isAdultContentConfirmed, setIsAdultContentConfirmed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('insight_adult_content_confirmed') === 'true';
    } catch {
      return false;
    }
  });
  const [pendingAdultPrompt, setPendingAdultPrompt] = useState<{ promptText: string; files?: any[] } | null>(null);

  // Background Music Player States
  const [isMusicOpen, setIsMusicOpen] = useState(false);
  const [musicSearchMode, setMusicSearchMode] = useState<'tracks' | 'channels' | 'playlists'>('tracks');
  const [musicCategory, setMusicCategory] = useState<'all' | 'lyrics' | 'phonk' | 'mv' | 'lofi'>('all');
  const [musicSearchQuery, setMusicSearchQuery] = useState('');
  const [musicTracks, setMusicTracks] = useState<any[]>(FOCUS_TRACKS);
  const [musicChannels, setMusicChannels] = useState<any[]>([]);
  const [musicPlaylists, setMusicPlaylists] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<any | null>(null);
  const [channelPlaylists, setChannelPlaylists] = useState<any[]>([]);
  const [channelVideos, setChannelVideos] = useState<any[]>([]);
  const [channelTab, setChannelTab] = useState<'playlists' | 'videos'>('playlists');
  const [isLoadingChannel, setIsLoadingChannel] = useState(false);
  const [isSearchingMusic, setIsSearchingMusic] = useState(false);
  const musicTracksRef = useRef<any[]>(FOCUS_TRACKS);

  // Client-side guard: filter out any shorts or non-music videos
  const filterMusicOnly = (tracks: any[]) => {
    if (!Array.isArray(tracks)) return [];
    return tracks.filter(track => {
      const t = (track.title || '').toLowerCase();
      const d = (track.duration || '').toLowerCase();
      // Exclude Shorts
      if (t.includes('#short') || t.includes('#shorts') || /\bshorts?\b/i.test(t)) return false;
      if (d.includes('short')) return false;
      // Exclude obvious non-music content
      if (/\b(gameplay|walkthrough|lets play|let's play|vlog|daily vlog|reaction|reacts to|unboxing|podcast|episode|tutorial|prank|fails compilation|speedrun|roblox|minecraft|fortnite)\b/i.test(t)) return false;
      return true;
    });
  };

  // Background MP4 Video Wallpaper State
  const [isWallpaperMode, setIsWallpaperMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('insight_wallpaper_mode');
      return saved !== null ? saved === 'true' : true;
    } catch (e) {
      return true;
    }
  });
  const [backgroundVideoUrl, setBackgroundVideoUrl] = useState<string | null>(null);
  const [isVideoMuted, setIsVideoMuted] = useState<boolean>(true);
  const [videoNotification, setVideoNotification] = useState<string | null>(null);
  const backgroundVideoRef = useRef<HTMLVideoElement | null>(null);
  const videoFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ytPlayerState, setYtPlayerState] = useState<number>(-1);

  // Restore user uploaded background video from IndexedDB on startup
  useEffect(() => {
    getVideoFromIndexedDB().then((blob) => {
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        setBackgroundVideoUrl(objectUrl);
      }
    }).catch(() => {});
  }, []);

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('video') && !file.name.toLowerCase().endsWith('.mp4')) {
      alert('Please select an MP4 video file.');
      return;
    }

    // 1. Instant preview via Blob URL
    const localUrl = URL.createObjectURL(file);
    setBackgroundVideoUrl(localUrl);
    setIsWallpaperMode(true);
    setVideoNotification('MP4 background video active!');
    setTimeout(() => setVideoNotification(null), 3500);

    // 2. Persist in IndexedDB for long term browser persistence
    try {
      await saveVideoToIndexedDB(file);
    } catch (err) {
      console.warn('Failed to cache video in IndexedDB:', err);
    }

    // 3. Backup to server
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        try {
          await fetch('/api/background-video', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ videoBase64: base64 })
          });
        } catch (serverErr) {
          console.warn('Failed to upload video to server:', serverErr);
        }
      };
      reader.readAsDataURL(file);
    } catch (readErr) {
      console.warn('Error reading video file:', readErr);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('insight_wallpaper_mode', String(isWallpaperMode));
    } catch (e) {}
  }, [isWallpaperMode]);

  useEffect(() => {
    musicTracksRef.current = musicTracks;
  }, [musicTracks]);

  // Handler to open and fetch a YouTube Channel's content
  const handleSelectChannel = async (channel: any) => {
    setSelectedChannel(channel);
    setIsLoadingChannel(true);
    setChannelPlaylists([]);
    setChannelVideos([]);
    try {
      const res = await fetch(`/api/music/channel-tracks?channelId=${encodeURIComponent(channel.id)}`);
      if (res.ok) {
        const data = await res.json();
        const pls = data.playlists || [];
        const vids = data.videos || [];
        setChannelPlaylists(pls);
        setChannelVideos(vids);
        if (pls.length > 0) {
          setChannelTab('playlists');
        } else {
          setChannelTab('videos');
        }
      }
    } catch (err) {
      console.error('Failed to load channel tracks:', err);
    } finally {
      setIsLoadingChannel(false);
    }
  };

  // Play a playlist
  const handlePlayPlaylist = (playlist: any, channelName?: string) => {
    if (!hasUserStartedMusic) {
      setHasUserStartedMusic(true);
    }
    const cleanYtId = playlist.youtubeId || playlist.id?.replace('pl-', '') || '';
    setCurrentTrack({
      id: playlist.id || `pl-${cleanYtId}`,
      youtubeId: cleanYtId,
      url: '',
      title: playlist.title,
      artist: channelName || playlist.artist || selectedChannel?.title || 'YouTube Playlist',
      duration: playlist.duration || playlist.videoCount || 'Playlist',
      thumbnail: playlist.thumbnail,
      isPlaylist: true
    });
    setIsPlaying(true);
  };

  // Debounced search for YouTube Music, Channels, and Playlists
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      const fetchResults = async () => {
        try {
          setIsSearchingMusic(true);
          const q = musicSearchQuery.trim();

          // If query contains a YouTube playlist link or list= parameter
          if (q.includes('list=')) {
            const res = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&type=playlists`);
            if (res.ok) {
              const data = await res.json();
              if (data?.items?.length) {
                setMusicPlaylists(data.items);
                setMusicSearchMode('playlists');
                return;
              }
            }
          }

          if (musicSearchMode === 'tracks') {
            if (!q) {
              if (musicCategory === 'phonk') {
                setMusicTracks(FOCUS_TRACKS.filter(t => t.isPhonk || t.badge === 'PHONK'));
              } else if (musicCategory === 'lyrics') {
                setMusicTracks(FOCUS_TRACKS.filter(t => t.isLyric || t.badge === 'LYRICS'));
              } else if (musicCategory === 'mv') {
                setMusicTracks(FOCUS_TRACKS.filter(t => t.isOfficialMV || t.badge === 'OFFICIAL MV'));
              } else if (musicCategory === 'lofi') {
                setMusicTracks(FOCUS_TRACKS.filter(t => t.badge === 'LOFI'));
              } else {
                setMusicTracks(FOCUS_TRACKS);
              }
              return;
            }
            const response = await fetch(`/api/music/search?q=${encodeURIComponent(q)}&category=${musicCategory}&type=tracks`);
            if (response.ok) {
              const data = await response.json();
              if (data && data.items && data.items.length > 0) {
                setMusicTracks(filterMusicOnly(data.items));
              } else {
                // Filter FOCUS_TRACKS locally if empty
                const filtered = FOCUS_TRACKS.filter(t => 
                  t.title.toLowerCase().includes(q.toLowerCase()) || 
                  t.artist.toLowerCase().includes(q.toLowerCase())
                );
                setMusicTracks(filtered.length > 0 ? filtered : FOCUS_TRACKS);
              }
            } else {
              const filtered = FOCUS_TRACKS.filter(t => 
                t.title.toLowerCase().includes(q.toLowerCase()) || 
                t.artist.toLowerCase().includes(q.toLowerCase())
              );
              setMusicTracks(filtered.length > 0 ? filtered : FOCUS_TRACKS);
            }
          } else if (musicSearchMode === 'channels') {
            const response = await fetch(`/api/music/channels?q=${encodeURIComponent(q || 'lofi')}`);
            if (response.ok) {
              const data = await response.json();
              if (data && data.channels) {
                setMusicChannels(data.channels);
              }
            }
          } else if (musicSearchMode === 'playlists') {
            const response = await fetch(`/api/music/search?q=${encodeURIComponent(q || 'focus playlist')}&category=${musicCategory}&type=playlists`);
            if (response.ok) {
              const data = await response.json();
              if (data && data.items) {
                setMusicPlaylists(data.items);
              }
            }
          }
        } catch (error) {
          console.warn("YouTube music search fetch fallback activated:", error);
          if (musicSearchMode === 'tracks') {
            const q = musicSearchQuery.trim().toLowerCase();
            const filtered = FOCUS_TRACKS.filter(t => 
              t.title.toLowerCase().includes(q) || 
              t.artist.toLowerCase().includes(q)
            );
            setMusicTracks(filtered.length > 0 ? filtered : FOCUS_TRACKS);
          }
        } finally {
          setIsSearchingMusic(false);
        }
      };

      fetchResults();
    }, 350);

    return () => clearTimeout(delayDebounce);
  }, [musicSearchQuery, musicSearchMode, musicCategory]);

  const [currentTrack, setCurrentTrack] = useState<any>(() => FOCUS_TRACKS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasUserStartedMusic, setHasUserStartedMusic] = useState(false);
  const [volume, setVolume] = useState(0.4);
  const [preMuteVolume, setPreMuteVolume] = useState(0.4);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const visualizerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dynamic Music Thumbnail Letter Backlighting Synchronization
  const [activeThumbnailColor, setActiveThumbnailColor] = useState<string>('#a1a1aa');

  useEffect(() => {
    let isCancelled = false;
    updateMusicThumbnailColor(currentTrack, isPlaying).then((palette) => {
      if (!isCancelled && palette?.dominantHex) {
        setActiveThumbnailColor(palette.dominantHex);
      }
    }).catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, [currentTrack, isPlaying]);

  // Frequency Data Visualizer animation loop
  useEffect(() => {
    const canvas = visualizerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    const numBars = 36;
    const barHeights = new Array(numBars).fill(0);
    let phase = 0;

    const render = () => {
      if (!canvas || !ctx) return;
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      phase += 0.12;

      const spacing = 1.5;
      const barWidth = (width - (numBars - 1) * spacing) / numBars;

      for (let i = 0; i < numBars; i++) {
        let targetHeight = 0;
        if (isPlaying) {
          // Dynamic math modeling frequency spectrum wave
          const multiplier = volume > 0 ? Math.sqrt(volume) : 0;
          
          // Symmetric distribution mimicking standard frequency charts (deep bass left/center, hi-hats right)
          const envelope = Math.sin((i / numBars) * Math.PI) * 0.85 + 0.15;
          const wave1 = Math.sin(phase + i * 0.35) * 0.4 + 0.6;
          const wave2 = Math.cos(phase * 0.8 - i * 0.15) * 0.3 + 0.3;
          const wave3 = Math.sin(phase * 1.5 + (i % 5) * 0.8) * 0.2;
          const randomNoise = Math.random() * 0.1;
          
          targetHeight = (wave1 + wave2 + wave3 + randomNoise) * envelope * height * 0.9 * multiplier;
          
          // Fallback minimal wiggle
          if (targetHeight < 2 && volume > 0) {
            targetHeight = 1.5 + Math.random() * 1.5;
          }
        } else {
          // Flatten when paused with a tiny decay effect
          targetHeight = 0;
        }

        // Smooth state transitions: lerp towards targetHeight
        barHeights[i] += (targetHeight - barHeights[i]) * 0.22;

        const x = i * (barWidth + spacing);
        const barH = Math.max(1, barHeights[i]);
        const y = height - barH;

        // Clean, luminous audio wave gradient
        const gradient = ctx.createLinearGradient(0, y, 0, height);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(0.5, '#d4d4d8');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0.12)');

        ctx.fillStyle = gradient;
        
        // Draw elegant rounded bars
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, barWidth, barH, 1);
        } else {
          ctx.rect(x, y, barWidth, barH);
        }
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, volume, currentTrack]);

  const currentTrackId = (currentTrack as any)?.youtubeId || (currentTrack as any)?.id?.replace('pl-', '')?.replace('yt-', '') || 'jfKfPfyJRdk';

  const sendPlayerCommand = (func: string, args: any[] = []) => {
    const iframe = document.getElementById('yt-player') as HTMLIFrameElement | null;
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage(JSON.stringify({
        event: 'command',
        func,
        args
      }), '*');
    }
  };

  const toggleMute = () => {
    if (isMuted) {
      const targetVolume = preMuteVolume > 0 ? preMuteVolume : 0.4;
      setVolume(targetVolume);
      setIsMuted(false);
    } else {
      if (volume > 0) {
        setPreMuteVolume(volume);
      }
      setVolume(0);
      setIsMuted(true);
    }
  };

  // Sync state changes with YouTube Player
  useEffect(() => {
    setCurrentTime(0);
    setDuration(0);
    setYtPlayerState(-1);
  }, [currentTrack]);

  useEffect(() => {
    if (!hasUserStartedMusic) return;
    const timer = setTimeout(() => {
      if (isPlaying) {
        sendPlayerCommand('playVideo');
      } else {
        sendPlayerCommand('pauseVideo');
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [isPlaying, currentTrack, hasUserStartedMusic]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (isMuted) {
        sendPlayerCommand('mute');
        sendPlayerCommand('setVolume', [0]);
      } else {
        sendPlayerCommand('unMute');
        sendPlayerCommand('setVolume', [volume * 100]);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [volume, isMuted, currentTrack]);

  // HTML5 direct audio playback and volume synchronization
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : Math.max(0, Math.min(1, volume));
  }, [volume, isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (currentTrack?.url) {
      if (audio.src !== currentTrack.url && !audio.src.endsWith(currentTrack.url)) {
        audio.src = currentTrack.url;
        audio.load();
      }
      if (isPlaying) {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.warn('Audio auto-play request:', e);
          });
        }
      } else {
        audio.pause();
      }
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrack]);

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.url) return;
    setCurrentTime(audio.currentTime);
    if (!isNaN(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
  };

  const handleAudioLoadedMetadata = () => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.url) return;
    if (!isNaN(audio.duration)) {
      setDuration(audio.duration);
    }
  };

  const advanceToNextTrack = () => {
    const tracks = musicTracksRef.current && musicTracksRef.current.length > 0 ? musicTracksRef.current : FOCUS_TRACKS;
    if (!tracks || tracks.length === 0) return;
    const currentId = currentTrack?.id;
    const currentYtId = currentTrack?.youtubeId;
    let currentIndex = tracks.findIndex(t => 
      (currentId && t.id === currentId) || 
      (currentYtId && (t.youtubeId === currentYtId || t.id === currentYtId || t.id === `yt-${currentYtId}`))
    );
    let nextIndex = 0;
    if (currentIndex >= 0 && tracks.length > 1) {
      nextIndex = (currentIndex + 1) % tracks.length;
    }
    const nextTrack = tracks[nextIndex] || FOCUS_TRACKS[0];
    setCurrentTrack(nextTrack);
    setIsPlaying(true);
  };

  const advanceToPrevTrack = () => {
    const tracks = musicTracksRef.current && musicTracksRef.current.length > 0 ? musicTracksRef.current : FOCUS_TRACKS;
    if (!tracks || tracks.length === 0) return;
    const currentId = currentTrack?.id;
    const currentYtId = currentTrack?.youtubeId;
    let currentIndex = tracks.findIndex(t => 
      (currentId && t.id === currentId) || 
      (currentYtId && (t.youtubeId === currentYtId || t.id === currentYtId || t.id === `yt-${currentYtId}`))
    );
    let prevIndex = 0;
    if (currentIndex > 0) {
      prevIndex = currentIndex - 1;
    } else if (currentIndex === 0) {
      prevIndex = tracks.length - 1;
    }
    const prevTrack = tracks[prevIndex] || FOCUS_TRACKS[0];
    setCurrentTrack(prevTrack);
    setIsPlaying(true);
  };

  const handleAudioEnded = () => {
    advanceToNextTrack();
  };

  // Automatic Quality Control & Caption Suppression: Lock in pristine top resolution without user prompts
  useEffect(() => {
    if (!hasUserStartedMusic) return;
    const enforceTopQuality = () => {
      sendPlayerCommand('setPlaybackQuality', ['hd1440']);
      sendPlayerCommand('setSuggestedQuality', ['hd1440']);
      sendPlayerCommand('setPlaybackQuality', ['hd1080']);
      sendPlayerCommand('setSuggestedQuality', ['hd1080']);
      sendPlayerCommand('setPlaybackQuality', ['highres']);
      sendPlayerCommand('setSuggestedQuality', ['highres']);
      sendPlayerCommand('setPlaybackQualityRange', ['hd1080', 'hd1440']);
      // Remove any closed captions / subtitles
      sendPlayerCommand('unloadModule', ['captions']);
      sendPlayerCommand('unloadModule', ['cc']);
      sendPlayerCommand('setOption', ['captions', 'track', {}]);
      sendPlayerCommand('setOption', ['cc', 'track', {}]);
    };

    const t1 = setTimeout(enforceTopQuality, 500);
    const t2 = setTimeout(enforceTopQuality, 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isPlaying, currentTrack, hasUserStartedMusic]);

  // Keep track of user's intention to play
  const isPlayingRef = useRef(isPlaying);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Listen to postMessage from YouTube Player
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.origin === 'string' && !event.origin.includes('youtube.com') && !event.origin.includes('youtube-nocookie.com')) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data) return;

        // Auto-recover from video errors or region blocks by gracefully skipping to next song
        if (data.event === 'onError' || (data.info && data.info.playerState === -1 && data.info.errorCode)) {
          console.warn("YouTube player notice encountered, advancing to next track...");
          advanceToNextTrack();
          return;
        }

        if ((data.event === 'infoDelivery' || data.event === 'initialDelivery') && data.info) {
          const info = data.info;
          if (info.currentTime !== undefined) {
            setCurrentTime(info.currentTime);
          }
          if (info.duration !== undefined) {
            setDuration(info.duration);
          }
          if (info.playerState !== undefined) {
            setYtPlayerState(info.playerState);
            if (info.playerState === 1) {
              // Playing confirmed by player
              setIsPlaying(true);
              sendPlayerCommand('unloadModule', ['captions']);
              sendPlayerCommand('unloadModule', ['cc']);
              sendPlayerCommand('setOption', ['captions', 'track', {}]);
              sendPlayerCommand('setOption', ['cc', 'track', {}]);
            } else if (info.playerState === 2) {
              // Transient pause or buffering during tab switch or sidebar toggle;
              // Do NOT terminate user's isPlaying intent
            } else if (info.playerState === 0) {
              // Track finished playing -> seamlessly advance to next song and loop!
              advanceToNextTrack();
            }
          }
        }
      } catch (err) {
        // Ignore other messages
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [currentTrack]);

  const formatTime = (timeInSecs: number): string => {
    if (isNaN(timeInSecs)) return "0:00";
    const minutes = Math.floor(timeInSecs / 60);
    const seconds = Math.floor(timeInSecs % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const targetTime = percentage * duration;
    setCurrentTime(targetTime);
    if (audioRef.current && currentTrack?.url) {
      audioRef.current.currentTime = targetTime;
    }
    sendPlayerCommand('seekTo', [targetTime, true]);
  };

  // Text-to-Speech (TTS) states
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => {
    try {
      return localStorage.getItem('warm_ai_selected_voice_uri') || '';
    } catch (e) {
      return '';
    }
  });
  const [isVoiceDropdownOpen, setIsVoiceDropdownOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const updateVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      setVoices(allVoices);
    };

    updateVoices();
    
    window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
    
    const originalOnVoicesChanged = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = updateVoices;

    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.removeEventListener('voiceschanged', updateVoices);
        window.speechSynthesis.onvoiceschanged = originalOnVoicesChanged;
      }
    };
  }, []);

  const getSelectedVoice = (): SpeechSynthesisVoice | null => {
    if (voices.length === 0) return null;
    if (selectedVoiceURI) {
      const found = voices.find(v => v.voiceURI === selectedVoiceURI);
      if (found) return found;
    }
    const defaultVoice = voices.find(v => v.default) || 
                         voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('google')) ||
                         voices.find(v => v.lang.startsWith('en')) ||
                         voices[0];
    return defaultVoice || null;
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchUpgradeStatus = async (attempts = 3, delay = 1000) => {
      for (let i = 0; i < attempts; i++) {
        try {
          const res = await fetch('/api/upgrade-status');
          if (res.ok) {
            const data = await res.json();
            if (isMounted) {
              setIsAppGloballyUpgraded(!!data.isAppGloballyUpgraded);
            }
            return;
          }
        } catch (err) {
          if (i === attempts - 1 && isMounted) {
            console.warn('Upgrade status endpoint unavailable:', err);
          } else {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        }
      }
    };
    fetchUpgradeStatus();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleRequestGlobalUpgrade = async () => {
    setIsRequesting(true);
    setRequestStatusMessage(null);
    try {
      const res = await fetch('/api/request-global-upgrade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail, preferredPlatform })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setRequestStatusMessage("Request sent to the creator! The world will upgrade as soon as he manually verifies the $1.");
      } else {
        const errorMsg = data.error || data.details || "Failed to send SMTP email. Please verify credentials.";
        setRequestStatusMessage(`Error: ${errorMsg}`);
      }
    } catch (err: any) {
      console.error('Failed to request global upgrade:', err);
      setRequestStatusMessage(`Error: ${err.message || "Failed to send request."}`);
    } finally {
      setIsRequesting(false);
    }
  };

  const [activeRequestsCount, setActiveRequestsCount] = useState(0);
  const isLoading = activeRequestsCount > 0;
  const [loadingStatus, setLoadingStatus] = useState('Assistant is thinking');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  const messagesRef = useRef<Message[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const AVAILABLE_MODELS = [
    { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', desc: 'Fast, highly capable, and intelligent companion (Vision & OCR)', type: 'gemini' },
    { id: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash', desc: 'Next-gen balanced reasoning and speed (Vision & OCR)', type: 'gemini' },
    { id: 'gemini-flash-latest', name: 'Gemini Flash Latest', desc: 'Latest flash model alias with image recognition', type: 'gemini' },
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Lite', desc: 'Ultra-fast response model with vision support', type: 'gemini' },
    { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro', desc: 'Advanced reasoning, deep vision & maximum quality', type: 'gemini' },
    { id: 'kimi', name: 'Kimi Chat', desc: 'Moonshot ultra-smart, long-context assistant', type: 'kimi' },
    { id: 'groq', name: 'Groq LLaMA 3.3', desc: 'Ultra-fast LPU generation by Groq', type: 'groq' },
    { id: 'deepseek', name: 'DeepSeek Chat', desc: 'High-quality reasoning and direct conversation', type: 'deepseek' },
  ];

  const [selectedModel, setSelectedModel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('warm_ai_selected_model');
      if (!saved || saved === 'gemini-2.5-flash' || saved === 'gemini-3.5-flash' || saved === 'gemini-3.7-flash' || saved === 'gemini-2.5-flash-lite') {
        localStorage.setItem('warm_ai_selected_model', 'gemini-3.8-flash');
        return 'gemini-3.8-flash';
      }
      return saved;
    } catch (e) {
      return 'gemini-3.8-flash';
    }
  });

  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState(false);

  // Close More drawer on Escape
  useEffect(() => {
    if (!isMoreDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMoreDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMoreDrawerOpen]);

  // Bring Your Own Key (BYOK) Custom API Keys state
  const [userApiKeys, setUserApiKeys] = useState<UserApiKeys>(() => {
    try {
      const saved = localStorage.getItem('insight_user_api_keys');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return { gemini: '', groq: '', deepseek: '', kimi: '' };
  });
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isSocialHubOpen, setIsSocialHubOpen] = useState(false);
  const [socialPendingCount, setSocialPendingCount] = useState(0);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraModalInitialMode, setCameraModalInitialMode] = useState<'camera' | 'screen'>('camera');
  const [isBluetoothModalOpen, setIsBluetoothModalOpen] = useState(false);
  const [bluetoothDevice, setBluetoothDevice] = useState<BluetoothDeviceInfo | null>(null);
  const [isCleanBrowserOpen, setIsCleanBrowserOpen] = useState(false);
  const [cleanBrowserUrl, setCleanBrowserUrl] = useState('https://en.wikipedia.org/wiki/Artificial_intelligence');
  const wakeLockRef = useRef<any>(null);

  // Helper to reliably get Firebase ID token for API calls
  const getFirebaseIdToken = async (): Promise<string | null> => {
    if (auth.currentUser) {
      try {
        return await auth.currentUser.getIdToken();
      } catch (err) {
        console.warn('Error fetching ID token:', err);
        return null;
      }
    }
    return null;
  };

  // Sync social pending requests count on auth change
  useEffect(() => {
    if (!firebaseUser) {
      setSocialPendingCount(0);
      return;
    }
    const fetchSocialSummary = async () => {
      try {
        const token = await getFirebaseIdToken();
        if (!token) return;
        const res = await fetch('/api/social/summary', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (data?.success && data?.summary) {
          setSocialPendingCount(data.summary.pendingRequestsCount || 0);
        }
      } catch (err) {
        console.warn('Could not fetch social summary badge:', err);
      }
    };
    fetchSocialSummary();
  }, [firebaseUser]);

  const handleSaveApiKeys = (newKeys: UserApiKeys) => {
    setUserApiKeys(newKeys);
    try {
      localStorage.setItem('insight_user_api_keys', JSON.stringify(newKeys));
    } catch (e) {}
  };

  const activeCustomKeyCount = useMemo(() => {
    return Object.values(userApiKeys).filter(k => !!k && k.trim().length > 0).length;
  }, [userApiKeys]);

  // States & Refs for long-press chat options
  const [selectedSessionForMenu, setSelectedSessionForMenu] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number } | null>(null);
  const longPressTimeoutRef = useRef<any>(null);
  const isLongPressActive = useRef(false);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  // Speech Recognition States & Refs
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const speechBaseInputRef = useRef('');

  const isSpeechSupported = typeof window !== 'undefined' && 
    (('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window));

  // Browser Notifications State & Logic
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const saved = localStorage.getItem('warm_ai_notifications_enabled');
        return saved === 'true' && Notification.permission === 'granted';
      }
    } catch (e) {}
    return false;
  });

  // Live Location & Weather/News Feed State
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locationFeedData, setLocationFeedData] = useState<LocationFeedData | null>(null);
  const [isLocationFeedLoading, setIsLocationFeedLoading] = useState(false);
  const [locationFeedError, setLocationFeedError] = useState<string | null>(null);
  const [showLiveBanner, setShowLiveBanner] = useState(false);
  const [tempUnit, setTempUnit] = useState<'F' | 'C'>('F');

  // Emergency Crisis Alert Banner State (active strictly upon detecting danger)
  const [showCrisisBanner, setShowCrisisBanner] = useState(false);

  const [activeToast, setActiveToast] = useState<{
    title: string;
    body: string;
    id: string;
    actionUrl?: string;
    actionLabel?: string;
  } | null>(null);

  // Export / Sync loading states
  const [exportingDocId, setExportingDocId] = useState<string | null>(null);
  const [savingKeepId, setSavingKeepId] = useState<string | null>(null);

  // Sidebar Tasks, Reminders, Timers & Alarms State
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const saved = localStorage.getItem('warm_ai_sidebar_tasks');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('warm_ai_sidebar_tasks', JSON.stringify(tasks));
    } catch (e) {}
  }, [tasks]);

  const handleAddTask = (taskData: Omit<TaskItem, 'id' | 'createdAt'>): TaskItem => {
    const newTask: TaskItem = {
      ...taskData,
      id: generateRandomUuid(),
      createdAt: Date.now()
    };
    setTasks(prev => [newTask, ...prev]);

    // Persist to Firebase Firestore if signed in
    if (firebaseUser) {
      const path = `users/${firebaseUser.uid}/tasks/${newTask.id}`;
      setDoc(firestoreDoc(db, 'users', firebaseUser.uid, 'tasks', newTask.id), {
        ...newTask,
        userId: firebaseUser.uid
      }).catch(e => {
        console.warn('Firestore task write warning:', e);
        handleFirestoreError(e, OperationType.WRITE, path);
      });
    }

    sendDeviceNotification(
      `📌 ${newTask.type.toUpperCase()} SET`,
      `"${newTask.title}" has been added to your sidebar task area.`,
      `task-created-${newTask.id}`
    );

    return newTask;
  };

  const handleToggleTask = (id: string) => {
    setTasks(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t);
      const changed = updated.find(t => t.id === id);
      if (changed) {
        if (firebaseUser) {
          const path = `users/${firebaseUser.uid}/tasks/${id}`;
          setDoc(firestoreDoc(db, 'users', firebaseUser.uid, 'tasks', id), {
            ...changed,
            userId: firebaseUser.uid
          }, { merge: true }).catch(e => {
            console.warn('Firestore task update warning:', e);
            handleFirestoreError(e, OperationType.UPDATE, path);
          });
        }
        // If task was synced to Google Tasks, propagate status to Google Workspace
        if (changed.googleTaskId) {
          const token = getAccessToken();
          if (token) {
            updateGoogleTaskStatus(token, changed.googleTaskId, changed.completed).catch(e => {
              console.warn('Failed to sync task toggle to Google Tasks:', e);
            });
          }
        }
      }
      return updated;
    });
  };

  const handleDeleteTask = (id: string) => {
    const target = tasks.find(t => t.id === id);
    if (target?.googleTaskId) {
      const token = getAccessToken();
      if (token) {
        deleteGoogleTask(token, target.googleTaskId).catch(e => {
          console.warn('Failed to delete task from Google Tasks:', e);
        });
      }
    }
    setTasks(prev => prev.filter(t => t.id !== id));
    if (firebaseUser) {
      const path = `users/${firebaseUser.uid}/tasks/${id}`;
      firestoreDeleteDoc(firestoreDoc(db, 'users', firebaseUser.uid, 'tasks', id))
        .catch(e => {
          console.warn('Firestore task delete warning:', e);
          handleFirestoreError(e, OperationType.DELETE, path);
        });
    }
  };

  // Google Workspace Sync handlers for Sidebar Tasks
  const handleSyncTaskToGoogle = async (task: TaskItem, type: 'tasks' | 'calendar'): Promise<{ success: boolean; message?: string }> => {
    try {
      let token = getAccessToken();
      if (!token) {
        const res = await googleSignIn(true);
        token = res?.accessToken || null;
      }
      if (!token) {
        sendDeviceNotification(
          'Google Workspace Sign-In Required',
          'Please sign in with Google to sync tasks and calendar events.',
          'google-auth-required'
        );
        return { success: false, message: 'Google sign-in required' };
      }

      if (type === 'tasks') {
        const notes = [
          task.timeString ? `Scheduled: ${task.timeString}` : '',
          task.priority ? `Priority: ${task.priority.toUpperCase()}` : '',
          `Type: ${task.type.toUpperCase()}`
        ].filter(Boolean).join(' | ');

        const res = await createGoogleTask(token, {
          title: task.title,
          notes: notes || undefined
        });

        setTasks(prev => prev.map(t => t.id === task.id ? {
          ...t,
          googleTaskId: res.id,
          isSyncedToGoogle: true,
          syncType: 'tasks'
        } : t));

        sendDeviceNotification(
          'Synced with Google Tasks',
          `"${task.title}" has been synced to your primary Google Tasks list.`,
          `task-synced-${task.id}`,
          'https://tasks.google.com',
          'Open Google Tasks'
        );

        return { success: true };
      } else {
        // Google Calendar Event
        const startTime = task.targetTime ? new Date(task.targetTime) : new Date();
        const endTime = new Date(startTime.getTime() + 30 * 60000);

        const res = await createCalendarEvent(token, {
          summary: task.title,
          description: `Insight AI ${task.type.toUpperCase()} - Priority: ${task.priority || 'medium'}`,
          startDateTime: startTime.toISOString(),
          endDateTime: endTime.toISOString()
        });

        setTasks(prev => prev.map(t => t.id === task.id ? {
          ...t,
          googleCalendarEventId: res.id,
          isSyncedToGoogle: true,
          syncType: 'calendar'
        } : t));

        sendDeviceNotification(
          'Scheduled on Google Calendar',
          `"${task.title}" has been added to your Google Calendar.`,
          `calendar-synced-${task.id}`,
          res.htmlLink || 'https://calendar.google.com',
          'Open Google Calendar'
        );

        return { success: true };
      }
    } catch (err: any) {
      console.error('Failed to sync task to Google:', err);
      sendDeviceNotification(
        'Google Sync Notice',
        err?.message || 'Could not sync task to Google Workspace.',
        'google-sync-error'
      );
      return { success: false, message: err?.message };
    }
  };

  const handleSyncAllTasksToGoogle = async (): Promise<{ success: boolean; syncedCount: number }> => {
    try {
      let token = getAccessToken();
      if (!token) {
        const res = await googleSignIn(true);
        token = res?.accessToken || null;
      }
      if (!token) {
        sendDeviceNotification(
          'Google Workspace Sign-In Required',
          'Please sign in with Google to sync all tasks.',
          'google-auth-required'
        );
        return { success: false, syncedCount: 0 };
      }

      const pendingTasks = tasks.filter(t => !t.completed && !t.isSyncedToGoogle);
      if (pendingTasks.length === 0) {
        return { success: true, syncedCount: 0 };
      }

      let syncedCount = 0;
      for (const task of pendingTasks) {
        try {
          const notes = [
            task.timeString ? `Scheduled: ${task.timeString}` : '',
            task.priority ? `Priority: ${task.priority.toUpperCase()}` : '',
            `Type: ${task.type.toUpperCase()}`
          ].filter(Boolean).join(' | ');

          const res = await createGoogleTask(token, {
            title: task.title,
            notes: notes || undefined
          });

          setTasks(prev => prev.map(t => t.id === task.id ? {
            ...t,
            googleTaskId: res.id,
            isSyncedToGoogle: true,
            syncType: 'tasks'
          } : t));

          syncedCount++;
        } catch (itemErr) {
          console.warn(`Failed to sync task ${task.id}:`, itemErr);
        }
      }

      sendDeviceNotification(
        'Google Tasks Sync Complete',
        `Successfully synced ${syncedCount} task${syncedCount === 1 ? '' : 's'} to Google Tasks.`,
        'tasks-all-synced',
        'https://tasks.google.com',
        'Open Google Tasks'
      );

      return { success: true, syncedCount };
    } catch (err: any) {
      console.error('Failed to sync all tasks:', err);
      return { success: false, syncedCount: 0 };
    }
  };

  // One-Click Export to Google Docs
  const handleExportToGoogleDoc = async (message: Message) => {
    setExportingDocId(message.id);
    try {
      let token = getAccessToken();
      if (!token) {
        const res = await googleSignIn(true);
        token = res?.accessToken || null;
      }
      if (!token) {
        sendDeviceNotification(
          'Google Workspace Sign-In Required',
          'Please sign in with Google to export responses directly to Google Docs.',
          'google-auth-required'
        );
        return;
      }

      const currentSession = sessions.find(s => s.id === activeSessionId);
      const sessionTitle = currentSession?.title && currentSession.title !== 'New Session'
        ? currentSession.title
        : 'Insight AI Conversation';
      const docTitle = `${sessionTitle} - ${new Date().toLocaleDateString()}`;

      const result = await createGoogleDoc(token, docTitle, message.text);
      const docUrl = result.webViewLink || `https://docs.google.com/document/d/${result.documentId}/edit`;

      sendDeviceNotification(
        'Exported to Google Docs',
        `Document "${docTitle}" has been saved to your Google Drive.`,
        `google-doc-${result.documentId}`,
        docUrl,
        'Open Google Doc'
      );
    } catch (err: any) {
      console.error('Failed to export to Google Docs:', err);
      sendDeviceNotification(
        'Google Docs Export Error',
        err?.message || 'Could not export to Google Docs. Please check your permissions.',
        'google-doc-error'
      );
    } finally {
      setExportingDocId(null);
    }
  };

  // One-Click Save to Google Keep
  const handleSaveToGoogleKeep = async (message: Message) => {
    setSavingKeepId(message.id);
    try {
      const currentSession = sessions.find(s => s.id === activeSessionId);
      const sessionTitle = currentSession?.title && currentSession.title !== 'New Session'
        ? currentSession.title
        : 'Insight AI Note';

      const newNote: KeepNoteItem = {
        id: generateRandomUuid(),
        title: sessionTitle,
        text: message.text,
        color: 'default',
        updatedAt: new Date().toISOString()
      };

      // Persist to Firestore if signed in
      if (firebaseUser) {
        setDoc(firestoreDoc(db, 'users', firebaseUser.uid, 'keep_notes', newNote.id), {
          ...newNote,
          userId: firebaseUser.uid
        }).catch(e => console.warn('Firestore keep note save warning:', e));

        // Update local storage cache for workspace hub
        try {
          const key = `workspace_keep_notes_${firebaseUser.uid}`;
          const existing = JSON.parse(localStorage.getItem(key) || '[]');
          localStorage.setItem(key, JSON.stringify([newNote, ...existing]));
        } catch (e) {}
      }

      sendDeviceNotification(
        'Saved to Google Keep Notes',
        `"${sessionTitle}" has been saved to your Keep notes collection.`,
        `google-keep-${newNote.id}`,
        'https://keep.google.com',
        'Open Google Keep'
      );
    } catch (err: any) {
      console.error('Failed to save to Google Keep:', err);
      sendDeviceNotification(
        'Google Keep Notice',
        'Failed to save note to Google Keep.',
        'google-keep-error'
      );
    } finally {
      setSavingKeepId(null);
    }
  };

  const handleUpdateTask = (id: string, updates: Partial<TaskItem>) => {
    setTasks(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, ...updates } : t);
      const changed = updated.find(t => t.id === id);
      if (changed && firebaseUser) {
        const path = `users/${firebaseUser.uid}/tasks/${id}`;
        setDoc(firestoreDoc(db, 'users', firebaseUser.uid, 'tasks', id), {
          ...changed,
          userId: firebaseUser.uid
        }, { merge: true }).catch(e => {
          console.warn('Firestore task update warning:', e);
          handleFirestoreError(e, OperationType.UPDATE, path);
        });
      }
      return updated;
    });
  };

  const playNotificationChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      const now = ctx.currentTime;
      
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(987.77, now + 0.1);
      gain2.gain.setValueAtTime(0.2, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.5);
    } catch (e) {}
  };

  // Register Service Worker for system notification bar delivery
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        console.log('[SW] ServiceWorker registered successfully:', reg.scope);
      }).catch((err) => {
        console.warn('[SW] ServiceWorker registration warning:', err);
      });
    }
  }, []);

  const sendDeviceNotification = async (
    title: string, 
    body: string, 
    tag: string = "insight-ai-notification",
    actionUrl?: string,
    actionLabel?: string
  ) => {
    // Always trigger pleasant audio chime
    playNotificationChime();

    // Show floating in-app notification toast as guaranteed feedback
    const toastId = `${tag}-${Date.now()}`;
    setActiveToast({ title, body, id: toastId, actionUrl, actionLabel });

    setTimeout(() => {
      setActiveToast(prev => prev?.id === toastId ? null : prev);
    }, 8000);

    if (typeof window === 'undefined' || !('Notification' in window)) return false;

    // Unique tag with timestamp so OS notification bar always pops up a fresh alert
    const uniqueTag = `${tag}-${Date.now()}`;

    // Dispatch OS Device Notification Bar alert
    if (Notification.permission === 'granted') {
      const iconUrl = typeof LOGO_SRC === 'string' && LOGO_SRC.startsWith('http')
        ? LOGO_SRC
        : `${window.location.origin}${LOGO_SRC.startsWith('/') ? '' : '/'}${LOGO_SRC}`;
      const options: NotificationOptions = {
        body,
        icon: iconUrl,
        tag: uniqueTag,
        renotify: true,
        requireInteraction: false
      } as any;

      // 1. Service Worker showNotification (Reliable for OS system tray/notification bar across mobile & desktop)
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          if (reg && reg.showNotification) {
            await reg.showNotification(title, options);
            return true;
          }
        } catch (swErr) {
          console.warn("[SW Notification Error, falling back to window.Notification]", swErr);
        }
      }

      // 2. Window Notification fallback
      try {
        const n = new Notification(title, options as any);
        n.onclick = () => {
          window.focus();
          n.close();
        };
        return true;
      } catch (e) {
        console.error("[Device Notification Error]", e);
      }
    }
    return false;
  };

  // Continuous Task / Timer / Reminder / Alarm Expiration Ticker
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTasks(prevTasks => {
        let updated = false;
        const nextTasks = prevTasks.map(task => {
          if (!task.completed && task.targetTime && task.targetTime <= now) {
            updated = true;
            // Trigger device notification + sound chime + floating toast
            sendDeviceNotification(
              `⏰ ${task.type.toUpperCase()}: TIME IS UP!`,
              `Your ${task.type} "${task.title}" has triggered!`,
              `task-alert-${task.id}`
            );
            return { ...task, completed: true };
          }
          return task;
        });
        return updated ? nextTasks : prevTasks;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const fetchLiveLocationFeed = async (overrideCoords?: { lat: number; lon: number }, isSilent: boolean = false) => {
    if (!isSilent) {
      setIsLocationFeedLoading(true);
    }
    setLocationFeedError(null);

    let useLat = overrideCoords?.lat || userCoords?.lat || 37.7749;
    let useLon = overrideCoords?.lon || userCoords?.lon || -122.4194;

    if (!overrideCoords && typeof navigator !== 'undefined' && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000, enableHighAccuracy: false });
        });
        useLat = pos.coords.latitude;
        useLon = pos.coords.longitude;
        setUserCoords({ lat: useLat, lon: useLon });
      } catch (geoErr) {
        console.warn("[Location Feed] Geolocation fallback to default:", geoErr);
      }
    }

    try {
      const res = await fetch('/api/location-weather-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: useLat, lon: useLon })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocationFeedData(data);
        setShowLiveBanner(true);

        const topNews = data.news?.[0]?.title || 'Check your live local news updates.';
        const weatherStr = `${data.weather.conditionText}, ${data.weather.tempF}°F (${data.weather.tempC}°C)`;
        
        // Dispatch fresh OS notification to the device notification bar
        sendDeviceNotification(
          `📍 ${data.location.city} • Weather & Local News`,
          `🌤️ ${weatherStr}\n📰 ${topNews}`,
          "live-device-weather-news-notification"
        );
      } else {
        if (!isSilent) {
          setLocationFeedError(data.error || 'Failed to fetch location feed.');
        }
      }
    } catch (err: any) {
      if (!isSilent) {
        setLocationFeedError(err.message || 'Error connecting to live location feed.');
      }
    } finally {
      if (!isSilent) {
        setIsLocationFeedLoading(false);
      }
    }
  };

  // Continuous auto-refresh feed every 2 minutes & on visibility change
  useEffect(() => {
    if (!notificationsEnabled) return;

    // Fetch initial feed immediately if not present
    if (!locationFeedData) {
      fetchLiveLocationFeed();
    }

    let lastFetchTime = Date.now();

    const intervalId = setInterval(() => {
      lastFetchTime = Date.now();
      fetchLiveLocationFeed(undefined, true);
    }, 120000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        const now = Date.now();
        // If more than 60s elapsed since last fetch, trigger update
        if (now - lastFetchTime > 60000) {
          lastFetchTime = now;
          fetchLiveLocationFeed(undefined, true);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [notificationsEnabled]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        const saved = localStorage.getItem('warm_ai_notifications_enabled');
        if (saved !== 'false') {
          setNotificationsEnabled(true);
        }
      } else {
        setNotificationsEnabled(false);
      }

      // If opened with ?enable_notifications=true in top-level window, trigger permission request
      if (window.location.search.includes('enable_notifications=true')) {
        requestNotificationPermission();
      }
    }
  }, []);

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setSpeechError("Browser notifications are not supported in this browser.");
      return;
    }

    // If inside an iframe, modern browsers block Notification.requestPermission()
    const isIframe = typeof window !== 'undefined' && window.self !== window.top;

    try {
      if (Notification.permission === 'denied') {
        setSpeechError("Notification permissions were denied. If in an iframe, please open the app in a new tab and allow notifications in your browser address bar.");
        return;
      }

      if (isIframe && Notification.permission !== 'granted') {
        // Open in new tab where browser will allow native permission prompt
        const standaloneUrl = window.location.origin + window.location.pathname + '?enable_notifications=true';
        window.open(standaloneUrl, '_blank');
        setSpeechError("Opened app in a new tab to request OS notification bar permission from your device browser.");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setNotificationsEnabled(true);
        localStorage.setItem('warm_ai_notifications_enabled', 'true');
        
        sendDeviceNotification(
          "📍 Insight AI OS Notifications Active",
          "Success! Live weather & local news updates will appear directly in your device's notification bar.",
          "insight-ai-welcome"
        );

        // Trigger location feed as soon as notifications are granted
        fetchLiveLocationFeed();
      } else {
        setNotificationsEnabled(false);
        localStorage.setItem('warm_ai_notifications_enabled', 'false');
      }
    } catch (err) {
      console.error("Error requesting notification permission:", err);
      if (isIframe) {
        const standaloneUrl = window.location.origin + window.location.pathname + '?enable_notifications=true';
        window.open(standaloneUrl, '_blank');
      }
    }
  };

  const toggleNotifications = () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      localStorage.setItem('warm_ai_notifications_enabled', 'false');
      setShowLiveBanner(false);
    } else {
      requestNotificationPermission();
      fetchLiveLocationFeed();
    }
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, []);

  const startListening = () => {
    if (!isSpeechSupported) return;

    // Clean up any existing instance first
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch (e) {}
      recognitionRef.current = null;
    }

    setSpeechError(null);
    speechBaseInputRef.current = chatInputRef.current?.getText() || '';

    try {
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setSpeechError(null);
      };

      recognition.onresult = (event: any) => {
        let cumulativeTranscript = '';
        for (let i = 0; i < event.results.length; ++i) {
          cumulativeTranscript += event.results[i][0].transcript;
        }

        const base = speechBaseInputRef.current.trim();
        const updatedText = base ? `${base} ${cumulativeTranscript.trim()}` : cumulativeTranscript.trim();
        chatInputRef.current?.setText(updatedText);
      };

      recognition.onerror = (event: any) => {
        const errorType = event?.error || (event?.message ? String(event.message) : '');
        
        // 'no-speech' and 'aborted' are normal user-driven lifecycle states (silence or user stop)
        if (errorType === 'no-speech' || errorType === 'aborted') {
          setIsListening(false);
          return;
        }

        console.warn(`[SpeechRecognition] event status: ${errorType || 'interrupted'}`);
        if (errorType === 'not-allowed' || errorType === 'service-not-allowed') {
          setSpeechError('Microphone access not allowed. Please enable microphone permissions in your browser or open the app in a new tab.');
        } else if (errorType === 'network') {
          setSpeechError('Speech recognition service network issue. You can type your query directly.');
        } else if (errorType === 'audio-capture') {
          setSpeechError('No microphone detected. Please plug in or enable your microphone.');
        } else if (errorType) {
          setSpeechError(`Speech recognition was interrupted (${errorType}).`);
        } else {
          setSpeechError('Microphone input interrupted. Please try again or open in a new tab.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.warn('Failed to start speech recognition:', err?.message || err);
      setSpeechError('Could not start microphone. Please check permissions or open in a new tab.');
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  // Sync selected model to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('warm_ai_selected_model', selectedModel);
    } catch (e) {}
  }, [selectedModel]);

  // Sync sidebar toggle to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('warm_ai_sidebar_collapsed', String(isSidebarCollapsed));
    } catch (e) {}
  }, [isSidebarCollapsed]);

  const [summarizingSessionIds, setSummarizingSessionIds] = useState<string[]>([]);

  const generateSessionSummaryTitle = async (sessionId: string, currentMessages: Message[]) => {
    if (summarizingSessionIds.includes(sessionId)) return;

    const filteredMsgs = currentMessages.filter(m => m.id !== 'welcome');
    if (filteredMsgs.length === 0) return;

    setSummarizingSessionIds(prev => [...prev, sessionId]);

    try {
      const systemInstruction = "You are an assistant. Summarize the user's primary request or topic in a single, extremely brief title of 2 to 5 words. Return ONLY the plain text title, no quotes, no period, no formatting, and no intro/outro.";
      
      const payloadMessages = [
        { role: 'user', text: `Conversation content:\n${filteredMsgs.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n')}\n\nTask: ${systemInstruction}` }
      ];

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(userApiKeys.gemini ? { 'x-gemini-api-key': userApiKeys.gemini } : {}),
          ...(userApiKeys.groq ? { 'x-groq-api-key': userApiKeys.groq } : {}),
          ...(userApiKeys.deepseek ? { 'x-deepseek-api-key': userApiKeys.deepseek } : {}),
          ...(userApiKeys.kimi ? { 'x-kimi-api-key': userApiKeys.kimi } : {})
        },
        body: JSON.stringify({ 
          messages: payloadMessages,
          model: selectedModel,
          customApiKeys: userApiKeys
        })
      });

      if (!response.ok) {
        throw new Error('Summary fetch failed');
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder('utf-8');
      if (!reader) throw new Error('No reader to read summary stream');

      let done = false;
      let accumulated = '';
      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          accumulated += decoder.decode(value, { stream: !done });
        }
      }

      let cleanTitle = accumulated
        .replace(/["'“”‘’`*]/g, '')
        .replace(/FLOW_SLOW|FLOW_NORMAL|FLOW_FAST/g, '')
        .trim();

      if (!cleanTitle || cleanTitle.toLowerCase().includes('conversation content') || cleanTitle.toLowerCase().includes('assistant:')) {
        const firstUser = filteredMsgs.find(m => m.role === 'user');
        cleanTitle = firstUser ? firstUser.text.slice(0, 30) + (firstUser.text.length > 30 ? '...' : '') : 'Conversation';
      } else if (cleanTitle.length > 40) {
        cleanTitle = cleanTitle.substring(0, 37) + '...';
      }

      setSessions(prev => {
        const updated = prev.map(s => {
          if (s.id === sessionId) {
            const updatedSession = { ...s, title: cleanTitle };
            if (firebaseUser) {
              cloudSqlApi.saveSession(updatedSession).catch(e => console.warn('Cloud SQL save session warning:', e));
            }
            return updatedSession;
          }
          return s;
        });

        try {
          localStorage.setItem('warm_ai_sessions', JSON.stringify(updated));
        } catch (e) {}

        return updated;
      });
    } catch (err) {
      console.error('Failed to generate session summary title:', err);
    } finally {
      setSummarizingSessionIds(prev => prev.filter(id => id !== sessionId));
    }
  };

  // Sync current messages to sessions and save to localStorage / Cloud SQL
  useEffect(() => {
    // If it's just the initial state, don't auto-save a generic draft
    if (messages.length === 1 && messages[0].id === 'welcome' && messages[0].role === 'model' && activeSessionId === 'welcome') {
      return;
    }

    setSessions(prev => {
      const existing = prev.find(s => s.id === activeSessionId);
      let updated: ChatSession[];
      
      if (existing) {
        updated = prev.map(s => {
          if (s.id === activeSessionId) {
            const updatedSession = {
              ...s,
              messages,
              title: s.title || 'Conversation'
            };
            if (firebaseUser) {
              cloudSqlApi.saveSession(updatedSession).catch(e => console.warn('Cloud SQL save session warning:', e));
            }
            return updatedSession;
          }
          return s;
        });
      } else {
        const newSession: ChatSession = {
          id: activeSessionId,
          title: 'Conversation',
          messages,
          createdAt: Date.now()
        };
        updated = [newSession, ...prev];
        if (firebaseUser) {
          cloudSqlApi.saveSession(newSession).catch(e => console.warn('Cloud SQL save session warning:', e));
        }
      }

      try {
        localStorage.setItem('warm_ai_sessions', JSON.stringify(updated));
      } catch (e) {}
      
      return updated;
    });
  }, [messages, activeSessionId, firebaseUser]);

  const handleSelectSession = (sessionId: string) => {
    if (device.isPhone) {
      setIsSidebarCollapsed(true);
    }
    const session = sessions.find(s => s.id === sessionId);
    if (session) {
      setActiveSessionId(sessionId);
      setMessages(session.messages);
      try {
        localStorage.setItem('warm_ai_active_session_id', sessionId);
      } catch (e) {}
    } else if (sessionId === 'welcome') {
      setActiveSessionId('welcome');
      setMessages([
        {
          id: 'welcome',
          role: 'model',
          text: 'Hello. I am here to help you think through problems, write clearly, or just have a good conversation. What is on your mind today?'
        }
      ]);
      try {
        localStorage.setItem('warm_ai_active_session_id', 'welcome');
      } catch (e) {}
    }
  };

  const handleNewChat = () => {
    if (device.isPhone) {
      setIsSidebarCollapsed(true);
    }
    const newId = generateRandomUuid();
    setActiveSessionId(newId);
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Hello. I am here to help you think through problems, write clearly, or just have a good conversation. What is on your mind today?'
      }
    ]);
    try {
      localStorage.setItem('warm_ai_active_session_id', newId);
    } catch (e) {}
  };

  // Autonomous Music Search & Playback Engine
  const searchAndPlayMusic = async (searchQuery: string, autoPlay: boolean = true) => {
    const cleanQuery = searchQuery.trim();
    if (!cleanQuery) return;

    // Open music player panel so user sees results and live playback
    setIsMusicOpen(true);
    setMusicSearchMode('tracks');
    setMusicSearchQuery(cleanQuery);
    setIsSearchingMusic(true);

    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(cleanQuery)}&category=${musicCategory || 'all'}&type=tracks`);
      if (res.ok) {
        const data = await res.json();
        const filtered = (data?.items && data.items.length > 0) ? filterMusicOnly(data.items) : [];
        const localMatches = FOCUS_TRACKS.filter(t => 
          t.title.toLowerCase().includes(cleanQuery.toLowerCase()) || 
          t.artist.toLowerCase().includes(cleanQuery.toLowerCase()) ||
          (t.genre && t.genre.toLowerCase().includes(cleanQuery.toLowerCase()))
        );
        const tracks = filtered.length > 0 ? filtered : (localMatches.length > 0 ? localMatches : FOCUS_TRACKS);
        
        setMusicTracks(tracks);
        musicTracksRef.current = tracks;

        if (autoPlay && tracks.length > 0) {
          const targetTrack = tracks[0];
          setHasUserStartedMusic(true);
          setCurrentTrack(targetTrack);
          setIsPlaying(true);
          if (audioRef.current && targetTrack.url) {
            audioRef.current.play().catch(() => {});
          }
          sendPlayerCommand('playVideo');
        }
      } else {
        const localMatches = FOCUS_TRACKS.filter(t => 
          t.title.toLowerCase().includes(cleanQuery.toLowerCase()) || 
          t.artist.toLowerCase().includes(cleanQuery.toLowerCase())
        );
        const tracks = localMatches.length > 0 ? localMatches : FOCUS_TRACKS;
        setMusicTracks(tracks);
        musicTracksRef.current = tracks;
        if (autoPlay && tracks.length > 0) {
          setHasUserStartedMusic(true);
          setCurrentTrack(tracks[0]);
          setIsPlaying(true);
        }
      }
    } catch (err) {
      console.warn("Failed to search and play music:", err);
    } finally {
      setIsSearchingMusic(false);
    }
  };

  // Autonomous & Precise Chatbot Interface Control Engine
  const executeUiAction = (actionObj: any) => {
    if (!actionObj || typeof actionObj !== 'object') return;
    const action = String(actionObj.action || actionObj.type || '').toLowerCase().trim();

    switch (action) {
      case 'search_music':
      case 'find_music':
      case 'search_song':
      case 'search_track': {
        const q = String(actionObj.query || actionObj.song || actionObj.track || actionObj.title || '').trim();
        const shouldPlay = actionObj.play !== false && actionObj.autoPlay !== false;
        if (q) {
          searchAndPlayMusic(q, shouldPlay);
        } else {
          setIsMusicOpen(true);
        }
        break;
      }
      case 'play_music':
      case 'start_music':
      case 'resume_music': {
        setHasUserStartedMusic(true);
        if (actionObj.query || actionObj.track) {
          const q = String(actionObj.query || actionObj.track).trim();
          const qLow = q.toLowerCase();
          const found = FOCUS_TRACKS.find(t => 
            t.title.toLowerCase().includes(qLow) || 
            t.artist.toLowerCase().includes(qLow) || 
            (t.genre && t.genre.toLowerCase().includes(qLow)) ||
            (t.badge && t.badge.toLowerCase().includes(qLow))
          );
          if (found) {
            setCurrentTrack(found);
            setIsPlaying(true);
            if (audioRef.current && found.url) {
              audioRef.current.play().catch(() => {});
            }
            sendPlayerCommand('playVideo');
            break;
          } else {
            searchAndPlayMusic(q, true);
            break;
          }
        }
        setIsPlaying(true);
        if (audioRef.current && currentTrack?.url) {
          audioRef.current.play().catch(() => {});
        }
        sendPlayerCommand('playVideo');
        break;
      }
      case 'pause_music':
      case 'stop_music': {
        setIsPlaying(false);
        if (audioRef.current) {
          audioRef.current.pause();
        }
        sendPlayerCommand('pauseVideo');
        break;
      }
      case 'next_track':
      case 'skip_track': {
        advanceToNextTrack();
        break;
      }
      case 'prev_track':
      case 'previous_track': {
        advanceToPrevTrack();
        break;
      }
      case 'set_volume': {
        const rawVol = typeof actionObj.volume === 'number' ? actionObj.volume : parseFloat(actionObj.volume || '0');
        if (!isNaN(rawVol)) {
          const clamped = Math.max(0, Math.min(1, rawVol > 1 ? rawVol / 100 : rawVol));
          setVolume(clamped);
          if (audioRef.current) audioRef.current.volume = clamped;
          sendPlayerCommand('setVolume', [Math.round(clamped * 100)]);
          setIsMuted(clamped === 0);
        }
        break;
      }
      case 'mute_music': {
        setIsMuted(true);
        setPreMuteVolume(volume > 0 ? volume : 0.4);
        setVolume(0);
        if (audioRef.current) audioRef.current.volume = 0;
        sendPlayerCommand('setVolume', [0]);
        break;
      }
      case 'unmute_music': {
        const target = preMuteVolume > 0 ? preMuteVolume : 0.4;
        setIsMuted(false);
        setVolume(target);
        if (audioRef.current) audioRef.current.volume = target;
        sendPlayerCommand('setVolume', [Math.round(target * 100)]);
        break;
      }
      case 'toggle_music_panel':
      case 'open_music':
      case 'close_music': {
        if (action === 'open_music') setIsMusicOpen(true);
        else if (action === 'close_music') setIsMusicOpen(false);
        else setIsMusicOpen(actionObj.open ?? !isMusicOpen);
        break;
      }
      case 'toggle_wallpaper':
      case 'set_wallpaper': {
        if (typeof actionObj.enabled === 'boolean') {
          setIsWallpaperMode(actionObj.enabled);
        } else {
          setIsWallpaperMode(prev => !prev);
        }
        break;
      }
      case 'set_video_mute': {
        if (typeof actionObj.muted === 'boolean') {
          setIsVideoMuted(actionObj.muted);
        } else {
          setIsVideoMuted(prev => !prev);
        }
        break;
      }
      case 'set_sidebar':
      case 'toggle_sidebar': {
        if (typeof actionObj.collapsed === 'boolean') {
          setIsSidebarCollapsed(actionObj.collapsed);
        } else {
          setIsSidebarCollapsed(prev => !prev);
        }
        break;
      }
      case 'open_drawer': {
        if (actionObj.drawer === 'more' || actionObj.open === true) {
          setIsMoreDrawerOpen(true);
        } else if (actionObj.drawer === 'close' || actionObj.open === false) {
          setIsMoreDrawerOpen(false);
        }
        break;
      }
      case 'open_modal': {
        const m = String(actionObj.modal || actionObj.target || '').toLowerCase();
        if (m.includes('social') || m.includes('community') || m.includes('friend')) setIsSocialHubOpen(true);
        else if (m.includes('key') || m.includes('byok')) setIsApiKeyModalOpen(true);
        else if (m.includes('feedback') || m.includes('support') || m.includes('report')) setIsFeedbackModalOpen(true);
        else if (m.includes('model')) setIsModelDropdownOpen(true);
        break;
      }
      case 'set_layout': {
        const mode = String(actionObj.mode || '').toLowerCase();
        if (mode.includes('phone') || mode.includes('mobile')) {
          device.setOverride('phone');
        } else if (mode.includes('desktop') || mode.includes('pc')) {
          device.setOverride('desktop');
        } else {
          device.toggleOverride();
        }
        break;
      }
      case 'set_notifications': {
        if (actionObj.enabled) {
          requestNotificationPermission();
          fetchLiveLocationFeed();
        } else {
          setNotificationsEnabled(false);
          localStorage.setItem('warm_ai_notifications_enabled', 'false');
        }
        break;
      }
      case 'switch_model': {
        if (actionObj.model) {
          setSelectedModel(actionObj.model);
        }
        break;
      }
      case 'new_chat': {
        handleNewChat();
        break;
      }
      case 'open_camera':
      case 'camera':
      case 'webcam': {
        setCameraModalInitialMode('camera');
        setIsCameraModalOpen(true);
        break;
      }
      case 'close_camera': {
        setIsCameraModalOpen(false);
        break;
      }
      case 'open_file_picker':
      case 'access_files':
      case 'open_files':
      case 'file_manager': {
        chatInputRef.current?.openFilePicker();
        break;
      }
      case 'share_screen':
      case 'screen_share':
      case 'capture_screen': {
        setCameraModalInitialMode('screen');
        setIsCameraModalOpen(true);
        break;
      }
      case 'get_location':
      case 'access_location': {
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const { latitude, longitude, accuracy } = pos.coords;
              const locMsg = `📍 **Current Geolocation Detected**:\n- Coordinates: **${latitude.toFixed(5)}, ${longitude.toFixed(5)}**\n- Accuracy: ~**${Math.round(accuracy)}m**\n- [View on OpenStreetMap](https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude})`;
              setMessages(prev => [
                ...prev,
                {
                  id: Date.now().toString(),
                  role: 'model',
                  text: locMsg
                }
              ]);
            },
            (err) => {
              console.warn("Geolocation denied or unavailable:", err);
            },
            { enableHighAccuracy: true, timeout: 8000 }
          );
        }
        break;
      }
      case 'toggle_fullscreen':
      case 'fullscreen': {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
        break;
      }
      case 'vibrate':
      case 'haptic': {
        if ('vibrate' in navigator) {
          const pattern = Array.isArray(actionObj.pattern) ? actionObj.pattern : [200, 100, 200];
          navigator.vibrate(pattern);
        }
        break;
      }
      case 'copy_clipboard': {
        if (actionObj.text && navigator.clipboard) {
          navigator.clipboard.writeText(actionObj.text).catch(() => {});
        }
        break;
      }
      case 'read_clipboard': {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(clipText => {
            if (clipText) {
              chatInputRef.current?.appendText(clipText);
            }
          }).catch(() => {});
        }
        break;
      }
      case 'print_page':
      case 'print': {
        setTimeout(() => window.print(), 300);
        break;
      }
      case 'export_chat':
      case 'download_chat': {
        const activeS = sessions.find(s => s.id === activeSessionId);
        const exportTitle = activeS?.title || 'Insight_AI_Conversation';
        const formatted = messages.map(m => `### ${m.role === 'user' ? 'User' : 'Insight AI'}\n\n${m.text}\n`).join('\n---\n\n');
        const blob = new Blob([`# ${exportTitle}\n\nExported on ${new Date().toLocaleString()}\n\n---\n\n${formatted}`], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${exportTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        break;
      }
      case 'check_battery': {
        if ('getBattery' in navigator) {
          (navigator as any).getBattery().then((battery: any) => {
            const level = Math.round(battery.level * 100);
            const status = battery.charging ? 'Charging ⚡' : 'On Battery 🔋';
            setMessages(prev => [
              ...prev,
              {
                id: Date.now().toString(),
                role: 'model',
                text: `🔋 **Device Battery Status**:\n- Level: **${level}%**\n- State: **${status}**`
              }
            ]);
          }).catch(() => {});
        }
        break;
      }
      case 'open_bluetooth':
      case 'connect_bluetooth':
      case 'bluetooth': {
        setIsBluetoothModalOpen(true);
        break;
      }
      case 'disconnect_bluetooth': {
        setBluetoothDevice(null);
        setIsBluetoothModalOpen(false);
        break;
      }
      case 'open_browser':
      case 'browse':
      case 'read_article': {
        if (actionObj.url) {
          setCleanBrowserUrl(actionObj.url);
        }
        setIsCleanBrowserOpen(true);
        break;
      }
      case 'close_browser': {
        setIsCleanBrowserOpen(false);
        break;
      }
      case 'set_wake_lock': {
        if (actionObj.enabled !== false && 'wakeLock' in navigator) {
          (navigator as any).wakeLock.request('screen')
            .then((wl: any) => { wakeLockRef.current = wl; })
            .catch(() => {});
        } else if (wakeLockRef.current) {
          try { wakeLockRef.current.release?.(); } catch (e) {}
          wakeLockRef.current = null;
        }
        break;
      }
      default:
        break;
    }
  };

  const handleDeleteSession = async (sessionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    const updatedSessions = sessions.filter(s => s.id !== sessionId);
    setSessions(updatedSessions);
    try {
      localStorage.setItem('warm_ai_sessions', JSON.stringify(updatedSessions));
    } catch (err) {}

    if (firebaseUser) {
      try {
        await cloudSqlApi.deleteSession(sessionId);
      } catch (err) {
        console.warn('Cloud SQL delete session warning:', err);
      }
    }

    if (activeSessionId === sessionId) {
      if (updatedSessions.length > 0) {
        handleSelectSession(updatedSessions[0].id);
      } else {
        handleSelectSession('welcome');
      }
    }
  };

  const handleTogglePinSession = (sessionId: string) => {
    setSessions(prev => {
      const updated = prev.map(s => {
        if (s.id === sessionId) {
          const updatedSession = { ...s, pinned: !s.pinned };
          if (firebaseUser) {
            cloudSqlApi.saveSession(updatedSession).catch(e => console.warn('Cloud SQL save session warning:', e));
          }
          return updatedSession;
        }
        return s;
      });
      try {
        localStorage.setItem('warm_ai_sessions', JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  };

  const startLongPress = (sessionId: string, e: React.MouseEvent | React.TouchEvent) => {
    let clientX = 0;
    let clientY = 0;
    
    if ('touches' in e) {
      if (e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
        touchStartPosRef.current = { x: clientX, y: clientY };
      }
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    isLongPressActive.current = false;
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }

    longPressTimeoutRef.current = setTimeout(() => {
      isLongPressActive.current = true;
      setSelectedSessionForMenu(sessionId);
      setMenuPosition({ x: clientX, y: clientY });
      if (navigator.vibrate) {
        navigator.vibrate(50);
      }
    }, 1000); // 1 second tap and hold
  };

  const endLongPress = (sessionId: string, e: React.MouseEvent | React.TouchEvent) => {
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
    
    if (isLongPressActive.current) {
      e.preventDefault();
      e.stopPropagation();
      setTimeout(() => {
        isLongPressActive.current = false;
      }, 50);
    } else {
      handleSelectSession(sessionId);
    }
  };

  const cancelLongPress = () => {
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
      longPressTimeoutRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartPosRef.current || e.touches.length === 0) return;
    
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    
    const diffX = Math.abs(currentX - touchStartPosRef.current.x);
    const diffY = Math.abs(currentY - touchStartPosRef.current.y);
    
    if (diffX > 10 || diffY > 10) {
      if (longPressTimeoutRef.current) {
        clearTimeout(longPressTimeoutRef.current);
        longPressTimeoutRef.current = null;
      }
    }
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  const handleScroll = () => {
    const element = mainRef.current;
    if (!element) return;

    // Check if user is scrolled close to the bottom (within 150px)
    const threshold = 150;
    const isNearBottom = 
      element.scrollHeight - element.scrollTop - element.clientHeight < threshold;
    setShouldAutoScroll(isNearBottom);
  };

  useEffect(() => {
    if (shouldAutoScroll) {
      const isModelTyping = messages.some(m => m.role === 'model' && m.isTyping);
      scrollToBottom(isModelTyping ? 'auto' : 'smooth');
    }
  }, [messages, isLoading, shouldAutoScroll]);

  const handleCopy = (id: string, text: string) => {
    const cleaned = text
      .replace(/FLOW_SLOW/g, '')
      .replace(/FLOW_NORMAL/g, '')
      .replace(/FLOW_FAST/g, '')
      .trim();
    navigator.clipboard.writeText(cleaned);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const stripMarkdown = (rawText: string): string => {
    return rawText
      .replace(/FLOW_SLOW/g, '')
      .replace(/FLOW_NORMAL/g, '')
      .replace(/FLOW_FAST/g, '')
      // Remove links [text](url) -> text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Remove bold/italic **text** or *text* or _text_ or __text__ -> text
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/_([^_]+)_/g, '$1')
      // Remove inline code `code` -> code
      .replace(/`([^`]+)`/g, '$1')
      // Remove code blocks
      .replace(/```[\s\S]*?```/g, '')
      // Remove headers # header -> header
      .replace(/^#+\s+(.*)$/gm, '$1')
      // Remove bullet points / numbering at the beginning of lines
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*\d+\.\s+/gm, '')
      // Trim extra spaces and empty lines
      .trim();
  };

  const handleToggleSpeech = (messageId: string, rawText: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      console.warn("Text-to-speech is not supported in this environment.");
      return;
    }

    // If currently speaking this message, cancel and stop
    if (activeSpeechId === messageId) {
      window.speechSynthesis.cancel();
      setActiveSpeechId(null);
      return;
    }

    // Cancel any current speech
    window.speechSynthesis.cancel();

    const cleanText = stripMarkdown(rawText);
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Attempt to set a high-quality or user-selected voice
    try {
      const selectedVoice = getSelectedVoice();
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    } catch (e) {
      console.error("Error setting speech synthesis voice:", e);
    }

    utterance.onend = () => {
      setActiveSpeechId(null);
    };

    utterance.onerror = (e) => {
      // Chrome/Safari fire 'interrupted' or 'canceled' when window.speechSynthesis.cancel() is called, which is expected.
      if (e.error === 'interrupted' || e.error === 'canceled') {
        setActiveSpeechId(null);
        return;
      }
      console.warn("Speech synthesis utterance stopped or failed:", e.error, e);
      setActiveSpeechId(null);
    };

    utteranceRef.current = utterance;
    setActiveSpeechId(messageId);
    window.speechSynthesis.speak(utterance);
  };

  const handleConfirmAdultPrompt = (promptToRun: string) => {
    setPendingAdultPrompt(null);

    // Remove active confirmation prompt buttons
    setMessages(prev => prev.map(m => m.isAdultConfirmation ? { ...m, isAdultConfirmation: false } : m));
    messagesRef.current = messagesRef.current.map(m => m.isAdultConfirmation ? { ...m, isAdultConfirmation: false } : m);

    if (promptToRun) {
      processUserQuery(promptToRun, [], true);
    }
  };

  const handleCancelAdultPrompt = (messageId: string) => {
    setPendingAdultPrompt(null);
    setMessages(prev => prev.map(m => m.id === messageId ? { ...m, isAdultConfirmation: false, text: "No worries! Let me know if there's anything else you'd like to explore." } : m));
    messagesRef.current = messagesRef.current.map(m => m.id === messageId ? { ...m, isAdultConfirmation: false, text: "No worries! Let me know if there's anything else you'd like to explore." } : m);
  };

  const handleSendMessage = async (rawPromptText: string, files: any[] = []) => {
    const promptText = (rawPromptText || '').trim();
    if (!promptText && files.length === 0) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }

    // 1. Check if user is replying to a pending sensitive / mature topic confirmation
    if (pendingAdultPrompt) {
      if (isAffirmativeConfirmation(promptText)) {
        const originalPrompt = pendingAdultPrompt.promptText;
        const originalFiles = pendingAdultPrompt.files || [];
        setPendingAdultPrompt(null);

        const confirmUserMsg: Message = {
          id: Date.now().toString(),
          role: 'user',
          text: promptText
        };
        const updated = [...messagesRef.current.map(m => m.isAdultConfirmation ? { ...m, isAdultConfirmation: false } : m), confirmUserMsg];
        messagesRef.current = updated;
        setMessages(updated);

        // Process the original prompt!
        processUserQuery(originalPrompt, originalFiles, true);
        return;
      } else if (isNegativeConfirmation(promptText)) {
        setPendingAdultPrompt(null);
        const cancelUserMsg: Message = {
          id: Date.now().toString(),
          role: 'user',
          text: promptText
        };
        const cancelBotMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: "No worries! Let me know if there's anything else you'd like to explore."
        };
        const updated = [...messagesRef.current.map(m => m.isAdultConfirmation ? { ...m, isAdultConfirmation: false } : m), cancelUserMsg, cancelBotMsg];
        messagesRef.current = updated;
        setMessages(updated);
        return;
      }
    }

    // 2. Check for personal crisis, suicide ideation, or self-harm distress
    const crisisCheck = detectCrisisIntent(promptText);
    if (crisisCheck.isCrisis && crisisCheck.isSelfCrisis) {
      setShowCrisisBanner(true);

      let finalPromptText = promptText;
      if (files.length > 0) {
        const attachmentList = files.map(f => `- ${f.name} (${f.type})`).join("\n");
        finalPromptText = `${promptText}\n\n[Attachments:\n${attachmentList}]`;
      }

      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        text: finalPromptText,
        files: files.length > 0 ? files.map(f => ({ name: f.name, size: f.size, type: f.type, dataUrl: f.dataUrl })) : undefined
      };

      const crisisBotMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: `I can hear how much pain you are carrying right now, and I want you to know that you are not alone and your life matters. Please connect with caring professionals who are ready to support you 24/7 without judgment.

**Immediate Free & Confidential Help:**
- 📞 **988 Suicide & Crisis Lifeline**: Call or Text **988** (US & Canada, Free & 24/7)
- 💬 **Crisis Text Line**: Text **HOME** to **741741** (Free 24/7 text support)
- 🚨 **Emergency Services**: Call **911** (US/Canada), **112** (Europe), or **999** (UK)
- 🌐 **Global Crisis Directory**: Visit [FindAHelpline.com](https://findahelpline.com) for 130+ countries

You can also use the **Nearby Emergency Care & Crisis Centers** option in the banner or top toolbar to locate the closest open emergency hospital, crisis care center, or emergency dispatch in your area. Please stay safe and reach out.`
      };

      const updated = [...messagesRef.current, userMessage, crisisBotMessage];
      messagesRef.current = updated;
      setMessages(updated);
      setTimeout(() => scrollToBottom('smooth'), 50);
      return;
    }

    // 3. Check if user asks about something sensitive, provocative, mature, or adult
    if (isAdultContent(promptText)) {
      setPendingAdultPrompt({ promptText, files });

      let finalPromptText = promptText;
      if (files.length > 0) {
        const attachmentList = files.map(f => `- ${f.name} (${f.type})`).join("\n");
        finalPromptText = `${promptText}\n\n[Attachments:\n${attachmentList}]`;
      }

      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        text: finalPromptText,
        files: files.length > 0 ? files.map(f => ({ name: f.name, size: f.size, type: f.type, dataUrl: f.dataUrl })) : undefined
      };

      const confirmBotMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: "Are you sure?….We mean the bot can answer but you sure?",
        isAdultConfirmation: true,
        pendingPromptText: promptText
      };

      const updated = [...messagesRef.current, userMessage, confirmBotMessage];
      messagesRef.current = updated;
      setMessages(updated);
      setTimeout(() => scrollToBottom('smooth'), 50);
      return;
    }

    // 4. Standard execution flow
    processUserQuery(promptText, files, false);
  };

  // Intelligent Music Search Intent Recognition
  const extractMusicSearchIntent = (text: string): { isMusicSearch: boolean; query: string; autoPlay: boolean } => {
    const rawTrimmed = (text || '').trim();
    const lower = rawTrimmed.toLowerCase();

    if (!lower) return { isMusicSearch: false, query: '', autoPlay: false };

    // Ignore informational questions or user commands directed at coding/development
    if (/^(what is|who is|why |how (to|do|can)|explain|tell me about|can you explain|it should|you should|make sure)/i.test(lower)) {
      return { isMusicSearch: false, query: '', autoPlay: false };
    }

    const forbiddenQueries = new Set(['', 'or', 'and', 'requested', 'any', 'some', 'the', 'a', 'all', 'music', 'song', 'songs', 'tracks', 'track']);

    // 1. "search for [x] in (the) (built-in) music player", "search [x] in music player"
    const searchInPlayerMatch = lower.match(/(?:search(?: for)?|find|look up)\s+(.+?)\s+(?:in|on)\s+(?:the\s+)?(?:built-in\s+)?music(?:\s+player)?/i);
    if (searchInPlayerMatch && searchInPlayerMatch[1]) {
      const q = searchInPlayerMatch[1].replace(/^(a |the |some |requested )/i, '').replace(/\b(?:songs?|tracks?|music)\b/gi, '').trim();
      if (q && !forbiddenQueries.has(q) && q.length > 1) {
        return { isMusicSearch: true, query: q, autoPlay: true };
      }
    }

    // 2. "in (the) (built-in) music player, search for [x]", "in music player play [x]"
    const inPlayerSearchMatch = lower.match(/(?:in|on)\s+(?:the\s+)?(?:built-in\s+)?music(?:\s+player)?(?:,)?\s*(?:search(?: for)?|find|look up|play)\s+(.+)/i);
    if (inPlayerSearchMatch && inPlayerSearchMatch[1]) {
      const q = inPlayerSearchMatch[1].replace(/^(a |the |some |requested )/i, '').replace(/\b(?:songs?|tracks?|music)\b/gi, '').trim();
      if (q && !forbiddenQueries.has(q) && q.length > 1) {
        return { isMusicSearch: true, query: q, autoPlay: true };
      }
    }

    // 3. "search (the) (built-in) music player for [x]"
    const searchPlayerForMatch = lower.match(/(?:search|find|look up)\s+(?:the\s+)?(?:built-in\s+)?music(?:\s+player)?\s+(?:for\s+)?(.+)/i);
    if (searchPlayerForMatch && searchPlayerForMatch[1]) {
      const q = searchPlayerForMatch[1].replace(/^(a |the |some |requested )/i, '').replace(/\b(?:songs?|tracks?|music)\b/gi, '').trim();
      if (q && !forbiddenQueries.has(q) && q.length > 1) {
        return { isMusicSearch: true, query: q, autoPlay: true };
      }
    }

    // 4. "search (for) song/track/music [x]"
    const searchSongMatch = lower.match(/(?:search(?: for)?|find|look up)\s+(?:the\s+)?(?:song|music|track|artist)\s+(?:called |named |by )?(.+)/i);
    if (searchSongMatch && searchSongMatch[1]) {
      const q = searchSongMatch[1].replace(/^(a |the |some |requested )/i, '').replace(/\b(?:songs?|tracks?|music)\b/gi, '').trim();
      if (q && !forbiddenQueries.has(q) && q.length > 1) {
        return { isMusicSearch: true, query: q, autoPlay: true };
      }
    }

    // 5. "play [specific song/artist]"
    const genericMusicWords = new Set([
      'music', 'the music', 'a music', 'some music',
      'song', 'a song', 'songs', 'some songs',
      'track', 'a track', 'tracks', 'some tracks',
      'lofi', 'lo-fi', 'lofi beats', 'chill beats',
      'beats', 'some beats', 'tunes', 'some tunes',
      'phonk', 'zen', 'meditation', 'ambient',
      'study music', 'focus music', 'relaxing music'
    ]);

    const playMatch = lower.match(/^(?:can you\s+)?play\s+(?:the\s+song\s+|song\s+|track\s+)?(.+)$/i);
    if (playMatch && playMatch[1]) {
      const candidate = playMatch[1].replace(/\?+$/, '').trim();
      if (!genericMusicWords.has(candidate) && candidate.length > 1) {
        return { isMusicSearch: true, query: candidate, autoPlay: true };
      }
    }

    return { isMusicSearch: false, query: '', autoPlay: false };
  };

  const processUserQuery = async (promptText: string, attachedFilesList: any[], isUserAlreadyRendered: boolean = false) => {
    if (activeSessionId === 'welcome') {
      const newId = generateRandomUuid();
      setActiveSessionId(newId);
      try {
        localStorage.setItem('warm_ai_active_session_id', newId);
      } catch (err) {}
    }

    let updatedMessagesWithUser = messagesRef.current;
    if (!isUserAlreadyRendered) {
      // Append file info optionally to model's prompt or represent visually
      let finalPromptText = promptText;
      if (attachedFilesList.length > 0) {
        const attachmentList = attachedFilesList.map(f => `- ${f.name} (${f.type})`).join("\n");
        finalPromptText = promptText 
          ? `${promptText}\n\n[Attachments:\n${attachmentList}]`
          : `[Sent attachments:\n${attachmentList}]`;
      }

      const userMessage: Message = { 
        id: Date.now().toString(), 
        role: 'user', 
        text: finalPromptText,
        files: attachedFilesList.length > 0 ? attachedFilesList.map(f => ({ name: f.name, size: f.size, type: f.type, dataUrl: f.dataUrl })) : undefined
      };
      
      // Immediately append user message to state and messagesRef
      updatedMessagesWithUser = [...messagesRef.current, userMessage];
      messagesRef.current = updatedMessagesWithUser;
      setMessages(updatedMessagesWithUser);
    }
    
    setActiveRequestsCount(prev => prev + 1);
    setShouldAutoScroll(true); // Force scroll lock back on for new user messages
    
    // Smooth scroll down immediately for extreme responsiveness
    setTimeout(() => scrollToBottom('smooth'), 50);

    const queryLower = promptText.toLowerCase();

    // Specific play music requests
    const playMusicKeywords = [
      'play music', 'play a song', 'play lofi', 'play lo-fi', 'play some beats', 
      'play beats', 'start playing music', 'start focus music', 'turn on the music', 
      'turn on music', 'turn on lofi', 'turn on lo-fi', 'start music', 'play tunes',
      'play some music', 'play some lofi', 'play some lo-fi', 'play track', 'play some tracks',
      'start the music', 'resume music', 'resume playing'
    ];
    
    const isRecommendationQuery = queryLower.includes('recommend') || queryLower.includes('suggest') || queryLower.includes('list') || queryLower.includes('what are') || queryLower.includes('how to');
    
    const isExplicitPlayMusicRequest = (playMusicKeywords.some(keyword => queryLower.includes(keyword)) ||
      ( (queryLower.includes('play') || queryLower.includes('start') || queryLower.includes('turn on')) && 
        (queryLower.includes('music') || queryLower.includes('lofi') || queryLower.includes('lo-fi') || queryLower.includes('beats') || queryLower.includes('tunes') || queryLower.includes('song'))
      )) && !isRecommendationQuery;

    // Specific pause/stop music requests
    const pauseMusicKeywords = [
      'pause music', 'stop music', 'turn off music', 'pause the music', 
      'stop the music', 'turn off the music', 'pause lofi', 'stop lofi', 
      'pause playing', 'stop playing'
    ];
    
    const isExplicitPauseMusicRequest = pauseMusicKeywords.some(keyword => queryLower.includes(keyword)) ||
      ( (queryLower.includes('pause') || queryLower.includes('stop') || queryLower.includes('turn off') || queryLower.includes('mute')) && 
        (queryLower.includes('music') || queryLower.includes('lofi') || queryLower.includes('lo-fi') || queryLower.includes('beats') || queryLower.includes('tunes') || queryLower.includes('song'))
      );

    // Image generation detection for Gemini API
    const imageKeywords = [
      'create an image',
      'create image',
      'generate an image',
      'generate image',
      'draw an image',
      'draw a picture',
      'draw a ',
      'draw me ',
      'make an image',
      'make a picture',
      'make me an image',
      'make me a picture',
      'paint a ',
      'paint an ',
      'render an image',
      'render a picture',
      'picture of ',
      'image of ',
      'generate photo',
      'create photo',
      'make photo'
    ];

    const isInformationalQuery = queryLower.includes('how to') || queryLower.includes('code to') || queryLower.includes('tutorial') || queryLower.includes('explain') || queryLower.includes('python') || queryLower.includes('javascript');
    const isExplicitImageRequest = imageKeywords.some(k => queryLower.includes(k)) && !isInformationalQuery;

    if (isExplicitImageRequest) {
      const genImageMsgId = (Date.now() + 1).toString();
      const placeholderSkeletonMsg: Message = {
        id: genImageMsgId,
        role: 'model',
        text: `Generating image for prompt: "${promptText}"`,
        isGeneratingImage: true,
        imagePrompt: promptText
      };

      const updatedWithSkeleton = [...messagesRef.current, placeholderSkeletonMsg];
      messagesRef.current = updatedWithSkeleton;
      setMessages(updatedWithSkeleton);

      try {
        const imageRes = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...(userApiKeys.gemini ? { 'x-gemini-api-key': userApiKeys.gemini } : {})
          },
          body: JSON.stringify({ 
            prompt: promptText,
            customApiKey: userApiKeys.gemini
          })
        });

        const imageData = await imageRes.json();

        if (imageRes.ok && imageData.success && imageData.imageUrl) {
          const caption = imageData.text ? `\n\n${imageData.text}` : '';
          const responseMarkdown = `![${promptText.slice(0, 60)}](${imageData.imageUrl})${caption}`;

          const updatedWithAssistant = messagesRef.current.map(m => 
            m.id === genImageMsgId
              ? { ...m, text: responseMarkdown, isGeneratingImage: false, isTyping: false }
              : m
          );

          messagesRef.current = updatedWithAssistant;
          setMessages(updatedWithAssistant);
          setActiveRequestsCount(prev => Math.max(0, prev - 1));

          // Automatically generate summary title if generic
          const currentSessionId = activeSessionId;
          setTimeout(() => {
            setSessions(prev => {
              const currentS = prev.find(s => s.id === currentSessionId);
              if (currentS && (currentS.title === 'Conversation' || currentS.title === 'New Conversation' || !currentS.title || currentS.title === '')) {
                generateSessionSummaryTitle(currentSessionId, updatedWithAssistant);
              }
              return prev;
            });
          }, 500);

          return;
        } else {
          const errorDetails = imageData?.error || 'Failed to generate image with Gemini API.';
          const isQuotaExhausted = imageData?.isQuotaExhausted || 
            (typeof errorDetails === 'string' && (
              errorDetails.includes('429') || 
              errorDetails.includes('RESOURCE_EXHAUSTED') || 
              errorDetails.includes('quota') || 
              errorDetails.includes('Quota exceeded') ||
              errorDetails.includes('looks like we’re out for now') ||
              errorDetails.includes('looks like we\'re out for now')
            ));

          let formattedMessage = `⚠️ **Image Generation Error**: ${errorDetails}\n\n*Note: To generate images, please ensure your GEMINI_API_KEY is configured in your environment variables or secrets.*`;

          if (isQuotaExhausted) {
            setIsQuotaReached(true);
            formattedMessage = "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want";
          }

          const updatedWithError = messagesRef.current.map(m => 
            m.id === genImageMsgId
              ? {
                  ...m,
                  text: formattedMessage,
                  isGeneratingImage: false,
                  isError: !isQuotaExhausted
                }
              : m
          );

          messagesRef.current = updatedWithError;
          setMessages(updatedWithError);
          setActiveRequestsCount(prev => Math.max(0, prev - 1));
          return;
        }
      } catch (err: any) {
        console.error('Image generation error:', err);
        const errStr = String(err?.message || err || '');
        const isQuota = errStr.includes('429') || 
                        errStr.includes('RESOURCE_EXHAUSTED') || 
                        errStr.includes('quota') || 
                        errStr.includes('looks like we’re out for now') ||
                        errStr.includes('looks like we\'re out for now');

        if (isQuota) {
          setIsQuotaReached(true);
        }

        const updatedWithError = messagesRef.current.map(m => 
          m.id === genImageMsgId
            ? {
                ...m,
                text: isQuota
                  ? "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want"
                  : `⚠️ Image Generation Error: ${err.message || 'Failed to connect to server.'}`,
                isGeneratingImage: false,
                isError: !isQuota
              }
            : m
        );
        messagesRef.current = updatedWithError;
        setMessages(updatedWithError);
        setActiveRequestsCount(prev => Math.max(0, prev - 1));
        return;
      }
    }

    let messagesToSend = updatedMessagesWithUser;
    let isTaskOrReminderIntent = false;
    let createdTaskId: string | null = null;

    // Interface Control Intent Classifiers
    const isEnableWallpaper = /turn on (the )?(video )?wallpaper|enable (the )?(video )?wallpaper|activate (the )?(video )?wallpaper|start (the )?(video )?wallpaper|show (the )?(video )?wallpaper/i.test(queryLower);
    const isDisableWallpaper = /turn off (the )?(video )?wallpaper|disable (the )?(video )?wallpaper|stop (the )?(video )?wallpaper|hide (the )?(video )?wallpaper/i.test(queryLower);
    const isMuteWallpaper = /mute (the )?(video )?wallpaper|mute (the )?background video/i.test(queryLower);
    const isUnmuteWallpaper = /unmute (the )?(video )?wallpaper|unmute (the )?background video/i.test(queryLower);

    const isOpenSidebar = /open (the )?sidebar|show (the )?sidebar|expand (the )?sidebar|show (the )?(chat )?history|show (my )?chats|open (my )?chats/i.test(queryLower);
    const isCloseSidebar = /close (the )?sidebar|hide (the )?sidebar|collapse (the )?sidebar/i.test(queryLower);

    const isNextTrack = /next (song|track)|skip (song|track|this song|this track)|play next/i.test(queryLower);
    const isPrevTrack = /previous (song|track)|prev (song|track)|go back (song|track)|play previous/i.test(queryLower);
    const volumeMatch = queryLower.match(/(?:set |turn |change )?volume (?:to |at )?(\d{1,3})%?/i);
    const isMuteMusic = /(?:mute|silence) (the )?music|(?:mute|silence) (the )?song/i.test(queryLower);
    const isUnmuteMusic = /unmute (the )?music|unmute (the )?song/i.test(queryLower);
    const isOpenMusic = /open (the )?music( player)?|show (the )?music( player)?|show music card/i.test(queryLower);
    const isCloseMusic = /close (the )?music( player)?|hide (the )?music( player)?/i.test(queryLower);

    const isOpenMore = /open (the )?(more|settings|controls)( drawer)?|show (the )?(more|settings) drawer/i.test(queryLower);
    const isCloseMore = /close (the )?(more|settings|controls)( drawer)?|hide (the )?(more|settings) drawer/i.test(queryLower);
    const isOpenSocial = /open (the )?(social hub|community|friends|chat rooms)/i.test(queryLower);
    const isOpenApiKeys = /open (the )?(api keys?|byok|custom keys?)/i.test(queryLower);
    const isOpenFeedback = /(open |give |send )?feedback|report (a )?bug|report an? issue/i.test(queryLower) && (queryLower.includes('open') || queryLower.includes('give') || queryLower.includes('send') || queryLower.includes('modal'));
    const isSelectModel = /(select|choose|change|switch) (the )?(ai )?model|open model selector/i.test(queryLower);

    const isPhoneMode = (/switch to (phone|mobile) mode|(phone|mobile) layout|(phone|mobile) mode/i.test(queryLower)) && (queryLower.includes('switch') || queryLower.includes('set') || queryLower.includes('change'));
    const isDesktopMode = (/switch to (desktop|pc) mode|(desktop|pc) layout|(desktop|pc) mode/i.test(queryLower)) && (queryLower.includes('switch') || queryLower.includes('set') || queryLower.includes('change'));
    const isNewChat = /(start|create|open) (a )?(new|fresh) chat|(start|create|open) (a )?new session|clear current conversation/i.test(queryLower);

    // Browser & Device Freedom Intent Classifiers
    const isOpenCamera = /(?:open|show|start|turn on|activate|launch|access)\s+(?:the\s+|my\s+)?(?:webcam|camera)|(?:take|capture)\s+(?:a\s+)?(?:photo|picture|selfie|snapshot)|webcam/i.test(queryLower);
    const isCloseCamera = /(?:close|hide|stop|turn off|shut)\s+(?:the\s+|my\s+)?(?:webcam|camera)/i.test(queryLower);
    const isOpenFiles = /(?:access|open|browse|explore|show|manage)\s+(?:my\s+|the\s+)?(?:files|documents|file\s+manager|storage)|(?:choose|select|pick|upload)\s+(?:a\s+)?(?:file|document|image|photo|attachment)|file\s+picker/i.test(queryLower);
    const isShareScreen = /(?:share|stream|capture|record|mirror)\s+(?:my\s+|the\s+)?screen|screen\s+share/i.test(queryLower);
    const isGetLocation = /(?:where\s+am\s+i|get\s+(?:my\s+)?location|check\s+(?:my\s+)?location|access\s+(?:my\s+)?(?:gps|location)|current\s+location|my\s+coordinates)/i.test(queryLower);
    const isToggleFullscreen = /(?:toggle|enter|exit|go\s+to)?\s*fullscreen/i.test(queryLower) && (queryLower.includes('toggle') || queryLower.includes('enter') || queryLower.includes('exit') || queryLower.includes('go') || queryLower.trim() === 'fullscreen');
    const isVibrate = /(?:vibrate|haptic\s+(?:feedback|buzz)|buzz\s+(?:my\s+)?phone)/i.test(queryLower);
    const isPrint = /(?:print\s+(?:the\s+|this\s+)?(?:page|chat|conversation|screen)|print\s+document)/i.test(queryLower);
    const isExportChat = /(?:export|download|save)\s+(?:the\s+|this\s+)?(?:chat|conversation|transcript)/i.test(queryLower);
    const isCheckBattery = /(?:check\s+battery|battery\s+(?:percentage|level|status)|how\s+much\s+battery)/i.test(queryLower);
    const isOpenBluetooth = /(?:connect|pair|scan|open|turn on|enable)\s+(?:to\s+)?bluetooth|bluetooth\s+(?:devices?|settings?|pairing)|find\s+bluetooth/i.test(queryLower);
    const isDisconnectBluetooth = /disconnect\s+bluetooth|unpair\s+bluetooth/i.test(queryLower);
    const browserUrlMatch = queryLower.match(/(?:open|browse|visit|read)\s+(?:website|site|url|article|link|page)?\s*(https?:\/\/[^\s]+|[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s]*)?)/i);
    const isOpenCleanBrowser = Boolean(browserUrlMatch) || /(?:open|launch)\s+(?:the\s+)?(?:clean\s+)?browser/i.test(queryLower);
    const isToggleWakeLock = /(?:keep\s+screen\s+awake|wake\s+lock|prevent\s+sleep)/i.test(queryLower);

    const detectedTask = parseTaskIntent(promptText);
    const musicSearchIntent = extractMusicSearchIntent(promptText);
    let uiActionNote: string | null = null;

    if (detectedTask) {
      isTaskOrReminderIntent = true;
      const created = handleAddTask(detectedTask);
      createdTaskId = created.id;
      const priorityStr = detectedTask.priority && detectedTask.priority !== 'medium' ? ` with ${detectedTask.priority.toUpperCase()} priority` : '';
      uiActionNote = `(Note for assistant: The user's ${detectedTask.type} for "${detectedTask.title}"${priorityStr} has already been set and prioritized in their Tasks & Reminders sidebar. Warmly and cleanly confirm this with the concise topic "${detectedTask.title}". Do NOT output programming code, Python scripts, or random code.)`;
    } else if (isOpenBluetooth) {
      executeUiAction({ action: 'open_bluetooth' });
      uiActionNote = `[System Note: The Bluetooth device manager has been opened on screen. Warmly let the user know they can scan for and pair wireless devices.]`;
    } else if (isDisconnectBluetooth) {
      executeUiAction({ action: 'disconnect_bluetooth' });
      uiActionNote = `[System Note: Bluetooth connection disconnected. Warmly confirm this.]`;
    } else if (isOpenCleanBrowser) {
      const detectedUrl = browserUrlMatch ? browserUrlMatch[1] : undefined;
      executeUiAction({ action: 'open_browser', url: detectedUrl });
      uiActionNote = `[System Note: The clean web reader browser window has been opened for ${detectedUrl || 'browsing'} with ad and tracking filtering active. Warmly confirm this.]`;
    } else if (isToggleWakeLock) {
      executeUiAction({ action: 'set_wake_lock', enabled: true });
      uiActionNote = `[System Note: Screen wake lock activated to keep the display and playback active without sleeping. Warmly confirm this.]`;
    } else if (isOpenCamera) {
      executeUiAction({ action: 'open_camera' });
      uiActionNote = `[System Note: A live camera pop-up window has been opened with live preview, mirror toggle, front/back switching, and snapshot capture options. Warmly confirm this.]`;
    } else if (isCloseCamera) {
      executeUiAction({ action: 'close_camera' });
      uiActionNote = `[System Note: The live camera preview window has been closed. Warmly confirm this.]`;
    } else if (isOpenFiles) {
      executeUiAction({ action: 'open_file_picker' });
      uiActionNote = `[System Note: The device file manager and native file picker have been opened on screen. Warmly let the user know they can choose any files to upload or analyze.]`;
    } else if (isShareScreen) {
      executeUiAction({ action: 'share_screen' });
      uiActionNote = `[System Note: The screen sharing window has been opened for live screen display and snapshot capture. Warmly confirm this.]`;
    } else if (isGetLocation) {
      executeUiAction({ action: 'get_location' });
      uiActionNote = `[System Note: Device geolocation detection has been requested. Warmly confirm this.]`;
    } else if (isToggleFullscreen) {
      executeUiAction({ action: 'toggle_fullscreen' });
      uiActionNote = `[System Note: Fullscreen mode has been toggled on your browser screen. Warmly confirm this.]`;
    } else if (isVibrate) {
      executeUiAction({ action: 'vibrate' });
      uiActionNote = `[System Note: Device haptic vibration triggered. Warmly confirm this.]`;
    } else if (isPrint) {
      executeUiAction({ action: 'print_page' });
      uiActionNote = `[System Note: The browser print dialog has been opened. Warmly confirm this.]`;
    } else if (isExportChat) {
      executeUiAction({ action: 'export_chat' });
      uiActionNote = `[System Note: The conversation transcript has been exported and downloaded to your device as a Markdown file. Warmly confirm this.]`;
    } else if (isCheckBattery) {
      executeUiAction({ action: 'check_battery' });
      uiActionNote = `[System Note: Checking device battery level and charging status. Warmly confirm this.]`;
    } else if (musicSearchIntent.isMusicSearch && musicSearchIntent.query) {
      executeUiAction({ action: 'search_music', query: musicSearchIntent.query, play: musicSearchIntent.autoPlay });
      uiActionNote = `[System Note: The built-in music player has searched for "${musicSearchIntent.query}", loaded matching songs into the player queue, and started playback. Warmly confirm this.]`;
    } else if (isEnableWallpaper) {
      executeUiAction({ action: 'toggle_wallpaper', enabled: true });
      uiActionNote = `[System Note: The live video wallpaper background has been successfully enabled on the screen. Warmly confirm this.]`;
    } else if (isDisableWallpaper) {
      executeUiAction({ action: 'toggle_wallpaper', enabled: false });
      uiActionNote = `[System Note: The live video wallpaper background has been turned off and restored to standard dark theme. Warmly confirm this.]`;
    } else if (isMuteWallpaper) {
      executeUiAction({ action: 'set_video_mute', muted: true });
      uiActionNote = `[System Note: Video wallpaper sound has been muted. Warmly confirm this.]`;
    } else if (isUnmuteWallpaper) {
      executeUiAction({ action: 'set_video_mute', muted: false });
      uiActionNote = `[System Note: Video wallpaper sound has been unmuted. Warmly confirm this.]`;
    } else if (isOpenSidebar) {
      executeUiAction({ action: 'set_sidebar', collapsed: false });
      uiActionNote = `[System Note: The sidebar containing conversation history has been opened. Warmly confirm this.]`;
    } else if (isCloseSidebar) {
      executeUiAction({ action: 'set_sidebar', collapsed: true });
      uiActionNote = `[System Note: The sidebar has been collapsed to maximize your screen space. Warmly confirm this.]`;
    } else if (isNextTrack) {
      executeUiAction({ action: 'next_track' });
      uiActionNote = `[System Note: The music player has skipped to the next track. Warmly confirm this.]`;
    } else if (isPrevTrack) {
      executeUiAction({ action: 'prev_track' });
      uiActionNote = `[System Note: The music player has returned to the previous track. Warmly confirm this.]`;
    } else if (volumeMatch && volumeMatch[1]) {
      const volNum = parseInt(volumeMatch[1], 10);
      executeUiAction({ action: 'set_volume', volume: volNum });
      uiActionNote = `[System Note: Music volume has been set to ${volNum}%. Warmly confirm this.]`;
    } else if (isMuteMusic) {
      executeUiAction({ action: 'mute_music' });
      uiActionNote = `[System Note: The music player has been muted. Warmly confirm this.]`;
    } else if (isUnmuteMusic) {
      executeUiAction({ action: 'unmute_music' });
      uiActionNote = `[System Note: The music player has been unmuted. Warmly confirm this.]`;
    } else if (isOpenMusic) {
      executeUiAction({ action: 'open_music' });
      uiActionNote = `[System Note: The music player controls card has been opened on your screen. Warmly confirm this.]`;
    } else if (isCloseMusic) {
      executeUiAction({ action: 'close_music' });
      uiActionNote = `[System Note: The music player controls card has been minimized. Warmly confirm this.]`;
    } else if (isOpenMore) {
      executeUiAction({ action: 'open_drawer', drawer: 'more' });
      uiActionNote = `[System Note: The More Controls drawer has been opened on screen. Warmly confirm this.]`;
    } else if (isCloseMore) {
      executeUiAction({ action: 'open_drawer', drawer: 'close' });
      uiActionNote = `[System Note: The More Controls drawer has been closed. Warmly confirm this.]`;
    } else if (isOpenSocial) {
      executeUiAction({ action: 'open_modal', modal: 'social' });
      uiActionNote = `[System Note: The Social Hub & Community window has been opened for live chat rooms, DMs, and friend connections. Warmly confirm this.]`;
    } else if (isOpenApiKeys) {
      executeUiAction({ action: 'open_modal', modal: 'api_keys' });
      uiActionNote = `[System Note: The Custom API Keys (BYOK) modal has been opened. Warmly confirm this.]`;
    } else if (isOpenFeedback) {
      executeUiAction({ action: 'open_modal', modal: 'feedback' });
      uiActionNote = `[System Note: The Feedback & Support modal has been opened. Warmly confirm this.]`;
    } else if (isSelectModel) {
      executeUiAction({ action: 'open_modal', modal: 'models' });
      uiActionNote = `[System Note: The AI Reasoning Model selection menu has been opened. Warmly confirm this.]`;
    } else if (isPhoneMode) {
      executeUiAction({ action: 'set_layout', mode: 'phone' });
      uiActionNote = `[System Note: The app display has been switched to Phone layout format. Warmly confirm this.]`;
    } else if (isDesktopMode) {
      executeUiAction({ action: 'set_layout', mode: 'desktop' });
      uiActionNote = `[System Note: The app display has been switched to Desktop layout format. Warmly confirm this.]`;
    } else if (isNewChat) {
      executeUiAction({ action: 'new_chat' });
      uiActionNote = `[System Note: A fresh conversation session has been started. Greet the user warmly.]`;
    } else if (isExplicitPlayMusicRequest) {
      let trackQuery: string | undefined = undefined;
      if (queryLower.includes('phonk')) trackQuery = 'phonk';
      else if (queryLower.includes('zen') || queryLower.includes('meditation')) trackQuery = 'zen';
      else if (queryLower.includes('study') || queryLower.includes('focus')) trackQuery = 'focus';
      else if (queryLower.includes('ambient') || queryLower.includes('noise')) trackQuery = 'pink noise';
      else if (queryLower.includes('lofi') || queryLower.includes('lo-fi')) trackQuery = 'lofi';

      executeUiAction({ action: 'play_music', query: trackQuery });
      uiActionNote = `[System Note: The background music player has successfully started playing ${trackQuery ? trackQuery + ' ' : ''}music in response to your explicit request. Inform the user of this warmly.]`;
    } else if (isExplicitPauseMusicRequest) {
      executeUiAction({ action: 'pause_music' });
      uiActionNote = `[System Note: The background music player has successfully paused playback in response to your explicit request. Inform the user of this warmly.]`;
    }

    if (uiActionNote) {
      const lastMsg = updatedMessagesWithUser[updatedMessagesWithUser.length - 1];
      messagesToSend = [
        ...updatedMessagesWithUser.slice(0, -1),
        { ...lastMsg, text: `${lastMsg.text}\n\n${uiActionNote}` }
      ];
    }

    try {
      if (selectedModel === 'groq') {
        const queryLower = promptText.toLowerCase();
        const isSearchExplicitlyRequested = 
          queryLower.includes('search') || 
          queryLower.includes('live') || 
          queryLower.includes('realtime') || 
          queryLower.includes('real-time') || 
          queryLower.includes('google') || 
          queryLower.includes('web') || 
          queryLower.includes('online') || 
          queryLower.includes('http') || 
          queryLower.includes('url') || 
          queryLower.includes('lookup') ||
          queryLower.includes('latest') ||
          queryLower.includes('current');

        if (isSearchExplicitlyRequested) {
          const isSocialQuery = queryLower.includes('reddit') || 
                                queryLower.includes('twitter') || 
                                queryLower.includes('x.com') || 
                                queryLower.includes('tweet') ||
                                queryLower.includes('bilibili') || 
                                queryLower.includes('social media') ||
                                queryLower.includes('trends') ||
                                queryLower.includes('thread');

          if (isSocialQuery) {
          try {
            setLoadingStatus('Insight is routing through Agent-Reach platforms...');
            const searchRes = await fetch('/api/social-search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: promptText })
            });
            if (searchRes.ok) {
              const searchData = await searchRes.json();
              if (searchData && searchData.compiled) {
                const lastMsg = updatedMessagesWithUser[updatedMessagesWithUser.length - 1];
                const contextInjectedText = `[Agent-Reach Social Context - ${searchData.platform}]\n${searchData.compiled}\n\nUser Prompt: ${lastMsg.text}`;
                messagesToSend = [
                  ...updatedMessagesWithUser.slice(0, -1),
                  { ...lastMsg, text: contextInjectedText }
                ];
              }
            }
          } catch (searchErr) {
            console.error('Failed to retrieve Agent-Reach search results:', searchErr);
          } finally {
            setLoadingStatus('Assistant is thinking');
          }
        } else {
          try {
            setLoadingStatus('Insight is researching the web...');
            const searchRes = await fetch('/api/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ query: promptText })
            });

            let searchData;
            if (searchRes.ok) {
              searchData = await searchRes.json();
              if (searchData && searchData.compiled) {
                const lastMsg = updatedMessagesWithUser[updatedMessagesWithUser.length - 1];
                const engineName = (searchData.source === 'serper' || searchData.source === 'serper_simulated') ? 'Google Search' : 'Web';
                const contextInjectedText = `[${engineName} Research Context]\n${searchData.compiled}\n\nUser Prompt: ${lastMsg.text}`;
                messagesToSend = [
                  ...updatedMessagesWithUser.slice(0, -1),
                  { ...lastMsg, text: contextInjectedText }
                ];
              }
            } else {
              const errorData = await searchRes.json().catch(() => ({}));
              if (errorData.fallbackToSerper) {
                throw new Error("Tavily failed, transitioning to Serper fallback.");
              } else {
                throw new Error(errorData.error || "Search route failed without explicit fallback indicator.");
              }
            }
          } catch (searchErr) {
            console.warn('Tavily search failed, transitioning to Serper fallback...', searchErr);
            // Dynamic transition of loader text to Serper/Google Search
            setLoadingStatus('Insight is falling back to Google...');
            
            try {
              const fallbackRes = await fetch('/api/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: promptText, forceSerper: true })
              });

              if (fallbackRes.ok) {
                const searchData = await fallbackRes.json();
                if (searchData && searchData.compiled) {
                  const lastMsg = updatedMessagesWithUser[updatedMessagesWithUser.length - 1];
                  const contextInjectedText = `[Google Search Fallback Context]\n${searchData.compiled}\n\nUser Prompt: ${lastMsg.text}`;
                  messagesToSend = [
                    ...updatedMessagesWithUser.slice(0, -1),
                    { ...lastMsg, text: contextInjectedText }
                  ];
                }
              } else {
                console.error('Serper fallback search failed as well.');
              }
            } catch (serperErr) {
              console.error('Error during Serper fallback request:', serperErr);
            }
          } finally {
            setLoadingStatus('Assistant is thinking');
          }
        }
        } else {
          setLoadingStatus('Assistant is thinking');
        }
      } else {
        setLoadingStatus('Assistant is thinking');
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(userApiKeys.gemini ? { 'x-gemini-api-key': userApiKeys.gemini } : {}),
          ...(userApiKeys.groq ? { 'x-groq-api-key': userApiKeys.groq } : {}),
          ...(userApiKeys.deepseek ? { 'x-deepseek-api-key': userApiKeys.deepseek } : {}),
          ...(userApiKeys.kimi ? { 'x-kimi-api-key': userApiKeys.kimi } : {})
        },
        body: JSON.stringify({ 
          messages: messagesToSend,
          model: selectedModel,
          customApiKeys: userApiKeys
        })
      });

      const isQuotaHeader = response.headers.get('x-quota-exhausted') === 'true' || response.status === 429;
      if (isQuotaHeader) {
        setIsQuotaReached(true);
      }

      if (!response.ok) {
        let errorMsg = 'Failed to fetch response';
        try {
          const errData = await response.json();
          if (errData && errData.error) {
            errorMsg = errData.error;
          }
        } catch (e) {}
        throw new Error(errorMsg);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder('utf-8');
      if (!reader) throw new Error('No reader available to consume stream');

      // Add a placeholder message for the assistant
      const assistantMessageId = (Date.now() + 1).toString();
      
      const updatedWithAssistant: Message[] = [
        ...messagesRef.current,
        { id: assistantMessageId, role: 'model', text: '', isTyping: true }
      ];
      messagesRef.current = updatedWithAssistant;
      setMessages(updatedWithAssistant);
      
      // We can turn off the thinking indicator for this request now that its block is rendering
      setActiveRequestsCount(prev => Math.max(0, prev - 1));

      let done = false;
      let accumulatedText = '';

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: !done });
          accumulatedText += chunk;
          
          const isQuotaNotice = isQuotaHeader || 
            accumulatedText.includes("looks like we’re out for now") || 
            accumulatedText.includes("looks like we're out for now") || 
            accumulatedText.includes("RESOURCE_EXHAUSTED") || 
            accumulatedText.includes("Quota exceeded") || 
            accumulatedText.includes("API Quota Limit Notice");

          let displayText = accumulatedText
            .replace(/<!--TASK:[\s\S]*?-->/g, '')
            .replace(/<!--UI_ACTION:[\s\S]*?-->/g, '')
            .replace(/\[System Note:[\s\S]*?\]/g, '')
            .replace(/\(Note for assistant:[\s\S]*?\)/g, '')
            .replace(/\(Reminder\/Task Note:[\s\S]*?\)/g, '')
            .replace(/\(Context:[\s\S]*?\)/g, '')
            .replace(/FLOW_SLOW|FLOW_NORMAL|FLOW_FAST/g, '');

          if (isQuotaNotice) {
            setIsQuotaReached(true);
            displayText = "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want";
          }

          const updatedStreaming = messagesRef.current.map(msg => 
            msg.id === assistantMessageId 
              ? { ...msg, text: displayText, isTyping: true }
              : msg
          );
          messagesRef.current = updatedStreaming;
          setMessages(updatedStreaming);
        }
      }

      // Check for Gemini-understood task topic tag: <!--TASK:{"type":"...","topic":"..."}-->
      const taskTagMatch = accumulatedText.match(/<!--TASK:([\s\S]*?)-->/);
      if (taskTagMatch) {
        try {
          const parsed = JSON.parse(taskTagMatch[1]);
          if (parsed && parsed.topic) {
            const cleanTopic = String(parsed.topic).trim();
            if (cleanTopic) {
              if (createdTaskId) {
                setTasks(prev => prev.map(t => t.id === createdTaskId ? { ...t, title: cleanTopic } : t));
              } else {
                handleAddTask({
                  type: parsed.type || 'reminder',
                  title: cleanTopic,
                  durationSeconds: parsed.durationSeconds,
                  targetTime: parsed.durationSeconds ? Date.now() + parsed.durationSeconds * 1000 : undefined,
                  timeString: parsed.timeString,
                  completed: false,
                  priority: parsed.priority || 'medium'
                });
              }
            }
          }
        } catch (e) {
          console.warn('Could not parse task metadata tag from response:', e);
        }
      }

      // Execute autonomous interface control action tags from the chatbot: <!--UI_ACTION:{"action":"..."}-->
      const uiActionMatches = Array.from(accumulatedText.matchAll(/<!--UI_ACTION:([\s\S]*?)-->/g));
      for (const match of uiActionMatches) {
        try {
          const parsed = JSON.parse(match[1]);
          if (Array.isArray(parsed)) {
            parsed.forEach(a => executeUiAction(a));
          } else if (parsed && typeof parsed === 'object') {
            executeUiAction(parsed);
          }
        } catch (e) {
          console.warn('Could not parse UI_ACTION tag from response:', e);
        }
      }

      const isQuotaNotice = isQuotaHeader || 
        accumulatedText.includes("looks like we’re out for now") || 
        accumulatedText.includes("looks like we're out for now") || 
        accumulatedText.includes("RESOURCE_EXHAUSTED") || 
        accumulatedText.includes("Quota exceeded") || 
        accumulatedText.includes("API Quota Limit Notice");

      let sanitizedFinal = (isQuotaNotice
        ? "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want"
        : accumulatedText)
        .replace(/<!--TASK:[\s\S]*?-->/g, '')
        .replace(/<!--UI_ACTION:[\s\S]*?-->/g, '')
        .replace(/\[System Note:[\s\S]*?\]/g, '')
        .replace(/\(Note for assistant:[\s\S]*?\)/g, '')
        .replace(/\(Reminder\/Task Note:[\s\S]*?\)/g, '')
        .replace(/\(Context:[\s\S]*?\)/g, '')
        .replace(/FLOW_SLOW|FLOW_NORMAL|FLOW_FAST/g, '')
        .trim();

      if (isTaskOrReminderIntent) {
        // Strip accidental programming code blocks (e.g., python scripts) from task/reminder confirmation
        sanitizedFinal = sanitizedFinal.replace(/```(?:python|javascript|typescript|js|ts|bash|sh)?[\s\S]*?```/gi, '').trim();
      }

      // Perform dual safety check on bot reply
      const botSafetyCheck = checkAndSanitizeBotReply(sanitizedFinal);
      if (botSafetyCheck.isCrisisMentioned) {
        setShowCrisisBanner(true);
      }

      const finalText = botSafetyCheck.safeText;

      if (isQuotaNotice) {
        setIsQuotaReached(true);
      }

      // Mark typing as completed once the stream is fully consumed
      const updatedFinished = messagesRef.current.map(msg => 
        msg.id === assistantMessageId 
          ? { ...msg, text: finalText, isTyping: false }
          : msg
      );
      messagesRef.current = updatedFinished;
      setMessages(updatedFinished);

      // Automatically generate a one-line summary title if the session title is currently generic
      const currentSessionId = activeSessionId;
      setTimeout(() => {
        setSessions(prev => {
          const currentS = prev.find(s => s.id === currentSessionId);
          if (currentS && (currentS.title === 'Conversation' || currentS.title === 'New Conversation' || !currentS.title || currentS.title === '')) {
            generateSessionSummaryTitle(currentSessionId, updatedFinished);
          }
          return prev;
        });
      }, 500);

      // Trigger browser push notification if enabled and user has left the app/tab
      if (notificationsEnabled && typeof window !== 'undefined' && 'Notification' in window) {
        if (document.visibilityState === 'hidden' || !document.hasFocus()) {
          // Remove potential internal system instructions/notes for clean display
          const cleanText = accumulatedText.replace(/\[System Note:.*?\]/g, '').trim();
          const previewText = cleanText.length > 120 
            ? cleanText.substring(0, 120) + '...' 
            : cleanText;

          sendDeviceNotification("New Reply from Insight AI", previewText, "insight-ai-reply");
        }
      }
    } catch (error: any) {
      console.error('Chat error:', error);
      setActiveRequestsCount(prev => Math.max(0, prev - 1));
      
      const errString = String(error?.message || error || '');
      const isQuota = errString.includes('429') || 
                      errString.includes('RESOURCE_EXHAUSTED') || 
                      errString.includes('quota') || 
                      errString.includes('Quota') || 
                      errString.includes('rate limit') || 
                      errString.includes('Rate limit') || 
                      errString.includes('looks like we’re out for now') ||
                      errString.includes('looks like we\'re out for now');

      if (isQuota) {
        setIsQuotaReached(true);
      }

      const errorMessageId = (Date.now() + 1).toString();
      const errorText = isQuota
        ? "hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want"
        : (error.message || 'Please verify your API key and try again.');

      const updatedWithError: Message[] = [
        ...messagesRef.current,
        { 
          id: errorMessageId, 
          role: 'model', 
          text: errorText,
          isError: !isQuota
        }
      ];
      messagesRef.current = updatedWithError;
      setMessages(updatedWithError);
    }
  };


  const sortedSessions = useMemo(() => {
    const seen = new Set<string>();
    const unique = sessions.filter(s => {
      if (!s || !s.id) return false;
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
    return unique.sort((a, b) => {
      const aPinned = a.pinned ? 1 : 0;
      const bPinned = b.pinned ? 1 : 0;
      if (aPinned !== bPinned) {
        return bPinned - aPinned; // Pinned first
      }
      return (b.createdAt || 0) - (a.createdAt || 0); // Newer first
    });
  }, [sessions]);

  // Live video is active when wallpaper mode is turned on and music has started playing
  const isVideoActuallyPlaying = isWallpaperMode && hasUserStartedMusic && isPlaying;

  return (
    <motion.div
      key="main-app"
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={cn(
        "flex h-screen w-screen overflow-hidden text-zinc-100 font-sans relative transition-colors duration-500",
        isWallpaperMode ? "bg-black" : "bg-zinc-950"
      )}
    >
      {/* Toast for Video Wallpaper feedback */}
      <AnimatePresence>
        {videoNotification && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-xl bg-zinc-900/90 text-white text-xs font-medium border border-blue-500/40 shadow-xl flex items-center gap-2 backdrop-blur-md"
          >
            <Video className="w-4 h-4 text-blue-400" />
            <span>{videoNotification}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* App Wallpaper Background Layer (Image uploaded by user) */}
      <div
        key="app-live-image-backdrop"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      >
        {backgroundVideoUrl ? (
          <video
            ref={backgroundVideoRef}
            key={backgroundVideoUrl}
            src={backgroundVideoUrl}
            autoPlay
            loop
            muted={isVideoMuted}
            playsInline
            className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
          />
        ) : (
          <img
            src={APP_BACKGROUND_IMAGE}
            alt="Insight App Wallpaper Background"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0 filter brightness-[0.92] contrast-[1.04]"
          />
        )}

        {/* Subtle liquid glass ambient backdrop lighting overlay for contrast & readability */}
        <div className="absolute inset-0 bg-black/40 pointer-events-none z-[1]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/60 pointer-events-none z-[1]" />
      </div>

      {/* HTML5 Reliable Local Audio Player */}
      <audio
        ref={audioRef}
        src={currentTrack?.url || '/audio/track1.mp3'}
        preload="auto"
        onTimeUpdate={handleAudioTimeUpdate}
        onLoadedMetadata={handleAudioLoadedMetadata}
        onEnded={handleAudioEnded}
      />

      {/* Invisible file input for uploading user MP4 video */}
      <input
        ref={videoFileInputRef}
        type="file"
        accept="video/mp4,video/*"
        className="hidden"
        onChange={handleVideoFileSelect}
      />

      {/* Universal YouTube Audio Streamer (Continuous background audio engine) */}
      {hasUserStartedMusic && (currentTrack?.youtubeId || (currentTrack as any)?.isPlaylist) && !currentTrack?.url && (
        <div 
          aria-hidden="true"
          className="fixed top-0 left-0 w-2 h-2 pointer-events-none select-none z-[99999]"
          style={{ opacity: 0.001, overflow: 'hidden' }}
        >
          <iframe
            id="yt-player"
            key={currentTrackId}
            src={(currentTrack as any).isPlaylist 
              ? `https://www.youtube-nocookie.com/embed/videoseries?list=${currentTrackId}&enablejsapi=1&autoplay=${isPlaying ? 1 : 0}&controls=0&modestbranding=1&rel=0&iv_load_policy=3&playsinline=1&cc_load_policy=0&disablekb=1&fs=0`
              : `https://www.youtube-nocookie.com/embed/${currentTrackId}?enablejsapi=1&autoplay=${isPlaying ? 1 : 0}&controls=0&modestbranding=1&rel=0&iv_load_policy=3&playsinline=1&cc_load_policy=0&disablekb=1&fs=0`
            }
            className="w-full h-full pointer-events-none"
            allow="autoplay; encrypted-media"
            title="YouTube Music Stream"
          />
        </div>
      )}

      {/* Sidebar: Mobile Sliding Drawer (Phone) vs Dedicated Desktop Panel (Desktop) */}
      <AnimatePresence>
        {!isSidebarCollapsed && (
          <>
            {/* Mobile backdrop scrim (Phone mode) */}
            {device.isPhone && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs cursor-pointer"
                onClick={() => setIsSidebarCollapsed(true)}
              />
            )}

            <motion.aside
              initial={device.isPhone ? { x: '-100%', opacity: 0.8 } : { width: 0, opacity: 0 }}
              animate={device.isPhone ? { x: 0, opacity: 1 } : { width: 310, opacity: 1 }}
              exit={device.isPhone ? { x: '-100%', opacity: 0 } : { width: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeInOut" }}
              className={cn(
                "flex flex-col overflow-hidden select-none transition-colors duration-300",
                device.isPhone
                  ? "fixed inset-y-0 left-0 w-[86vw] max-w-sm h-full z-50 shadow-2xl border-r border-zinc-800/80"
                  : "relative h-full shrink-0 z-20 border-r border-zinc-800/80",
                isWallpaperMode
                  ? "bg-zinc-950/95 backdrop-blur-3xl"
                  : "bg-zinc-950/98 backdrop-blur-2xl"
              )}
              style={device.isPhone ? undefined : { minWidth: 0 }}
            >
              <div className={cn(
                "h-full flex flex-col min-h-0 px-3",
                device.isPhone ? "w-full" : "w-[310px]"
              )}>
              {/* Sidebar Header */}
              <div className={cn(
                "py-3.5 px-2 border-b flex items-center justify-between transition-colors shrink-0",
                isWallpaperMode ? "border-white/10" : "border-zinc-800/80"
              )}>
                <div className="flex items-center gap-2.5">
                  <div 
                    className="w-7 h-7 rounded-lg overflow-hidden flex items-center justify-center bg-transparent border-0 select-none pointer-events-none"
                  >
                    <img
                      src={LOGO_SRC}
                      alt="Insight Logo"
                      className="w-full h-full object-cover scale-[1.15] mix-blend-screen filter brightness-125 contrast-110 drop-shadow-[0_0_2px_rgba(255,255,255,0.7)]"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      onError={(e) => {
                        if (e.currentTarget.src !== window.location.origin + '/logo.jpg') {
                          e.currentTarget.src = '/logo.jpg';
                        }
                      }}
                    />
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-100 text-sm tracking-tight">
                      <WavingLightText text="Insight AI" isSidebar baseColor="#f4f4f5" />
                    </span>
                    <span className="text-[10px] text-zinc-400 block -mt-0.5">Conversations & Tools</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleNewChat}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5 border shadow-xs",
                      isWallpaperMode 
                        ? "bg-white/10 hover:bg-white/15 border-white/20" 
                        : "bg-zinc-850 hover:bg-zinc-800 border-zinc-700 text-zinc-100"
                    )}
                    title="Start New Chat"
                  >
                    <Plus className="w-3.5 h-3.5 text-zinc-300" />
                    <span>New Chat</span>
                  </button>
                  <button
                    onClick={() => setIsSidebarCollapsed(true)}
                    className={cn(
                      "p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer border",
                      isWallpaperMode ? "hover:bg-white/10 border-white/10" : "hover:bg-zinc-800 border-zinc-700/80"
                    )}
                    title={device.isPhone ? "Close sidebar" : "Collapse sidebar"}
                    aria-label={device.isPhone ? "Close sidebar" : "Collapse sidebar"}
                  >
                    {device.isPhone ? <X className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Sidebar Content */}
              <div 
                className="flex-1 overflow-y-auto py-3 px-1 space-y-1 scrollbar-thin scrollbar-thumb-zinc-800"
              >
                <div className="text-xs font-semibold text-zinc-500 px-3 uppercase tracking-wider mb-2 mt-1 flex items-center justify-between">
                  <WavingLightText text="Previous Conversations" isSidebar baseColor="#71717a" />
                  <span className="text-[10px] text-zinc-600 font-normal lowercase">{sortedSessions.length} total</span>
                </div>
       
                {sortedSessions.length === 0 ? (
                  <div className="text-center text-xs text-zinc-500 py-6">
                    No previous chats
                  </div>
                ) : (
                  sortedSessions.map((session, idx) => {
                    const isActive = session.id === activeSessionId;
                    const isPinned = session.pinned;
                    return (
                      <div
                        key={`${session.id}-${idx}`}
                        onMouseDown={(e) => startLongPress(session.id, e)}
                        onMouseUp={(e) => endLongPress(session.id, e)}
                        onMouseLeave={cancelLongPress}
                        onTouchStart={(e) => startLongPress(session.id, e)}
                        onTouchEnd={(e) => endLongPress(session.id, e)}
                        onTouchMove={handleTouchMove}
                        className={cn(
                          "group w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left text-[13px] transition-all cursor-pointer relative select-none",
                          isWallpaperMode
                            ? isActive
                              ? "bg-white/[0.16] border border-white/30 text-white font-medium backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]"
                              : "text-zinc-300 border border-transparent hover:bg-white/[0.08] hover:text-white"
                            : isActive
                              ? "bg-zinc-800 border border-zinc-700 text-zinc-100 font-medium shadow-xs"
                              : "text-zinc-400 border border-transparent hover:bg-zinc-850 hover:text-zinc-200"
                        )}
                        style={{ touchAction: 'pan-y' }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-8">
                          {isPinned ? (
                            <Pin className="w-3.5 h-3.5 flex-shrink-0 text-amber-400 fill-amber-400 rotate-45" />
                          ) : (
                            <MessageSquare className={cn("w-3.5 h-3.5 flex-shrink-0", isActive ? "text-zinc-200" : "text-zinc-500")} />
                          )}
                          <span className="truncate session-title-text">{renderTextWithEmojis(session.title || 'Conversation')}</span>
                        </div>
                        <div className="absolute right-2 flex items-center gap-1">
                          {isPinned && !isActive && (
                            <Pin className="w-3 h-3 text-zinc-500 fill-zinc-500 rotate-45" />
                          )}
                          {session.messages && session.messages.filter(m => m.role === 'user').length > 0 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                generateSessionSummaryTitle(session.id, session.messages);
                              }}
                              disabled={summarizingSessionIds.includes(session.id)}
                              className={cn(
                                "p-1 rounded-lg text-zinc-500 hover:text-amber-400 hover:bg-zinc-700/50 transition-all",
                                summarizingSessionIds.includes(session.id) ? "opacity-100 animate-spin" : "opacity-0 group-hover:opacity-100 focus:opacity-100"
                              )}
                              title="Generate AI Title Summary"
                              aria-label="Generate AI Title Summary"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              handleDeleteSession(session.id, e);
                            }}
                            className="p-1 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-700/50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all"
                            title="Delete conversation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Sleek Professional Upgrade / Payment Container (Expandable in sidebar) */}
              {!isAppGloballyUpgraded && isPaymentCardExpanded && (
                <div className="my-2 p-3 rounded-xl border border-zinc-800 bg-zinc-900/70 text-left relative overflow-hidden group shrink-0">
                  <div className="relative z-10 max-h-[280px] overflow-y-auto pr-1 select-none scrollbar-thin scrollbar-thumb-zinc-700">
                    <div className="flex items-center gap-1.5 mb-1 text-[11px] font-semibold text-amber-400">
                      <span className="flex h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                      Community Plan ($1/month)
                    </div>
                    <p className="text-[11px] text-zinc-300 leading-relaxed mb-2.5">
                      Unlock rotating Groq clusters and premium AI model features for just $1/month.
                    </p>

                    {requestStatusMessage && (
                      <div className="mb-2 p-2 rounded-lg px-3 text-center bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-400 leading-normal">
                        {requestStatusMessage}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                      <div>
                        <label className="block text-[9px] uppercase tracking-wider font-semibold text-zinc-400 mb-1 px-1">
                          Payment Platform
                        </label>
                        <select
                          value={preferredPlatform}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPreferredPlatform(val);
                            if (val === "UPI (India)") {
                              setIsUpiQrModalOpen(true);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200 text-[11px] focus:outline-none focus:border-zinc-500 transition-all appearance-none cursor-pointer"
                        >
                          <option value="PayPal (Global)">PayPal (Global)</option>
                          <option value="UPI (India)">UPI (India)</option>
                          <option value="YouTube Channel (@uniuni-u3v)">
                            YouTube Channel (@uniuni-u3v) {isYoutubeSubscribed ? '✓' : ''}
                          </option>
                          <option value="Buy Me a Coffee">Buy Me a Coffee</option>
                          <option value="Crypto (USDT/BTC)">Crypto (USDT/BTC)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[9px] uppercase tracking-wider font-semibold text-zinc-400 mb-1 px-1">
                          Contact Handle / Email
                        </label>
                        <input
                          type="text"
                          value={userEmail}
                          onChange={(e) => setUserEmail(e.target.value)}
                          placeholder="Discord, Gmail or YouTube..."
                          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200 placeholder-zinc-500 text-[11px] focus:outline-none focus:border-zinc-500 transition-all"
                        />
                      </div>
                    </div>

                    {preferredPlatform === "UPI (India)" && (
                      <button
                        type="button"
                        onClick={() => setIsUpiQrModalOpen(true)}
                        className="w-full mb-2 py-1.5 px-3 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-semibold text-[11px] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5 text-amber-400" />
                        <span>View UPI QR Code (Sarang Tk)</span>
                      </button>
                    )}

                    {preferredPlatform === "YouTube Channel (@uniuni-u3v)" && (
                      <div className="space-y-1.5 mb-2">
                        <a
                          href="https://youtube.com/@uniuni-u3v?si=KcclN1qwyO8Df-h5"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={handleYoutubeSubscribeClick}
                          className={cn(
                            "w-full py-2 px-3 rounded-lg border font-semibold text-[11px] transition-all flex items-center justify-between gap-1.5 cursor-pointer group shadow-xs",
                            isYoutubeSubscribed
                              ? "bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-300"
                              : "bg-red-600/20 hover:bg-red-600/30 border-red-500/40 text-red-300"
                          )}
                          title="Open YouTube channel to subscribe"
                        >
                          <div className="flex items-center gap-2">
                            {isYoutubeSubscribed ? (
                              <div className="w-4 h-4 rounded-full bg-emerald-500/25 flex items-center justify-center">
                                <Check className="w-3 h-3 text-emerald-400 stroke-[2.5]" />
                              </div>
                            ) : (
                              <Play className="w-3.5 h-3.5 text-red-400 fill-current group-hover:scale-110 transition-transform" />
                            )}
                            <span>{isYoutubeSubscribed ? "Subscribed (@uniuni-u3v)" : "Subscribe to YouTube (@uniuni-u3v)"}</span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 text-[10px]">
                            {isYoutubeSubscribed ? (
                              <span className="font-mono px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                                <Check className="w-2.5 h-2.5 stroke-[3]" /> Verified
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-zinc-400 group-hover:text-zinc-200">
                                Subscribe <ExternalLink className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </a>

                        {/* Visual checkmark confirmation badge */}
                        {isYoutubeSubscribed && (
                          <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-between gap-2 text-[10px] text-emerald-300">
                            <div className="flex items-center gap-1.5 font-medium min-w-0">
                              <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              <span className="truncate">Subscription checkmark unlocked!</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setIsYoutubeSubscribed(false);
                                try {
                                  localStorage.removeItem('insight_youtube_subscribed');
                                } catch (err) {}
                              }}
                              className="text-[9px] text-zinc-400 hover:text-zinc-200 cursor-pointer underline shrink-0"
                              title="Reset subscription status"
                            >
                              Reset
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleRequestGlobalUpgrade}
                        disabled={isRequesting}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-zinc-100 text-zinc-900 font-semibold text-[11px] hover:bg-white transition-colors flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-50 cursor-pointer"
                      >
                        {isRequesting ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Requesting...
                          </>
                        ) : (
                          "Subscribe Monthly ($1)"
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsPaymentCardExpanded(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-700 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-zinc-100 text-[10px] font-medium transition-colors cursor-pointer shrink-0"
                        title="Collapse payment card"
                      >
                        I don't want to
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Collapsed Payment Card Quick Trigger */}
              {!isAppGloballyUpgraded && !isPaymentCardExpanded && (
                <button
                  type="button"
                  onClick={() => setIsPaymentCardExpanded(true)}
                  className="w-full my-2 py-2 px-3 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-medium text-xs flex items-center justify-between transition-all cursor-pointer shadow-xs group shrink-0"
                  title="Open payment card"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
                    <span className="font-semibold text-amber-200">Can I pay?</span>
                  </div>
                  <span className="text-[10px] font-semibold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-md border border-amber-500/30 group-hover:border-amber-500/50 transition-colors">
                    $1 / month
                  </span>
                </button>
              )}

              {/* If already globally upgraded, show a subtle success indicator */}
              {isAppGloballyUpgraded && (
                <div className="my-2 p-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-left shrink-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Global Upgrade Active
                  </div>
                </div>
              )}

              {/* Dedicated Discord Community Card */}
              <div className="mb-2 p-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-850/80 border border-zinc-800/80 hover:border-zinc-700/80 flex items-center justify-between gap-3 shrink-0 transition-colors group/card">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-zinc-200 tracking-tight flex items-center gap-1.5">
                    Community
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    Join discussion & support
                  </div>
                </div>

                <div className="relative group/discord shrink-0">
                  <a
                    href="https://discord.gg/YJH2UE3F4T"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Join our Discord community"
                    className="w-8 h-8 rounded-lg bg-zinc-800/80 hover:bg-[#5865F2]/20 border border-zinc-700/80 hover:border-[#5865F2]/60 text-zinc-400 hover:text-[#5865F2] flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]/40"
                  >
                    <svg
                      className="w-4 h-4 fill-current transition-transform duration-150 group-hover/discord:scale-110"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.893.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                    </svg>
                  </a>

                  {/* Tooltip */}
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full mb-2 right-0 opacity-0 translate-y-1 scale-95 group-hover/discord:opacity-100 group-hover/discord:translate-y-0 group-hover/discord:scale-100 transition-all duration-150 ease-out z-50 flex flex-col items-end"
                  >
                    <div className="relative flex flex-col items-center">
                      <span className="whitespace-nowrap rounded-md bg-zinc-950/95 backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium text-zinc-200 shadow-xl border border-zinc-700/80 tracking-tight select-none">
                        Join our Discord community
                      </span>
                      <div className="w-full flex justify-end pr-3">
                        <span className="h-1.5 w-1.5 -mt-0.5 rotate-45 bg-zinc-950 border-r border-b border-zinc-700/80"></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sidebar Footer */}
              <div 
                onClick={() => {
                  setIsAuthModalOpen(true);
                }}
                className="p-3 border-t border-zinc-800/80 bg-zinc-900/50 rounded-xl mb-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-zinc-850 transition-colors shrink-0"
                title={firebaseUser ? "Cloud SQL Sync Status & Settings" : "Click to Sign In with Google"}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {firebaseUser?.photoURL ? (
                    <img 
                      src={firebaseUser.photoURL} 
                      alt="Google Avatar" 
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full border border-zinc-700 object-cover shrink-0" 
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200 font-semibold text-xs shrink-0">
                      {firebaseUser ? (firebaseUser.displayName?.[0] || firebaseUser.email?.[0] || 'U').toUpperCase() : <Cloud className="w-3.5 h-3.5 text-zinc-400" />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-200 truncate">
                      {firebaseUser ? (
                        <span className="flex items-center gap-1.5">
                          Cloud SQL Active
                          {isSyncing && <Loader2 className="w-3 h-3 text-amber-400 animate-spin" />}
                        </span>
                      ) : (
                        "Insight Local"
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {firebaseUser ? (firebaseUser.displayName || firebaseUser.email) : "Sign in with Google to sync"}
                    </div>
                  </div>
                </div>
                
                {firebaseUser && (
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      await handleSignOut();
                    }}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Legal & Policy Links */}
              <div className="px-3 py-2 flex items-center justify-between text-[11px] text-zinc-500 border-t border-zinc-800/80 bg-zinc-950/40 shrink-0 select-none">
                <a 
                  href="https://youtube.com/@uniuni-u3v?si=KcclN1qwyO8Df-h5" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="font-semibold text-zinc-400 hover:text-red-400 transition-colors flex items-center gap-1.5"
                  title="YouTube @uniuni-u3v"
                >
                  <Play className="w-2.5 h-2.5 fill-current text-red-500" />
                  <span>@uniuni-u3v</span>
                </a>
                <div className="flex items-center gap-2">
                  <a 
                    href="/privacy" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="hover:text-cyan-400 underline transition-colors"
                    title="Privacy Policy"
                  >
                    Privacy Policy
                  </a>
                  <span>&bull;</span>
                  <a 
                    href="/terms" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="hover:text-cyan-400 underline transition-colors"
                    title="Terms of Service"
                  >
                    Terms
                  </a>
                </div>
              </div>
            </div>
          </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area (Side-by-side with sidebar on desktop, full screen on phone) */}
      <div 
        className={cn(
          "flex-1 min-w-0 flex flex-col h-full relative overflow-hidden transition-colors duration-500 bg-transparent text-zinc-100"
        )}
      >
        {/* Floating System Device Notification Card Overlay */}
        <AnimatePresence>
          {activeToast && (
            <motion.div
              initial={{ opacity: 0, y: -30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className={cn(
                "fixed top-4 right-4 z-[99999] max-w-sm w-[90vw] md:w-96 border rounded-2xl p-4 shadow-2xl text-zinc-100 select-none backdrop-blur-2xl transition-all",
                isWallpaperMode
                  ? "bg-black/70 border-amber-500/50 shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
                  : "bg-zinc-900 border-amber-500/40"
              )}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center flex-shrink-0 text-amber-400 shadow-xs">
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0 pr-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-xs md:text-sm text-amber-300 truncate">{activeToast.title}</h4>
                    <span className="text-[9px] text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded font-mono uppercase font-bold tracking-wider">NOTIFICATION</span>
                  </div>
                  <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed whitespace-pre-line font-normal">{activeToast.body}</p>

                  {/* Direct action link (e.g. Open Google Doc, Open Google Tasks, etc.) */}
                  {activeToast.actionUrl && (
                    <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                      <a
                        href={activeToast.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>{activeToast.actionLabel || 'Open'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                  
                  {/* If embedded inside an iframe (like AI Studio preview), provide a prominent Open in New Tab link */}
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <div className="mt-2.5 pt-2 border-t border-zinc-800 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-zinc-400">Blocked by iframe?</span>
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-amber-300 hover:text-amber-200 underline font-medium flex items-center gap-1 transition-colors"
                      >
                        Open in New Tab <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setActiveToast(null)}
                  className="text-zinc-400 hover:text-zinc-200 p-1 rounded-lg transition-colors cursor-pointer flex-shrink-0"
                  title="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <header className={cn(
          "sticky top-0 z-30 shrink-0 flex items-center justify-between transition-all duration-300",
          device.isPhone ? "py-2 px-3" : "py-3.5 px-4 sm:px-6 md:px-8",
          isWallpaperMode
            ? "bg-zinc-950/75 backdrop-blur-xl border-b border-white/10 shadow-lg"
            : "bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800/80 shadow-xs"
        )}>
          <div className="flex items-center gap-3">
            {isSidebarCollapsed ? (
              <button
                id="tour-sidebar-toggle"
                onClick={() => {
                  setIsSidebarCollapsed(false);
                }}
                className={cn(
                  "p-1.5 -ml-1 rounded-lg transition-colors cursor-pointer",
                  isWallpaperMode ? "hover:bg-white/10 text-zinc-300 hover:text-white" : "hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
                )}
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            ) : (
              <button
                id="tour-sidebar-toggle"
                onClick={() => {
                  setIsSidebarCollapsed(true);
                }}
                className={cn(
                  "p-1.5 -ml-1 rounded-lg transition-colors cursor-pointer",
                  isWallpaperMode ? "hover:bg-white/10 text-zinc-300 hover:text-white" : "hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100"
                )}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            )}
            <div 
              className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center select-none pointer-events-none transition-all duration-300 bg-transparent border-0"
              style={{ userSelect: 'none', WebkitUserSelect: 'none', pointerEvents: 'none' }}
            >
              <img
                src={LOGO_SRC}
                alt="Insight Logo"
                className="w-full h-full object-cover scale-[1.1] mix-blend-screen filter brightness-125 contrast-110 drop-shadow-[0_0_2px_rgba(255,255,255,0.7)]"
                referrerPolicy="no-referrer"
                draggable={false}
                onError={(e) => {
                  if (e.currentTarget.src !== window.location.origin + '/logo.jpg') {
                    e.currentTarget.src = '/logo.jpg';
                  }
                }}
              />
            </div>
            <h1 className="font-semibold text-zinc-100 text-base tracking-tight">
              <WavingLightText text="Insight AI" baseColor="#f4f4f5" highlightColor="#ffffff" glowColor="transparent" />
            </h1>
          </div>

          {/* Car Dashboard Cockpit Button Cluster: Music & More */}
          <div 
            id="tour-cockpit-cluster"
            role="toolbar" 
            aria-label="Cockpit Controls"
            className={cn(
              "relative z-20 flex items-center p-0.5 rounded-xl border shadow-md transition-all duration-300",
              isWallpaperMode
                ? "bg-zinc-900/80 backdrop-blur-xl border-white/10 shadow-black/40 divide-x divide-white/10"
                : "bg-zinc-900/90 backdrop-blur-md border-zinc-700/80 shadow-black/20 divide-x divide-zinc-700/80"
            )}
          >
            {/* 1. Background Music Trigger (Dashboard Switch) */}
            <button
              id="tour-music-player"
              type="button"
              onClick={() => setIsMusicOpen(!isMusicOpen)}
              className={cn(
                "relative flex items-center justify-center h-8.5 w-9 sm:w-9.5 rounded-l-[9px] transition-all cursor-pointer select-none",
                isWallpaperMode
                  ? isPlaying
                    ? "text-pink-300 bg-pink-500/20 hover:bg-pink-500/30"
                    : isMusicOpen
                    ? "text-white bg-white/10"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"
                  : isPlaying
                  ? "text-amber-300 bg-amber-500/15 hover:bg-amber-500/25"
                  : isMusicOpen
                  ? "text-zinc-100 bg-zinc-800"
                  : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
              )}
              title={isPlaying ? `Playing: ${currentTrack.title}` : "Background Music Player"}
              aria-label="Background Music"
            >
              <Music className={cn("w-4 h-4 shrink-0 transition-transform group-hover:scale-105", isPlaying ? (isWallpaperMode ? "text-pink-400 animate-pulse" : "text-amber-400 animate-pulse") : "text-zinc-400")} />
              {isPlaying && (
                <span className={cn(
                  "absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full",
                  isWallpaperMode ? "bg-pink-400" : "bg-amber-400 shadow-[0_0_4px_rgba(251,191,36,0.8)]"
                )} />
              )}
              {isWallpaperMode && !isPlaying && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-pink-400/80 animate-pulse" title="Wallpaper Mode Active" />
              )}
            </button>

            {/* 2. "More" Button */}
            <button
              id="topbar-more-button"
              type="button"
              onClick={() => setIsMoreDrawerOpen(true)}
              className={cn(
                "relative flex items-center gap-1.5 h-8.5 px-2.5 sm:px-3 rounded-r-[9px] transition-all cursor-pointer select-none text-xs font-medium",
                isWallpaperMode
                  ? isMoreDrawerOpen
                    ? "text-white bg-white/15"
                    : "text-zinc-300 hover:text-white hover:bg-white/5"
                  : isMoreDrawerOpen
                  ? "text-zinc-100 bg-zinc-800"
                  : "text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800/60"
              )}
              title="More app controls and settings"
              aria-label="More options"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
              <span>More</span>
              {(activeCustomKeyCount > 0 || notificationsEnabled) && (
                <span className="w-1.5 h-1.5 rounded-full bg-white ring-2 ring-zinc-900 shadow-[0_0_4px_rgba(255,255,255,0.8)]" />
              )}
            </button>
          </div>
        </header>

        {/* Compact Side Slide-Out Drawer for "More" Controls */}
        <AnimatePresence>
          {isMoreDrawerOpen && (
            <div className="fixed inset-0 z-50 select-none">
              {/* Backdrop with progressive blur intensity shift */}
              <motion.div
                initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                animate={{ opacity: 1, backdropFilter: 'blur(10px)' }}
                exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="fixed inset-0 bg-black/65 cursor-pointer"
                onClick={() => setIsMoreDrawerOpen(false)}
              />

              {/* Drawer Sheet with smooth slide-in */}
              <motion.div
                initial={{ x: '100%', opacity: 0.6 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: '100%', opacity: 0.6 }}
                transition={{ type: "spring", stiffness: 280, damping: 32, mass: 0.85 }}
                className={cn(
                  "fixed top-0 right-0 bottom-0 w-80 max-w-[85vw] flex flex-col z-10 border-l shadow-2xl will-change-transform",
                  isWallpaperMode
                    ? "bg-zinc-950/95 border-white/10 backdrop-blur-2xl shadow-[0_0_50px_rgba(0,0,0,0.85)]"
                    : "bg-zinc-900/98 border-zinc-800 backdrop-blur-xl shadow-2xl"
                )}
              >
                {/* Drawer Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/80 shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-300">
                      <SlidersHorizontal className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-zinc-100 tracking-tight">More Controls</h3>
                      <p className="text-[11px] text-zinc-400">Tools, models & preferences</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMoreDrawerOpen(false)}
                    className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 rounded-lg transition-colors cursor-pointer"
                    title="Close"
                    aria-label="Close drawer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Drawer Controls List */}
                <div className="p-4 space-y-2.5 overflow-y-auto flex-1 min-h-0">
                  {/* 1. AI Reasoning Engine */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreDrawerOpen(false);
                      setIsModelDropdownOpen(true);
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-zinc-800/90 border border-zinc-700/80 text-zinc-200 flex items-center justify-center shrink-0">
                        {selectedModel === 'groq' ? (
                          <Zap className="w-4 h-4 text-zinc-200" />
                        ) : selectedModel === 'deepseek' ? (
                          <Cpu className="w-4 h-4 text-zinc-200" />
                        ) : selectedModel === 'kimi' ? (
                          <Brain className="w-4 h-4 text-zinc-200" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-zinc-200" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">AI Reasoning Engine</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name || 'Gemini 2.5 Flash'}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* 2. Custom API Keys / BYOK */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreDrawerOpen(false);
                      setIsApiKeyModalOpen(true);
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-zinc-800/90 border border-zinc-700/80 text-zinc-200 flex items-center justify-center shrink-0">
                        <Key className="w-4 h-4 text-zinc-200" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Custom API Keys (BYOK)</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {activeCustomKeyCount > 0 ? `${activeCustomKeyCount} custom key(s) active` : "Configure custom AI provider keys"}
                        </div>
                      </div>
                    </div>
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0",
                      activeCustomKeyCount > 0 ? "bg-white/10 text-zinc-100 border border-white/20 font-semibold" : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                    )}>
                      {activeCustomKeyCount > 0 ? "Active" : "BYOK"}
                    </span>
                  </button>

                  {/* 4. Live Location & Device Notifications */}
                  <button
                    type="button"
                    onClick={toggleNotifications}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-zinc-800/90 border-zinc-700/80 text-zinc-200">
                        {notificationsEnabled ? <Bell className="w-4 h-4 text-zinc-200" /> : <BellOff className="w-4 h-4 text-zinc-400" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Live Notifications</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {notificationsEnabled ? "Location & device notifications active" : "Notifications are muted"}
                        </div>
                      </div>
                    </div>
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-full font-medium font-mono shrink-0",
                      notificationsEnabled ? "bg-white/10 text-zinc-100 border border-white/20 font-semibold" : "bg-zinc-800 text-zinc-400 border border-zinc-700"
                    )}>
                      {notificationsEnabled ? "ON" : "OFF"}
                    </span>
                  </button>

                  {/* 5. Cookie-Based Screen Size & Layout Mode Switcher */}
                  <button
                    type="button"
                    onClick={device.toggleOverride}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-zinc-800/90 border-zinc-700/80 text-zinc-200">
                        {device.isPhone ? <Smartphone className="w-4 h-4 text-zinc-200" /> : <Monitor className="w-4 h-4 text-zinc-200" />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Screen Layout Mode</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {device.isPhone ? "Phone format (Cookie active)" : "Desktop format (Cookie active)"}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium font-mono shrink-0 bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {device.isPhone ? "Phone" : "Desktop"}
                    </span>
                  </button>

                  {/* Bluetooth Device Manager */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreDrawerOpen(false);
                      setIsBluetoothModalOpen(true);
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border bg-zinc-800/90 border-zinc-700/80 text-zinc-200">
                        <Bluetooth className="w-4 h-4 text-zinc-200" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Bluetooth Devices</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {bluetoothDevice ? bluetoothDevice.name : "Pair & manage wireless peripherals"}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium font-mono shrink-0 bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {bluetoothDevice ? "Connected" : "Off"}
                    </span>
                  </button>

                  {/* 6. Social Hub & Connections */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreDrawerOpen(false);
                      setIsSocialHubOpen(true);
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-zinc-800/90 border border-zinc-700/80 text-zinc-200 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4 text-zinc-200" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Social Hub & Community</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          Live chat rooms, direct DMs & friends
                        </div>
                      </div>
                    </div>
                    {socialPendingCount > 0 ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-white text-zinc-950 font-mono shadow-[0_0_6px_rgba(255,255,255,0.4)] shrink-0">
                        {socialPendingCount} new
                      </span>
                    ) : (
                      <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all shrink-0" />
                    )}
                  </button>

                  {/* 7. Provide Feedback & Report Issues */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsMoreDrawerOpen(false);
                      setIsFeedbackModalOpen(true);
                    }}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group",
                      "bg-zinc-900/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-200"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                        <MessageSquareHeart className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-200 truncate">Provide Feedback</div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          Report issues & rate your experience
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0">
                      Support
                    </span>
                  </button>
                </div>

                {/* Drawer Footer */}
                <div className="p-4 border-t border-zinc-800/80 bg-zinc-950/40 shrink-0">
                  <p className="text-[10px] text-zinc-500 leading-relaxed text-center">
                    Settings & device layout are preserved in browser cookies and local storage.
                  </p>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Expanded Screen Pop-Up Modal for Model Selection */}
        <AnimatePresence>
          {isModelDropdownOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 select-none">
              {/* Backdrop */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 bg-black/70 backdrop-blur-md cursor-pointer"
                onClick={() => setIsModelDropdownOpen(false)}
              />

              {/* Modal Card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 15 }}
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
                className={cn(
                  "relative w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden z-10",
                  isWallpaperMode 
                    ? "bg-zinc-950/95 border-white/15 backdrop-blur-2xl shadow-[0_25px_70px_rgba(0,0,0,0.85)]" 
                    : "bg-zinc-900/98 border-zinc-800 shadow-2xl backdrop-blur-xl"
                )}
              >
                {/* Pop-up Header */}
                <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-zinc-800/90 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-xs">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base sm:text-lg text-zinc-100 tracking-tight">Select AI Engine</h3>
                      <p className="text-xs text-zinc-400">Choose your preferred reasoning model or bring your custom API key</p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsModelDropdownOpen(false)}
                    className="p-1.5 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Models List */}
                <div className="p-4 sm:p-6 overflow-y-auto space-y-2.5 flex-1 min-h-0">
                  {AVAILABLE_MODELS.map((model) => {
                    const isSelected = model.id === selectedModel;
                    return (
                      <button
                        key={`model-${model.id}`}
                        type="button"
                        onClick={() => {
                          setSelectedModel(model.id);
                          try {
                            localStorage.setItem('warm_ai_selected_model', model.id);
                          } catch (e) {}
                          setIsModelDropdownOpen(false);
                        }}
                        className={cn(
                          "w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3.5 group",
                          isSelected
                            ? "bg-emerald-500/10 border-emerald-500/50 shadow-xs ring-1 ring-emerald-500/30 text-zinc-100"
                            : "bg-zinc-950/60 hover:bg-zinc-800/70 border-zinc-800/80 hover:border-zinc-700 text-zinc-300"
                        )}
                      >
                        <div className={cn(
                          "w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors mt-0.5",
                          model.type === 'groq' 
                            ? "bg-amber-500/15 border border-amber-500/30 text-amber-400" 
                            : model.type === 'deepseek'
                            ? "bg-sky-500/15 border border-sky-500/30 text-sky-400"
                            : model.type === 'kimi'
                            ? "bg-purple-500/15 border border-purple-500/30 text-purple-400"
                            : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-400"
                        )}>
                          {model.type === 'groq' ? (
                            <Zap className="w-4 h-4" />
                          ) : model.type === 'deepseek' ? (
                            <Cpu className="w-4 h-4" />
                          ) : model.type === 'kimi' ? (
                            <Brain className="w-4 h-4" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-zinc-100">{model.name}</span>
                              {model.type === 'gemini' && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                  Vision & OCR
                                </span>
                              )}
                              {model.type === 'groq' && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                  Ultra LPU Speed
                                </span>
                              )}
                              {model.type === 'kimi' && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                  Long Context
                                </span>
                              )}
                              {model.type === 'deepseek' && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                  Deep Reasoning
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSelected ? (
                                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                                  <Check className="w-3 h-3" /> Active
                                </span>
                              ) : (
                                <span className="text-xs text-zinc-500 group-hover:text-zinc-300">Select</span>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{model.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Pop-up Footer */}
                <div className="px-5 sm:px-6 py-3.5 border-t border-zinc-800/90 bg-zinc-950/50 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <Key className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Have your own keys?</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsModelDropdownOpen(false);
                      setIsApiKeyModalOpen(true);
                    }}
                    className="px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white text-xs font-medium rounded-lg border border-zinc-700 transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Key className="w-3 h-3 text-emerald-400" />
                    <span>Configure Custom API Keys (BYOK)</span>
                    {activeCustomKeyCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold ml-1">
                        {activeCustomKeyCount}
                      </span>
                    )}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Click-outside backdrop for music player */}
        <AnimatePresence>
          {isMusicOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs cursor-pointer" 
              onClick={() => setIsMusicOpen(false)} 
            />
          )}
        </AnimatePresence>

        {/* Music Player Overlay Panel with Smooth Framer Motion Slide-in from Right */}
        <AnimatePresence>
          {isMusicOpen && (
            <motion.div
              layout
              initial={{ opacity: 0, x: 100, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 100, scale: 0.94 }}
              transition={{ 
                type: "spring", 
                stiffness: 340, 
                damping: 30, 
                mass: 0.85,
                opacity: { duration: 0.22 }
              }}
              className={cn(
                "fixed sm:absolute right-4 sm:right-6 md:right-10 top-16 w-[calc(100vw-2rem)] sm:w-88 md:w-96 max-w-sm sm:max-w-md rounded-2xl p-4.5 z-50 overflow-hidden flex flex-col gap-3.5 select-none text-zinc-100 shadow-2xl",
                isWallpaperMode
                  ? "bg-black/85 border border-white/20 backdrop-blur-3xl shadow-[0_25px_60px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.25)]"
                  : "bg-zinc-900/95 border border-zinc-800/90 shadow-2xl backdrop-blur-2xl"
              )}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                    <Music className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                  <div>
                    <span className="font-semibold text-xs text-zinc-100 flex items-center gap-1.5 flex-wrap">
                      YouTube Music
                      {isPlaying && (
                        <span 
                          className="flex items-center gap-1 px-1.5 py-0.2 text-[9px] font-medium rounded-full bg-zinc-800/80 border border-zinc-700/80 transition-colors"
                          title={`Chat text backlighting matched to this song's thumbnail (${activeThumbnailColor})`}
                        >
                          <span 
                            className="w-1.5 h-1.5 rounded-full animate-pulse transition-colors" 
                            style={{ backgroundColor: activeThumbnailColor, boxShadow: `0 0 6px ${activeThumbnailColor}` }} 
                          />
                          <span className="text-[8.5px] text-zinc-300">Thumbnail Backlight</span>
                        </span>
                      )}
                    </span>
                  </div>
                </div>
                
                <button 
                  onClick={() => setIsMusicOpen(false)}
                  className="text-zinc-400 hover:text-zinc-200 transition-colors p-1 hover:bg-zinc-800 rounded-md cursor-pointer"
                  title="Close player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* YouTube Music Navigation & Search or Channel View */}
              {selectedChannel ? (
                /* Channel View: Channel Playlists & Videos */
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between bg-zinc-800/80 p-2 rounded-xl border border-zinc-700/60">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        onClick={() => setSelectedChannel(null)}
                        className="p-1 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-700/60 rounded-lg transition-colors cursor-pointer"
                        title="Back to search"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      {selectedChannel.thumbnail ? (
                        <img 
                          src={selectedChannel.thumbnail} 
                          alt={selectedChannel.title}
                          className="w-7 h-7 rounded-full object-cover border border-zinc-600 flex-shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-zinc-700 flex items-center justify-center flex-shrink-0">
                          <Tv className="w-3.5 h-3.5 text-zinc-300" />
                        </div>
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="text-[11px] font-semibold text-zinc-100 truncate" dangerouslySetInnerHTML={{ __html: selectedChannel.title }} />
                        <span className="text-[9px] text-zinc-400 truncate">{selectedChannel.subscriberCount || 'YouTube Creator'}</span>
                      </div>
                    </div>

                    {(channelPlaylists.length > 0 || channelVideos.length > 0) && (
                      <button
                        onClick={() => {
                          if (channelPlaylists.length > 0) {
                            handlePlayPlaylist(channelPlaylists[0]);
                          } else if (channelVideos.length > 0) {
                            if (!hasUserStartedMusic) setHasUserStartedMusic(true);
                            setCurrentTrack({ ...channelVideos[0], artist: selectedChannel.title, isPlaylist: false });
                            setIsPlaying(true);
                          }
                        }}
                        className="px-2 py-1 bg-zinc-700 hover:bg-zinc-600 text-zinc-100 text-[10px] font-medium rounded-lg flex items-center gap-1 transition-colors cursor-pointer flex-shrink-0"
                        title="Play channel mix"
                      >
                        <Play className="w-2.5 h-2.5 fill-current" />
                        Mix
                      </button>
                    )}
                  </div>

                  {/* Channel Tab Selector */}
                  <div className="flex items-center gap-1.5 p-0.5 bg-zinc-950/60 border border-zinc-800 rounded-lg">
                    <button
                      onClick={() => setChannelTab('playlists')}
                      className={cn(
                        "flex-1 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1",
                        channelTab === 'playlists' ? "bg-zinc-800 text-zinc-100 shadow-xs" : "text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <ListMusic className="w-3 h-3" />
                      Playlists ({channelPlaylists.length})
                    </button>
                    <button
                      onClick={() => setChannelTab('videos')}
                      className={cn(
                        "flex-1 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1",
                        channelTab === 'videos' ? "bg-zinc-800 text-zinc-100 shadow-xs" : "text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <Music className="w-3 h-3" />
                      Videos ({channelVideos.length})
                    </button>
                  </div>

                  {/* Channel Content List */}
                  <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto pr-1">
                    {isLoadingChannel ? (
                      <div className="flex flex-col items-center justify-center py-8 gap-2 text-zinc-400">
                        <Loader2 className="w-4 h-4 animate-spin text-zinc-300" />
                        <span className="text-[10px]">Loading channel playlists & tracks...</span>
                      </div>
                    ) : channelTab === 'playlists' ? (
                      channelPlaylists.length === 0 ? (
                        <div className="text-center py-6 text-xs text-zinc-500">
                          No public playlists found for this channel.
                        </div>
                      ) : (
                        channelPlaylists.map((pl, plIdx) => {
                          const isCurrent = currentTrack.id === pl.id || currentTrack.youtubeId === pl.youtubeId;
                          return (
                            <button
                              key={`${pl.id}-${plIdx}`}
                              onClick={() => handlePlayPlaylist(pl, selectedChannel.title)}
                              className={cn(
                                "w-full text-left px-2.5 py-1.5 hover:bg-zinc-800/80 flex items-center justify-between transition-colors cursor-pointer rounded-xl text-xs",
                                isCurrent ? "bg-zinc-800 text-zinc-100 border border-zinc-700" : "text-zinc-400 border border-transparent"
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {pl.thumbnail ? (
                                  <div className="relative w-9 h-7 rounded-md overflow-hidden bg-zinc-800 flex-shrink-0 border border-zinc-700">
                                    <img 
                                      src={pl.thumbnail} 
                                      alt={pl.title} 
                                      className="w-full h-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                      <ListMusic className="w-3 h-3 text-white/90" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center w-9 h-7 rounded-md bg-zinc-800 flex-shrink-0">
                                    <ListMusic className="w-3.5 h-3.5 text-zinc-400" />
                                  </div>
                                )}
                                <div className="flex flex-col min-w-0">
                                  <span className="font-medium truncate text-[11px] text-zinc-200" dangerouslySetInnerHTML={{ __html: pl.title }} />
                                  <span className="text-[9px] text-zinc-400 truncate">{pl.duration || 'YouTube Playlist'}</span>
                                </div>
                              </div>
                              <span className="px-1.5 py-0.5 text-[8px] font-semibold bg-zinc-700/60 text-zinc-300 rounded border border-zinc-600/40 uppercase tracking-wide flex-shrink-0">
                                Play
                              </span>
                            </button>
                          );
                        })
                      )
                    ) : (
                      channelVideos.length === 0 ? (
                        <div className="text-center py-6 text-xs text-zinc-500">
                          No videos found for this channel.
                        </div>
                      ) : (
                        channelVideos.map((vid, vidIdx) => {
                          const isCurrent = currentTrack.id === vid.id || currentTrack.youtubeId === vid.youtubeId;
                          return (
                            <button
                              key={`${vid.id}-${vidIdx}`}
                              onClick={() => {
                                if (!hasUserStartedMusic) setHasUserStartedMusic(true);
                                setCurrentTrack({ ...vid, artist: selectedChannel.title, isPlaylist: false });
                                setIsPlaying(true);
                              }}
                              className={cn(
                                "w-full text-left px-2.5 py-1.5 hover:bg-zinc-800/80 flex items-center justify-between transition-colors cursor-pointer rounded-xl text-xs",
                                isCurrent ? "bg-zinc-800 text-zinc-100 border border-zinc-700" : "text-zinc-400 border border-transparent"
                              )}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {vid.thumbnail ? (
                                  <div className="relative w-8 h-8 rounded-lg overflow-hidden bg-zinc-800 flex-shrink-0 border border-zinc-700">
                                    <img 
                                      src={vid.thumbnail} 
                                      alt={vid.title} 
                                      className="w-full h-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                    {isCurrent && isPlaying && (
                                      <div className="absolute inset-0 bg-zinc-950/70 flex items-center justify-center">
                                        <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-zinc-800 flex-shrink-0">
                                    <Music className="w-4 h-4 text-zinc-400" />
                                  </div>
                                )}
                                <div className="flex flex-col min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="font-medium truncate text-[11px] text-zinc-200" dangerouslySetInnerHTML={{ __html: vid.title }} />
                                    {vid.badge && (
                                      <span className={cn(
                                        "text-[7px] font-bold px-1 py-0.5 rounded border flex-shrink-0 tracking-wider uppercase leading-none",
                                        vid.badge === 'PHONK' ? "bg-violet-950/90 text-violet-300 border-violet-700/60" :
                                        vid.badge === 'LYRICS' ? "bg-amber-950/90 text-amber-300 border-amber-700/60" :
                                        vid.badge === 'OFFICIAL MV' || vid.badge === 'MV' ? "bg-rose-950/90 text-rose-300 border-rose-700/60" :
                                        vid.badge === 'LOFI' ? "bg-emerald-950/90 text-emerald-300 border-emerald-700/60" :
                                        "bg-zinc-800 text-zinc-300 border-zinc-700"
                                      )}>
                                        {vid.badge}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[9px] text-zinc-400 truncate">{selectedChannel.title}</span>
                                </div>
                              </div>
                              <span className="text-[10px] text-zinc-500 pl-2 font-mono flex-shrink-0">{vid.duration || 'Track'}</span>
                            </button>
                          );
                        })
                      )
                    )}
                  </div>
                </div>
              ) : (
                /* Search View: Tracks, Channels, Playlists */
                <div className="flex flex-col gap-2">
                  {/* YouTube Music Search Bar */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-400" />
                    <input 
                      type="text" 
                      value={musicSearchQuery}
                      onChange={(e) => setMusicSearchQuery(e.target.value)}
                      placeholder={
                        musicSearchMode === 'channels' 
                          ? "Search YouTube channels (e.g. Lofi Girl, NCS)..." 
                          : musicSearchMode === 'playlists'
                            ? "Search playlists or paste YouTube playlist URL..."
                            : musicCategory === 'phonk'
                              ? "Search phonk music (e.g. Kordhell, DVRST, drift)..."
                              : musicCategory === 'lyrics'
                                ? "Search song lyrics videos (e.g. Coldplay, Bones)..."
                                : musicCategory === 'mv'
                                  ? "Search official music videos (e.g. Blinding Lights)..."
                                  : "Search song lyrics, phonk music, music videos..."
                      }
                      className="w-full bg-zinc-800/80 border border-zinc-700/80 pl-9 pr-8 py-2 rounded-xl text-xs outline-none text-zinc-100 placeholder-zinc-500 focus:border-zinc-500 transition-colors"
                    />
                    {musicSearchQuery && (
                      <button 
                        onClick={() => setMusicSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                        title="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Search Mode Switcher Tabs */}
                  <div className="flex items-center gap-1 p-0.5 bg-zinc-950/60 border border-zinc-800 rounded-lg">
                    <button
                      onClick={() => setMusicSearchMode('tracks')}
                      className={cn(
                        "flex-1 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1",
                        musicSearchMode === 'tracks' ? "bg-zinc-800 text-zinc-100 shadow-xs" : "text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <Music className="w-3 h-3" />
                      Tracks
                    </button>
                    <button
                      onClick={() => {
                        setMusicSearchMode('channels');
                        if (musicChannels.length === 0) {
                          fetch(`/api/music/channels?q=${encodeURIComponent(musicSearchQuery.trim() || 'phonk lofi')}`)
                            .then(r => r.json())
                            .then(d => { if (d.channels) setMusicChannels(d.channels); })
                            .catch(() => {});
                        }
                      }}
                      className={cn(
                        "flex-1 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1",
                        musicSearchMode === 'channels' ? "bg-zinc-800 text-zinc-100 shadow-xs" : "text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <Tv className="w-3 h-3" />
                      Channels
                    </button>
                    <button
                      onClick={() => {
                        setMusicSearchMode('playlists');
                        if (musicPlaylists.length === 0) {
                          fetch(`/api/music/search?q=${encodeURIComponent(musicSearchQuery.trim() || 'focus playlist')}&type=playlists`)
                            .then(r => r.json())
                            .then(d => { if (d.items) setMusicPlaylists(d.items); })
                            .catch(() => {});
                        }
                      }}
                      className={cn(
                        "flex-1 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer flex items-center justify-center gap-1",
                        musicSearchMode === 'playlists' ? "bg-zinc-800 text-zinc-100 shadow-xs" : "text-zinc-400 hover:text-zinc-200"
                      )}
                    >
                      <ListMusic className="w-3 h-3" />
                      Playlists
                    </button>
                  </div>

                  {/* Mode-specific Results List (Active only when searching or browsing channels/playlists) */}
                  {(musicSearchMode !== 'tracks' || musicSearchQuery.trim().length > 0) && (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">
                          {musicSearchMode === 'channels' 
                            ? (musicSearchQuery ? 'Channel Results' : 'Popular Music Channels')
                            : musicSearchMode === 'playlists'
                              ? (musicSearchQuery ? 'Playlist Results' : 'Curated Playlists')
                              : 'Search Results'}
                        </span>
                        {isSearchingMusic && (
                          <div className="flex items-center gap-1.5">
                            <Loader2 className="w-3 h-3 text-zinc-400 animate-spin" />
                            <span className="text-[10px] text-zinc-400">Searching...</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1 max-h-[160px] overflow-y-auto pr-1">
                        <AnimatePresence mode="popLayout">
                          {musicSearchMode === 'channels' ? (
                            musicChannels.length === 0 ? (
                              <motion.div
                                key="no-channels"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                className="text-center py-6 text-xs text-zinc-500"
                              >
                                No YouTube channels found. Try searching a channel name.
                              </motion.div>
                            ) : (
                              musicChannels.map((channel, cIdx) => (
                                <motion.div
                                  key={`${channel.id}-${cIdx}`}
                                  layout
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -4 }}
                                  onClick={() => handleSelectChannel(channel)}
                                  className="w-full text-left px-2.5 py-2 hover:bg-zinc-800/80 bg-zinc-900/40 border border-zinc-800/60 hover:border-zinc-700/80 flex items-center justify-between transition-colors cursor-pointer rounded-xl text-xs group"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    {channel.thumbnail ? (
                                      <img 
                                        src={channel.thumbnail} 
                                        alt={channel.title} 
                                        className="w-8 h-8 rounded-full object-cover border border-zinc-700 flex-shrink-0"
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : (
                                      <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center flex-shrink-0">
                                        <Tv className="w-4 h-4 text-zinc-400" />
                                      </div>
                                    )}
                                    <div className="flex flex-col min-w-0">
                                      <span className="font-medium truncate text-[11px] text-zinc-200 group-hover:text-white transition-colors" dangerouslySetInnerHTML={{ __html: channel.title }} />
                                      <span className="text-[9px] text-zinc-400 truncate">{channel.subscriberCount || 'YouTube Creator'}</span>
                                    </div>
                                  </div>
                                  <span className="text-[10px] text-zinc-400 group-hover:text-zinc-200 flex items-center gap-0.5 flex-shrink-0 pl-2">
                                    Playlists <ChevronRight className="w-3 h-3" />
                                  </span>
                                </motion.div>
                              ))
                            )
                          ) : musicSearchMode === 'playlists' ? (
                            musicPlaylists.length === 0 ? (
                              <motion.div
                                key="no-playlists"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                className="text-center py-6 text-xs text-zinc-500"
                              >
                                No matching playlists found.
                              </motion.div>
                            ) : (
                              musicPlaylists.map((pl, plIdx) => {
                                const isCurrent = currentTrack.id === pl.id || currentTrack.youtubeId === pl.youtubeId;
                                return (
                                  <motion.button
                                    key={`${pl.id}-${plIdx}`}
                                    layout
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    onClick={() => handlePlayPlaylist(pl)}
                                    className={cn(
                                      "w-full text-left px-2.5 py-1.5 hover:bg-zinc-800/80 flex items-center justify-between transition-colors cursor-pointer rounded-xl text-xs",
                                      isCurrent ? "bg-zinc-800 text-zinc-100 border border-zinc-700" : "text-zinc-400 border border-transparent"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      {pl.thumbnail ? (
                                        <div className="relative w-9 h-7 rounded-md overflow-hidden bg-zinc-800 flex-shrink-0 border border-zinc-700">
                                          <img 
                                            src={pl.thumbnail} 
                                            alt={pl.title} 
                                            className="w-full h-full object-cover"
                                            referrerPolicy="no-referrer"
                                          />
                                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                            <ListMusic className="w-3 h-3 text-white/90" />
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-center w-9 h-7 rounded-md bg-zinc-800 flex-shrink-0">
                                          <ListMusic className="w-3.5 h-3.5 text-zinc-400" />
                                        </div>
                                      )}
                                      <div className="flex flex-col min-w-0">
                                        <span className="font-medium truncate text-[11px] text-zinc-200" dangerouslySetInnerHTML={{ __html: pl.title }} />
                                        <span className="text-[9px] text-zinc-400 truncate">{pl.artist || 'YouTube Playlist'}</span>
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-zinc-500 pl-2 font-mono flex-shrink-0">{pl.duration || 'Playlist'}</span>
                                  </motion.button>
                                );
                              })
                            )
                          ) : (
                            /* Tracks Search Results List */
                            musicTracks.length === 0 ? (
                              <motion.div
                                key="no-tracks"
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.15 }}
                                className="text-center py-6 text-xs text-zinc-500"
                              >
                                No matching tracks found.
                              </motion.div>
                            ) : (
                              musicTracks.map((track, trackIdx) => {
                                const isCurrent = track.id === currentTrack.id || track.youtubeId === currentTrack.youtubeId;
                                return (
                                  <motion.button
                                    key={`${track.id || 'track'}-${trackIdx}`}
                                    layout
                                    initial={{ opacity: 0, y: 4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.15 }}
                                    onClick={() => {
                                      if (!hasUserStartedMusic) {
                                        setHasUserStartedMusic(true);
                                      }
                                      if (isCurrent) {
                                        setIsPlaying(!isPlaying);
                                      } else {
                                        setCurrentTrack(track);
                                        setIsPlaying(true);
                                      }
                                    }}
                                    className={cn(
                                      "w-full text-left px-2.5 py-2 hover:bg-zinc-800/80 flex items-center justify-between transition-colors cursor-pointer rounded-xl text-xs",
                                      isCurrent ? "bg-zinc-800 text-zinc-100 border border-zinc-700" : "text-zinc-400 border border-transparent"
                                    )}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      {track.thumbnail ? (
                                        <div className="relative w-8 h-8 rounded-lg overflow-hidden bg-zinc-800 flex-shrink-0 border border-zinc-700">
                                          <img 
                                            src={track.thumbnail} 
                                            alt={track.title} 
                                            className="w-full h-full object-cover"
                                            referrerPolicy="no-referrer"
                                          />
                                          {isCurrent && isPlaying && (
                                            <div className="absolute inset-0 bg-zinc-950/70 flex items-center justify-center">
                                              <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-zinc-800 flex-shrink-0">
                                          <Music className="w-4 h-4 text-zinc-400" />
                                        </div>
                                      )}
                                      <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <span className="font-medium truncate text-[11px] text-zinc-200" dangerouslySetInnerHTML={{ __html: track.title }} />
                                          {track.badge && (
                                            <span className={cn(
                                              "text-[7px] font-bold px-1 py-0.5 rounded border flex-shrink-0 tracking-wider uppercase leading-none",
                                              track.badge === 'PHONK' ? "bg-violet-950/90 text-violet-300 border-violet-700/60" :
                                              track.badge === 'LYRICS' ? "bg-amber-950/90 text-amber-300 border-amber-700/60" :
                                              track.badge === 'OFFICIAL MV' || track.badge === 'MV' ? "bg-rose-950/90 text-rose-300 border-rose-700/60" :
                                              track.badge === 'LOFI' ? "bg-emerald-950/90 text-emerald-300 border-emerald-700/60" :
                                              "bg-zinc-800 text-zinc-300 border-zinc-700"
                                            )}>
                                              {track.badge}
                                            </span>
                                          )}
                                        </div>
                                        <span className="text-[9px] text-zinc-400 truncate" dangerouslySetInnerHTML={{ __html: track.artist }} />
                                      </div>
                                    </div>
                                    <span className="text-[10px] text-zinc-500 pl-2 font-mono flex-shrink-0">{track.duration}</span>
                                  </motion.button>
                                );
                              })
                            )
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* YouTube Music Hero Album Cover and Controls Section */}
              <div className="mt-1 pt-3 border-t border-zinc-800 flex flex-col gap-2.5">
                
                {/* Video Wallpaper Controls Bar */}
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Video className={cn("w-3.5 h-3.5 shrink-0", isWallpaperMode ? "text-blue-400" : "text-zinc-400")} />
                    <span className="font-medium text-[11px] text-zinc-300 truncate">Video Wallpaper</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsWallpaperMode(!isWallpaperMode)}
                      className={cn(
                        "px-2 py-1 rounded-md text-[10px] font-semibold transition-all cursor-pointer",
                        isWallpaperMode
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-zinc-800 text-zinc-400 hover:text-zinc-200"
                      )}
                      title="Toggle background video wallpaper"
                    >
                      {isWallpaperMode ? "Active" : "Off"}
                    </button>

                    <button
                      type="button"
                      onClick={() => videoFileInputRef.current?.click()}
                      className="px-2 py-1 rounded-md text-[10px] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white transition-all cursor-pointer flex items-center gap-1"
                      title="Upload an MP4 video from your device"
                    >
                      <Upload className="w-2.5 h-2.5" />
                      <span>Provide MP4</span>
                    </button>

                    {isWallpaperMode && (
                      <button
                        type="button"
                        onClick={() => setIsVideoMuted(!isVideoMuted)}
                        className={cn(
                          "p-1 rounded-md text-[10px] transition-colors cursor-pointer",
                          !isVideoMuted ? "text-blue-400 bg-blue-950/60" : "text-zinc-500 hover:text-zinc-300"
                        )}
                        title={isVideoMuted ? "Unmute video sound" : "Mute video sound"}
                      >
                        {isVideoMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Album Cover Artwork Display */}
                {(currentTrack as any).thumbnail && (
                  <div 
                    className="relative aspect-video w-full max-w-[210px] mx-auto rounded-xl overflow-hidden shadow-md border mb-1 group transition-all duration-500"
                    style={{
                      borderColor: isPlaying ? `${activeThumbnailColor}66` : 'rgba(63, 63, 70, 0.8)',
                      boxShadow: isPlaying ? `0 0 20px ${activeThumbnailColor}33` : undefined
                    }}
                  >
                    <img 
                      src={(currentTrack as any).thumbnail} 
                      className={cn(
                        "w-full h-full object-cover transition-transform duration-300 group-hover:scale-105",
                        !isPlaying && "grayscale-[30%]"
                      )}
                      alt="Cover Art" 
                      referrerPolicy="no-referrer" 
                    />
                    {(currentTrack as any).isPlaylist && (
                      <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-xs border border-white/20 text-[9px] font-semibold text-white flex items-center gap-1">
                        <ListMusic className="w-2.5 h-2.5" />
                        PLAYLIST
                      </div>
                    )}
                  </div>
                )}

                {/* Playing Track Info */}
                <div className="flex items-center justify-between gap-3 px-1">
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-zinc-200 truncate" dangerouslySetInnerHTML={{ __html: currentTrack.title }} />
                      {(currentTrack as any).isPlaylist && (
                        <span className="px-1 py-0.2 text-[8px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700 rounded flex-shrink-0">
                          Playlist
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-zinc-400 truncate" dangerouslySetInnerHTML={{ __html: currentTrack.artist }} />
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono flex-shrink-0 select-none">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>

                {/* Dynamic Audio Frequency Visualizer */}
                <div className="relative w-full h-6 bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden flex items-center justify-center">
                  <canvas 
                    ref={visualizerCanvasRef} 
                    width="320" 
                    height="24" 
                    className="w-full h-full opacity-80"
                  />
                </div>

                {/* Timeline Progress Bar */}
                <div 
                  onClick={handleProgressBarClick}
                  className="relative w-full h-1.5 bg-zinc-800 rounded-full cursor-pointer hover:bg-zinc-700 transition-colors flex items-center"
                >
                  <div 
                    className="absolute top-0 left-0 h-full bg-zinc-300 rounded-full transition-all duration-150"
                    style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                  />
                </div>

                {/* Controls: Skip Back, Play/Pause, Skip Forward, Volume */}
                <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80 px-1">
                  <div className="w-1/4 flex items-center gap-1">
                    <button
                      onClick={() => {
                        if ((currentTrack as any).isPlaylist) {
                          sendPlayerCommand('previousVideo');
                        } else {
                          advanceToPrevTrack();
                        }
                      }}
                      title="Previous"
                      className="p-1.5 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer rounded-lg hover:bg-zinc-800/60"
                    >
                      <SkipBack className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Centered Play Button */}
                  <div className="flex justify-center items-center w-2/4">
                    <button
                      onClick={() => {
                        if (!hasUserStartedMusic) {
                          setHasUserStartedMusic(true);
                        }
                        setIsPlaying(!isPlaying);
                      }}
                      className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-900 hover:bg-white transition-colors flex items-center justify-center cursor-pointer shadow-xs"
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>

                  {/* Next & Volume Slider Control */}
                  <div className="flex items-center gap-1.5 w-1/4 justify-end">
                    <button
                      onClick={() => {
                        if ((currentTrack as any).isPlaylist) {
                          sendPlayerCommand('nextVideo');
                        } else {
                          advanceToNextTrack();
                        }
                      }}
                      title="Next"
                      className="p-1.5 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer rounded-lg hover:bg-zinc-800/60"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                    </button>

                    <div className="flex items-center gap-1 bg-zinc-800/60 px-1.5 py-1 rounded-lg border border-zinc-700/60">
                      <button 
                        onClick={toggleMute}
                        title={isMuted ? "Unmute" : "Mute"}
                        className="text-zinc-400 hover:text-zinc-200 transition-colors flex items-center justify-center cursor-pointer"
                      >
                        {isMuted || volume === 0 ? (
                          <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
                        ) : volume < 0.4 ? (
                          <Volume1 className="w-3.5 h-3.5 text-zinc-400" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-zinc-300" />
                        )}
                      </button>
                      <input 
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={volume}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setVolume(val);
                          if (val > 0 && isMuted) {
                            setIsMuted(false);
                          } else if (val === 0 && !isMuted) {
                            setIsMuted(true);
                          }
                        }}
                        className="w-8 accent-zinc-200 h-1 bg-zinc-700 rounded-lg cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main 
          ref={mainRef}
          onScroll={handleScroll}
          className={cn(
            "flex-1 overflow-y-auto relative z-0 transition-all",
            device.isPhone ? "px-2.5 sm:px-3 py-3" : "px-4 py-8 md:py-12"
          )}
        >
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className={cn(
              "mx-auto transition-all",
              device.isPhone ? "w-full max-w-full space-y-3.5 pb-40" : "max-w-3xl space-y-8 pb-48"
            )}
          >
            {/* Immediate Crisis Support & Emergency Services Banner */}
            <AnimatePresence>
              {showCrisisBanner && (
                <CrisisSupportBanner
                  onDismiss={() => setShowCrisisBanner(false)}
                  userCoordinates={userCoords ? { lat: userCoords.lat, lon: userCoords.lon, city: locationFeedData?.location.city } : null}
                />
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {messages.map((message, mIdx) => (
                <motion.div
                  key={`${message.id || 'msg'}-${mIdx}`}
                  variants={itemVariants}
                  initial="hidden"
                  animate="show"
                  exit="exit"
                  layout="position"
                  className={cn(
                    "flex w-full",
                    message.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  <div className={cn(
                    "flex transition-all",
                    device.isPhone ? "gap-2.5 max-w-[94%] sm:max-w-[88%]" : "gap-4 max-w-[85%] md:max-w-[75%]",
                    message.role === 'user' ? "flex-row-reverse" : "flex-row"
                  )}>
                    {/* Avatar */}
                    <div className="flex-shrink-0 mt-1">
                      {message.role === 'user' ? (
                        <div className={cn(
                          "rounded-full bg-black/60 border border-white/40 flex items-center justify-center text-white shadow-xs transition-all",
                          device.isPhone ? "w-7 h-7" : "w-8 h-8"
                        )}>
                          <User className={cn(device.isPhone ? "w-3.5 h-3.5" : "w-4.5 h-4.5", "text-zinc-100")} />
                        </div>
                      ) : (
                        <div 
                          className={cn(
                            "rounded-full overflow-hidden flex items-center justify-center select-none pointer-events-none transition-all duration-300 bg-transparent border-0 shadow-none",
                            device.isPhone ? "w-7 h-7" : "w-8 h-8"
                          )}
                          style={{ userSelect: 'none', WebkitUserSelect: 'none', pointerEvents: 'none' }}
                        >
                          <img
                            src={LOGO_SRC}
                            alt="Insight Logo"
                            className="w-full h-full object-cover scale-[1.15] mix-blend-screen filter brightness-125 contrast-110 drop-shadow-[0_0_2px_rgba(255,255,255,0.7)]"
                            referrerPolicy="no-referrer"
                            draggable={false}
                            onError={(e) => {
                              if (e.currentTarget.src !== window.location.origin + '/logo.jpg') {
                                e.currentTarget.src = '/logo.jpg';
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Message Content */}
                    <div className={cn(
                      "rounded-2xl leading-relaxed relative group border transition-all duration-300",
                      device.isPhone ? "px-3.5 py-2.5 text-[13.5px]" : "px-4.5 py-3.5 text-[14.5px]",
                      isWallpaperMode
                        ? message.role === 'user'
                          ? "liquid-glass-user text-white rounded-tr-xs rounded-br-2xl rounded-l-2xl font-medium"
                          : "liquid-glass-assistant text-white rounded-tl-xs pr-16 rounded-bl-2xl rounded-r-2xl"
                        : message.role === 'user'
                          ? "bg-zinc-800 text-zinc-100 border-zinc-700/80 rounded-tr-xs rounded-br-2xl rounded-l-2xl shadow-xs"
                          : "bg-zinc-900/90 text-zinc-200 border-zinc-800 rounded-tl-xs pr-16 rounded-bl-2xl rounded-r-2xl shadow-xs"
                    )}>
                      {message.role === 'user' ? (
                        <div>
                          <div className="whitespace-pre-wrap user-msg-text">
                            {renderTextWithEmojis(
                              message.files && message.files.length > 0 
                                ? (() => {
                                    const textWithoutMeta = message.text.split('\n\n[Attachments:')[0].split('[Sent attachments:')[0].trim();
                                    return textWithoutMeta || 'Recognize & describe attached image';
                                  })()
                                : message.text
                            )}
                          </div>
                          {message.files && message.files.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2.5 pt-2.5 border-t border-zinc-700/60">
                              {message.files.map((file, fidx) => (
                                <div 
                                  key={`file-${message.id || 'msg'}-${fidx}`} 
                                  className="flex flex-col gap-1.5 p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700/80 text-xs text-zinc-200 shadow-sm overflow-hidden"
                                >
                                  {file.dataUrl && file.type.startsWith('image/') ? (
                                    <div 
                                      className="relative group/img overflow-hidden rounded-lg cursor-pointer bg-zinc-950 flex items-center justify-center max-h-56 max-w-[280px]"
                                      onClick={() => setPreviewModalUrl(file.dataUrl!)}
                                      title="Click to view enlarged image"
                                    >
                                      <img 
                                        src={file.dataUrl} 
                                        className="max-h-52 w-auto max-w-full object-contain rounded-lg transition-transform duration-200 group-hover/img:scale-[1.02]" 
                                        alt={file.name} 
                                        referrerPolicy="no-referrer" 
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-medium text-white pointer-events-none">
                                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                                        <span>Click to enlarge</span>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 px-2 py-1">
                                      <FileText className="w-4 h-4 text-zinc-400 shrink-0" />
                                      <span className="font-medium truncate text-zinc-200 text-[11px]" title={file.name}>
                                        {file.name}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between px-1.5 py-0.5 text-[10px] text-zinc-400 gap-2">
                                    <span className="truncate max-w-[150px] font-medium">{file.name}</span>
                                    <span className="shrink-0 text-zinc-500">
                                      {file.size > 1024 * 1024 
                                        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` 
                                        : `${(file.size / 1024).toFixed(0)} KB`}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : message.isGeneratingImage ? (
                        <ImageGenerationSkeleton prompt={message.imagePrompt} />
                      ) : (
                        <>
                          <SmoothMessageText text={message.text} isTyping={message.isTyping} />
                          {message.isAdultConfirmation && (
                            <div className="mt-3.5 pt-3 border-t border-zinc-800/80 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleConfirmAdultPrompt(message.pendingPromptText || '')}
                                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-semibold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                                <span>Yes, I&apos;m sure</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelAdultPrompt(message.id)}
                                className="px-3 py-1.5 rounded-xl bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 text-xs font-medium transition-all cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                          <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
                            {/* Export to Google Docs */}
                            <button
                              type="button"
                              onClick={() => handleExportToGoogleDoc(message)}
                              disabled={exportingDocId === message.id}
                              className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-amber-300 focus:opacity-100 transition-colors cursor-pointer disabled:opacity-50"
                              title="Export response to Google Docs"
                              aria-label="Export response to Google Docs"
                            >
                              {exportingDocId === message.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                              ) : (
                                <FileText className="w-4 h-4" />
                              )}
                            </button>

                            {/* Save to Google Keep */}
                            <button
                              type="button"
                              onClick={() => handleSaveToGoogleKeep(message)}
                              disabled={savingKeepId === message.id}
                              className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-amber-300 focus:opacity-100 transition-colors cursor-pointer disabled:opacity-50"
                              title="Save response note to Google Keep"
                              aria-label="Save response note to Google Keep"
                            >
                              {savingKeepId === message.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                              ) : (
                                <StickyNote className="w-4 h-4" />
                              )}
                            </button>

                            {/* Text to Speech Button */}
                            <button
                              onClick={() => handleToggleSpeech(message.id, message.text)}
                              className={cn(
                                "p-1.5 rounded-lg transition-colors",
                                activeSpeechId === message.id 
                                  ? "text-zinc-100 bg-zinc-800" 
                                  : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                              )}
                              title={activeSpeechId === message.id ? "Stop reading aloud" : "Read aloud"}
                              aria-label={activeSpeechId === message.id ? "Stop reading aloud" : "Read aloud"}
                            >
                              {activeSpeechId === message.id ? (
                                <VolumeX className="w-4 h-4 text-zinc-300" />
                              ) : (
                                <Volume2 className="w-4 h-4" />
                              )}
                            </button>

                            {/* Copy Button */}
                            <button
                              onClick={() => handleCopy(message.id, message.text)}
                              className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 focus:opacity-100 transition-colors"
                              title="Copy to clipboard"
                              aria-label="Copy to clipboard"
                            >
                              {copiedId === message.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isLoading && (
              <motion.div
                variants={itemVariants}
                initial="hidden"
                animate="show"
                exit="exit"
                className="flex justify-start w-full"
              >
                <div className="flex gap-4 max-w-[85%] flex-row">
                  <div className="flex-shrink-0 mt-1">
                    <div 
                      className={cn(
                        "w-8 h-8 rounded-full overflow-hidden flex items-center justify-center shadow-sm select-none pointer-events-none transition-all duration-300",
                        isWallpaperMode 
                          ? "bg-transparent border border-white/40 backdrop-blur-xs" 
                          : "border border-zinc-700 bg-zinc-900"
                      )}
                      style={{ userSelect: 'none', WebkitUserSelect: 'none', pointerEvents: 'none' }}
                    >
                      <img
                        src={LOGO_SRC}
                        alt="Insight Logo"
                        className={cn(
                          "w-full h-full object-cover scale-[1.2] transition-all duration-300",
                          isWallpaperMode 
                            ? "mix-blend-screen filter drop-shadow-[0_0_1.5px_rgba(255,255,255,0.85)] brightness-125" 
                            : ""
                        )}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        onError={(e) => {
                          if (e.currentTarget.src !== window.location.origin + '/logo.jpg') {
                            e.currentTarget.src = '/logo.jpg';
                          }
                        }}
                      />
                    </div>
                  </div>
                  <div className={cn(
                    "px-4.5 py-3 rounded-2xl shadow-xs border flex items-center gap-2 h-[48px] rounded-tl-xs rounded-bl-2xl rounded-r-2xl transition-all duration-300",
                    isWallpaperMode
                      ? "liquid-glass-assistant text-zinc-100"
                      : "bg-zinc-900/90 border-zinc-800"
                  )}>
                    <Loader2 className="w-4 h-4 text-zinc-400 animate-spin" />
                    <span className="text-zinc-300 text-xs font-medium">
                      {loadingStatus || "Thinking..."}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </motion.div>
        </main>

        <footer className={cn(
          "absolute bottom-0 left-0 right-0 transition-colors duration-500 pointer-events-none z-20",
          device.isPhone ? "pt-6 pb-2.5 px-2.5 sm:px-3" : "pt-12 pb-5 px-4",
          isWallpaperMode
            ? "bg-gradient-to-t from-black via-black/80 to-transparent"
            : "bg-gradient-to-t from-zinc-950 via-zinc-950/95 to-transparent"
        )}>
          <div id="tour-chat-input" className={cn(
            "mx-auto pointer-events-auto transition-all",
            device.isPhone ? "w-full max-w-full" : "max-w-3xl"
          )}>
            {isQuotaReached && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-3 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-md"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl shrink-0 select-none">☺️</span>
                  <span className="font-normal text-amber-200/95 leading-relaxed">
                    hmm looks like we’re out for now but don’t worry we’ll be back ☺️……pls donate to us if possible but we will wait as long as you want
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsUpiQrModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    <span>Donate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsQuotaReached(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
                    title="Retry sending"
                  >
                    Dismiss
                  </button>
                </div>
              </motion.div>
            )}

            <ChatInputBox
              ref={chatInputRef}
              onSubmit={handleSendMessage}
              isQuotaReached={isQuotaReached}
              isWallpaperMode={isWallpaperMode}
              speechError={speechError}
              onDismissSpeechError={() => setSpeechError(null)}
              onPreviewImage={(url) => setPreviewModalUrl(url)}
              selectedModelName={AVAILABLE_MODELS.find(m => m.id === selectedModel)?.name || 'Gemini 3.8 Flash'}
              activeCustomKeyCount={activeCustomKeyCount}
              onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
              onOpenCamera={() => {
                setCameraModalInitialMode('camera');
                setIsCameraModalOpen(true);
              }}
            />
          </div>
        </footer>
      </div>

      {/* Floating Long-Press Options Menu */}
      {selectedSessionForMenu && menuPosition && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]" 
            onClick={() => {
              setSelectedSessionForMenu(null);
              setMenuPosition(null);
            }}
          />
          {/* Menu Card */}
          <div
            style={{
              position: 'fixed',
              top: Math.min(menuPosition.y, window.innerHeight - 130),
              left: Math.min(menuPosition.x, window.innerWidth - 200),
            }}
            className="bg-zinc-900 border border-zinc-800 shadow-2xl rounded-2xl py-1.5 w-48 z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col select-none text-zinc-200"
          >
            <div className="px-3.5 py-1 text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1 border-b border-zinc-800 pb-1.5">
              Chat Options
            </div>
            
            {/* Pin / Unpin Option */}
            <button
              onClick={() => {
                handleTogglePinSession(selectedSessionForMenu);
                setSelectedSessionForMenu(null);
                setMenuPosition(null);
              }}
              className="w-[calc(100%-8px)] mx-1 text-left px-3 py-1.5 hover:bg-zinc-800 flex items-center gap-2.5 text-xs font-medium text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer rounded-lg"
            >
              {sessions.find(s => s.id === selectedSessionForMenu)?.pinned ? (
                <>
                  <Pin className="w-3.5 h-3.5 text-zinc-200 fill-zinc-200 rotate-45" />
                  <span>Unpin Chat</span>
                </>
              ) : (
                <>
                  <Pin className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Pin Chat</span>
                </>
              )}
            </button>

            {/* Delete Option */}
            <button
              onClick={() => {
                handleDeleteSession(selectedSessionForMenu);
                setSelectedSessionForMenu(null);
                setMenuPosition(null);
              }}
              className="w-[calc(100%-8px)] mx-1 text-left px-3 py-1.5 hover:bg-red-950/40 text-red-400 hover:text-red-300 flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Chat</span>
            </button>
          </div>
        </>
      )}

      {/* Firebase Google Auth & Cloud SQL Sync Modal */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setIsAuthModalOpen(false)}
            />
            
            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-6 md:p-7 overflow-hidden z-10 text-zinc-100 max-h-[90vh] flex flex-col"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-semibold tracking-tight flex items-center gap-2 text-zinc-100">
                  <Database className="w-4.5 h-4.5 text-zinc-300" />
                  Cloud SQL Account & Backup
                </h3>
                <button
                  onClick={() => setIsAuthModalOpen(false)}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 overflow-y-auto pr-1 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Database Info Banner */}
                  <div className="p-3.5 bg-zinc-800/60 border border-zinc-700/70 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Database className="w-4 h-4 text-zinc-300" />
                        <span className="font-semibold text-xs text-zinc-200">Google Cloud SQL (PostgreSQL)</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-mono border border-zinc-700">
                        asia-southeast1
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      Project <code className="text-zinc-200 font-mono">luminous-module-wv8b6</code> with Drizzle ORM schema persistence. Chat sessions and user data are backed up securely.
                    </p>
                  </div>

                  {firebaseUser ? (
                    /* User is authenticated with Google (Firebase) */
                    <div className="space-y-4">
                      {/* User profile card */}
                      <div className="p-3.5 bg-zinc-800/50 border border-zinc-700/60 rounded-xl flex items-center gap-3">
                        {firebaseUser.photoURL ? (
                          <img 
                            src={firebaseUser.photoURL} 
                            alt="Avatar" 
                            referrerPolicy="no-referrer" 
                            className="w-10 h-10 rounded-full border border-zinc-700 object-cover shrink-0" 
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-zinc-700 border border-zinc-600 flex items-center justify-center text-zinc-200 font-bold text-sm shrink-0">
                            {(firebaseUser.displayName?.[0] || firebaseUser.email?.[0] || 'U').toUpperCase()}
                          </div>
                        )}
                        <div className="text-xs min-w-0 flex-1">
                          <p className="font-semibold text-zinc-100 truncate">{firebaseUser.displayName || 'Google User'}</p>
                          <p className="text-zinc-400 truncate text-[11px] mt-0.5">{firebaseUser.email}</p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            <span className="text-[10px] text-emerald-400 font-medium">Cloud SQL Synced</span>
                          </div>
                        </div>
                      </div>

                      {/* Sync Statistics */}
                      <div className="p-3.5 bg-zinc-800/30 border border-zinc-700/40 rounded-xl space-y-2.5">
                        <h4 className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">Sync Statistics</h4>
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          <div className="bg-zinc-900 border border-zinc-800 p-2.5 rounded-lg">
                            <p className="text-[10px] font-medium text-zinc-400">Total Chats</p>
                            <p className="text-base font-bold text-zinc-100 mt-0.5">{sessions.length}</p>
                          </div>
                          <div className="bg-zinc-900 border border-zinc-800 p-2.5 rounded-lg">
                            <p className="text-[10px] font-medium text-zinc-400">Engine</p>
                            <p className="text-xs font-semibold text-zinc-200 mt-1 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              Cloud SQL
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Status Feedback */}
                      {backupSuccess && (
                        <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 rounded-xl text-[11px] flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{backupSuccess}</span>
                        </div>
                      )}

                      {backupError && (
                        <div className="p-3 bg-red-950/40 border border-red-500/30 text-red-400 rounded-xl text-[11px] flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{backupError}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* User is not signed in */
                    <div className="space-y-4">
                      <div className="p-3.5 bg-zinc-800/40 border border-zinc-700/50 rounded-xl space-y-1.5 text-xs text-zinc-300">
                        <p className="font-semibold text-zinc-100">Google Sign-In with Firebase</p>
                        <p className="text-[11px] leading-relaxed text-zinc-400">
                          Sign in with your Google account to automatically store and sync your conversations, tasks, and settings securely in Cloud SQL.
                        </p>
                      </div>

                      {authError && (
                        <div className="p-3 bg-red-950/40 border border-red-500/30 text-red-400 rounded-xl text-[11px] flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{authError}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={handleGoogleSignIn}
                        className="w-full py-2.5 bg-zinc-100 text-zinc-900 hover:bg-white disabled:opacity-50 rounded-xl text-xs font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        {authLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-zinc-900" />
                            <span>Signing in with Google...</span>
                          </>
                        ) : (
                          <>
                            <User className="w-4 h-4 text-zinc-900" />
                            <span>Sign In with Google</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="space-y-2 pt-3 border-t border-zinc-800">
                  {firebaseUser && (
                    <>
                      <button
                        type="button"
                        disabled={backupLoading}
                        onClick={handleManualBackup}
                        className="w-full py-2 bg-zinc-100 text-zinc-900 hover:bg-white disabled:opacity-50 rounded-xl text-xs font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        {backupLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Syncing with Cloud SQL...</span>
                          </>
                        ) : (
                          <>
                            <Cloud className="w-3.5 h-3.5" />
                            <span>Force Backup to Cloud SQL</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full py-2 bg-zinc-800/60 text-red-400 hover:bg-red-950/30 border border-zinc-700/80 hover:border-red-500/30 rounded-xl text-xs font-semibold tracking-wide transition-colors flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(false)}
                    className="w-full py-1.5 text-zinc-400 hover:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Live Camera & Screen Share Modal */}
      <LiveCameraModal
        isOpen={isCameraModalOpen}
        initialMode={cameraModalInitialMode}
        onClose={() => setIsCameraModalOpen(false)}
        onAttachToChat={(file) => {
          chatInputRef.current?.addFiles([file]);
        }}
      />

      {/* Bluetooth Device Manager Modal */}
      <BluetoothModal
        isOpen={isBluetoothModalOpen}
        onClose={() => setIsBluetoothModalOpen(false)}
        onDeviceChange={(dev) => setBluetoothDevice(dev)}
      />

      {/* Clean Web Reader & Ad-Free Website Viewer Modal */}
      <CleanBrowserModal
        isOpen={isCleanBrowserOpen}
        initialUrl={cleanBrowserUrl}
        onClose={() => setIsCleanBrowserOpen(false)}
      />

      {/* Custom API Keys Modal (BYOK) */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        apiKeys={userApiKeys}
        onSaveKeys={handleSaveApiKeys}
      />

      {/* Provide Feedback & Issue Reporting Modal */}
      <FeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        userEmail={auth.currentUser?.email || userEmail || ''}
        selectedModel={selectedModel}
        screenMode={device.isPhone ? 'phone' : 'desktop'}
        googleAccessToken={getAccessToken()}
      />

      {/* Social Hub & Community Modal */}
      <SocialHubModal
        isOpen={isSocialHubOpen}
        onClose={() => {
          setIsSocialHubOpen(false);
          // Refresh pending count
          getFirebaseIdToken().then((token) => {
            if (token) {
              fetch('/api/social/summary', {
                headers: { Authorization: `Bearer ${token}` }
              })
                .then(r => r.json())
                .then(d => {
                  if (d?.success && d?.summary) {
                    setSocialPendingCount(d.summary.pendingRequestsCount || 0);
                  }
                })
                .catch(() => {});
            }
          });
        }}
        currentUser={firebaseUser}
        getAuthToken={getFirebaseIdToken}
      />

      {/* Google Workspace Hub Modal (Gmail, Drive, Chat) */}
      <AnimatePresence>
        {isWorkspaceOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
              onClick={() => setIsWorkspaceOpen(false)}
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 12 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-4xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden z-10 text-zinc-100 flex flex-col h-[640px] max-h-[92vh]"
            >
              <WorkspaceErrorBoundary onClose={() => setIsWorkspaceOpen(false)}>
                <GoogleWorkspaceHub
                  defaultTab={workspaceTab}
                  onClose={() => setIsWorkspaceOpen(false)}
                />
              </WorkspaceErrorBoundary>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* UPI QR Code Popup Window */}
      <AnimatePresence>
        {isUpiQrModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setIsUpiQrModalOpen(false)}
            />

            {/* Popup Dialog */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="relative w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-6 overflow-hidden z-10 text-zinc-100 flex flex-col items-center text-center"
            >
              {/* Header */}
              <div className="w-full flex items-center justify-between pb-3 border-b border-zinc-800 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300">
                    <QrCode className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 tracking-wide">UPI Subscription QR</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUpiQrModalOpen(false)}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Beneficiary Info */}
              <div className="mb-4">
                <h3 className="text-base font-bold text-zinc-100 tracking-tight">Sarang Tk</h3>
                <div className="mt-1.5 flex items-center gap-2 bg-zinc-800/80 border border-zinc-700 px-3 py-1 rounded-full">
                  <span className="text-xs font-mono text-zinc-200 select-all">8848270402@fam</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('8848270402@fam');
                      setCopiedUpiId(true);
                      setTimeout(() => setCopiedUpiId(false), 2000);
                    }}
                    className="text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer p-0.5"
                    title="Copy UPI ID"
                  >
                    {copiedUpiId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* QR Code Container */}
              <div className="relative p-3.5 bg-white rounded-xl shadow-md flex items-center justify-center mb-4">
                <QRCodeSVG
                  value="upi://pay?pa=8848270402@fam&pn=Sarang%20Tk&cu=INR"
                  size={200}
                  level="H"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#09090b"
                />
              </div>

              {/* Tagline & Supported Apps */}
              <p className="text-xs font-medium text-zinc-200 mb-1">
                Scan to pay with any UPI app
              </p>
              <p className="text-[11px] text-zinc-400 mb-5 leading-normal">
                Google Pay • PhonePe • Paytm • FamApp • CRED • BHIM
              </p>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setIsUpiQrModalOpen(false)}
                className="w-full py-2.5 bg-zinc-100 text-zinc-900 hover:bg-white font-semibold text-xs rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                Done / Close
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Image Lightbox Modal */}
      <AnimatePresence>
        {previewModalUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/85 backdrop-blur-md cursor-pointer"
              onClick={() => setPreviewModalUrl(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="relative max-w-4xl max-h-[90vh] z-10 flex flex-col items-center"
            >
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                className="absolute -top-12 right-0 p-2 text-zinc-300 hover:text-white bg-zinc-800/90 hover:bg-zinc-700 rounded-full transition-colors cursor-pointer border border-zinc-700/60 shadow-lg"
                title="Close enlarged image"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={previewModalUrl}
                alt="Enlarged view"
                className="max-w-full max-h-[82vh] rounded-2xl object-contain shadow-2xl border border-zinc-800/80 bg-zinc-950"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Toast Confirmation for YouTube Subscription */}
      <AnimatePresence>
        {youtubeToast.show && (
          <motion.div
            initial={{ opacity: 0, y: 25, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            className="fixed bottom-6 right-6 z-50 max-w-sm w-auto p-3.5 rounded-xl bg-zinc-900/95 backdrop-blur-xl border border-emerald-500/40 shadow-2xl flex items-center gap-3 text-zinc-100 select-none pointer-events-auto"
            role="status"
            aria-live="polite"
          >
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0 text-emerald-400">
              <Check className="w-4 h-4 stroke-[2.5]" />
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                <span>Subscribed on YouTube</span>
                <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              </p>
              <p className="text-[11px] text-zinc-300 leading-snug mt-0.5">
                {youtubeToast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setYoutubeToast({ show: false, message: '' })}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              title="Close toast"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
