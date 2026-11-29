import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, Bell, CheckSquare, Square, Trash2, Plus, Timer, 
  AlarmClock, Check, ChevronDown, ChevronRight, Play, Pause, RotateCcw, 
  AlertCircle, AlertTriangle, Flame, ArrowUp, ArrowDown, ChevronsUp,
  ArrowUpDown, ShieldAlert, Calendar, CheckCheck, Loader2, Cloud, UploadCloud
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

export type TaskType = 'timer' | 'reminder' | 'alarm' | 'task';
export type PriorityLevel = 'high' | 'medium' | 'low';

export interface TaskItem {
  id: string;
  type: TaskType;
  title: string;
  durationSeconds?: number;
  targetTime?: number; // timestamp in ms
  timeString?: string;
  completed: boolean;
  priority?: PriorityLevel;
  isPaused?: boolean;
  pausedRemainingMs?: number;
  isExpired?: boolean;
  createdAt: number;
  googleTaskId?: string;
  googleCalendarEventId?: string;
  isSyncedToGoogle?: boolean;
  syncType?: 'tasks' | 'calendar';
}

export interface SidebarTaskAreaProps {
  tasks: TaskItem[];
  onAddTask: (task: Omit<TaskItem, 'id' | 'createdAt'>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onUpdateTask?: (id: string, updates: Partial<TaskItem>) => void;
  onSyncTaskToGoogle?: (task: TaskItem, type: 'tasks' | 'calendar') => Promise<{ success: boolean; message?: string }>;
  onSyncAllTasksToGoogle?: () => Promise<{ success: boolean; syncedCount: number }>;
  isGoogleConnected?: boolean;
}

export const parseTaskIntent = (promptText: string): Omit<TaskItem, 'id' | 'createdAt'> | null => {
  const text = promptText.trim();
  const lower = text.toLowerCase();

  // Detect priority from natural language keywords
  let detectedPriority: PriorityLevel = 'medium';
  if (
    lower.includes('urgent') || 
    lower.includes('asap') || 
    lower.includes('high priority') || 
    lower.includes('critical') || 
    lower.includes('emergency') || 
    lower.includes('important') ||
    lower.includes('p1')
  ) {
    detectedPriority = 'high';
  } else if (
    lower.includes('low priority') || 
    lower.includes('someday') || 
    lower.includes('whenever') || 
    lower.includes('not urgent') ||
    lower.includes('p3')
  ) {
    detectedPriority = 'low';
  }

  const parseDurationSeconds = (numStr: string, unitStr: string): number => {
    const val = parseFloat(numStr);
    if (isNaN(val) || val <= 0) return 0;
    const u = unitStr.toLowerCase();
    if (u.startsWith('s')) return Math.round(val);
    if (u.startsWith('m')) return Math.round(val * 60);
    if (u.startsWith('h')) return Math.round(val * 3600);
    return Math.round(val);
  };

  /**
   * Cleans rambling prompt text to extract strictly the organized topic.
   * Removes conversational requests, polite padding, filler words, and attached times.
   */
  const cleanAndOrganizeTopic = (raw: string, fallbackDefault: string = 'Reminder'): string => {
    if (!raw) return fallbackDefault;
    let cleaned = raw.trim();

    // Strip enclosing quotes, backticks, brackets
    cleaned = cleaned.replace(/^["'`“‘\(\[\{]+|["'`”’\)\]\}]+$/g, '').trim();

    // Strip common conversational request prefixes
    const prefixPatterns = [
      /^(?:please\s+)?(?:remember\s+to|make\s+sure\s+to|be\s+sure\s+to|don'?t\s+forget\s+to|dont\s+forget\s+to)\s+/i,
      /^(?:could\s+you|can\s+you|would\s+you|will\s+you)\s+(?:please\s+)?(?:remind\s+me\s+to|set\s+a\s+reminder\s+to|add\s+a\s+task\s+to|set\s+a\s+task\s+to)?\s+/i,
      /^(?:i\s+need\s+to|i\s+have\s+to|i\s+want\s+to|i\s+gotta|i've\s+got\s+to|ive\s+got\s+to|we\s+need\s+to|we\s+have\s+to)\s+/i,
      /^(?:please\s+)?(?:help\s+me\s+to|assist\s+me\s+to)\s+/i,
      /^(?:please\s+)?(?:go\s+and|go\s+ahead\s+and)\s+/i,
      /^(?:please\s+)/i,
      /^(?:that\s+i\s+need\s+to|that\s+i\s+have\s+to|that\s+i\s+should)\s+/i,
      /^(?:to\s+)/i
    ];

    for (let i = 0; i < 3; i++) {
      let changed = false;
      for (const pat of prefixPatterns) {
        if (pat.test(cleaned)) {
          cleaned = cleaned.replace(pat, '').trim();
          changed = true;
        }
      }
      if (!changed) break;
    }

    // Strip relative or absolute time references attached to the topic
    cleaned = cleaned
      .replace(/\s+(?:in|within)\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)\b/gi, '')
      .replace(/\s+for\s+\d+(?:\.\d+)?\s*(?:seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/gi, '')
      .replace(/\s+at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi, '')
      .replace(/\s+(?:by|before|around)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/gi, '')
      .replace(/\s+(?:tomorrow|tonight|today|next\s+week|this\s+evening|this\s+afternoon|in\s+the\s+morning)\b/gi, '')
      .trim();

    // Strip trailing polite/filler phrases
    const suffixPatterns = [
      /\s+(?:if\s+(?:you\s+)?can|if\s+possible|if\s+you\s+have\s+time|asap|as\s+soon\s+as\s+possible|urgently|please|thank\s+you|thanks)[.!?]*$/i,
      /\s+(?:for\s+me|for\s+us)[.!?]*$/i
    ];

    for (const pat of suffixPatterns) {
      cleaned = cleaned.replace(pat, '').trim();
    }

    // Remove trailing punctuation
    cleaned = cleaned.replace(/[.,;:!?]+$/, '').trim();

    if (!cleaned) return fallbackDefault;

    // Capitalize first character
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);

    // If topic is still too long (> 55 chars), trim cleanly at word boundary
    if (cleaned.length > 55) {
      const truncated = cleaned.slice(0, 55);
      const lastSpace = truncated.lastIndexOf(' ');
      cleaned = (lastSpace > 25 ? truncated.slice(0, lastSpace) : truncated) + '...';
    }

    return cleaned;
  };

  const timeUnitRegex = `(\\d+(?:\\.\\d+)?)\\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|h|m|s)\\b`;

  // 1. TIMER DETECTION
  // A) "set a timer for 5 minutes", "timer for 10s", "start timer 1 min", "timer 30 seconds"
  const timerFormatA = new RegExp(`(?:set|start|create)?\\s*(?:a\\s*)?timer\\s*(?:for\\s*)?${timeUnitRegex}(?:\\s*(?:to|about|for)\\s+(.+))?`, 'i');
  // B) "set a 5 minute timer", "10 second timer", "start 1 min timer to boil eggs"
  const timerFormatB = new RegExp(`(?:set|start|create)?\\s*(?:a\\s*)?${timeUnitRegex}\\s*timer(?:\\s*(?:to|about|for)\\s+(.+))?`, 'i');

  const matchA = lower.match(timerFormatA);
  const matchB = lower.match(timerFormatB);
  const timerMatch = matchA || matchB;

  if (timerMatch) {
    const numStr = timerMatch[1];
    const unitStr = timerMatch[2];
    const customSubject = timerMatch[3] ? timerMatch[3].trim() : null;
    const durationSeconds = parseDurationSeconds(numStr, unitStr);

    if (durationSeconds > 0) {
      const title = customSubject 
        ? cleanAndOrganizeTopic(customSubject, `Timer (${numStr}${unitStr.charAt(0)})`) 
        : `Timer (${numStr}${unitStr.charAt(0)})`;

      return {
        type: 'timer',
        title,
        durationSeconds,
        targetTime: Date.now() + durationSeconds * 1000,
        completed: false,
        priority: detectedPriority,
        isPaused: false
      };
    }
  }

  // 2. REMINDER WITH RELATIVE TIME ("in X minutes/seconds")
  const remFormatA = new RegExp(`(?:remind\\s+me|set\\s+(?:a\\s+)?reminder)\\s+in\\s+${timeUnitRegex}\\s*(?:to|about|for)?\\s*(.+)`, 'i');
  const remFormatB = new RegExp(`(?:remind\\s+me\\s+to|set\\s+(?:a\\s+)?reminder\\s+to|remind\\s+me\\s+about)\\s+(.+?)\\s+in\\s+${timeUnitRegex}`, 'i');
  const remFormatC = new RegExp(`(?:set\\s+(?:a\\s+)?reminder|reminder)\\s*(?:for|in)\\s+${timeUnitRegex}`, 'i');

  const matchRemA = lower.match(remFormatA);
  const matchRemB = lower.match(remFormatB);
  const matchRemC = lower.match(remFormatC);

  if (matchRemA) {
    const durationSeconds = parseDurationSeconds(matchRemA[1], matchRemA[2]);
    const rawSubject = matchRemA[3] ? matchRemA[3].trim() : '';
    const title = rawSubject 
      ? cleanAndOrganizeTopic(rawSubject, `Reminder (${matchRemA[1]}${matchRemA[2].charAt(0)})`) 
      : `Reminder (${matchRemA[1]}${matchRemA[2].charAt(0)})`;

    if (durationSeconds > 0) {
      return {
        type: 'reminder',
        title,
        durationSeconds,
        targetTime: Date.now() + durationSeconds * 1000,
        timeString: `in ${matchRemA[1]} ${matchRemA[2]}`,
        priority: detectedPriority,
        completed: false
      };
    }
  }

  if (matchRemB) {
    const rawSubject = matchRemB[1].trim();
    const durationSeconds = parseDurationSeconds(matchRemB[2], matchRemB[3]);
    const title = cleanAndOrganizeTopic(rawSubject, `Reminder (${matchRemB[2]}${matchRemB[3].charAt(0)})`);

    if (durationSeconds > 0) {
      return {
        type: 'reminder',
        title,
        durationSeconds,
        targetTime: Date.now() + durationSeconds * 1000,
        timeString: `in ${matchRemB[2]} ${matchRemB[3]}`,
        priority: detectedPriority,
        completed: false
      };
    }
  }

  if (matchRemC) {
    const durationSeconds = parseDurationSeconds(matchRemC[1], matchRemC[2]);
    if (durationSeconds > 0) {
      return {
        type: 'reminder',
        title: `Reminder (${matchRemC[1]}${matchRemC[2].charAt(0)})`,
        durationSeconds,
        targetTime: Date.now() + durationSeconds * 1000,
        timeString: `in ${matchRemC[1]} ${matchRemC[2]}`,
        priority: detectedPriority,
        completed: false
      };
    }
  }

  // 3. ALARM DETECTION (absolute time e.g., "at 8:00 AM", "for 7:30pm")
  const alarmTimeRegex = /(?:set\s+(?:an\s+)?alarm|alarm)\s+(?:for|at)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i;
  const alarmMatch = text.match(alarmTimeRegex);
  if (alarmMatch) {
    let hours = parseInt(alarmMatch[1], 10);
    const minutes = alarmMatch[2] ? parseInt(alarmMatch[2], 10) : 0;
    const ampm = alarmMatch[3] ? alarmMatch[3].toLowerCase() : null;

    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;

    const now = new Date();
    const alarmDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (alarmDate.getTime() <= now.getTime()) {
      alarmDate.setDate(alarmDate.getDate() + 1);
    }

    const formattedTime = alarmDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return {
      type: 'alarm',
      title: `Alarm (${formattedTime})`,
      targetTime: alarmDate.getTime(),
      timeString: formattedTime,
      priority: detectedPriority,
      completed: false
    };
  }

  // 4. GENERAL REMINDER
  const reminderGenRegex = /(?:remind\s+me\s+to|set\s+(?:a\s+)?reminder\s+for|add\s+reminder\s+to)\s+(.+)/i;
  const reminderGenMatch = text.match(reminderGenRegex);
  if (reminderGenMatch) {
    const rawTitle = reminderGenMatch[1].trim();
    const title = cleanAndOrganizeTopic(rawTitle, 'Reminder');
    return {
      type: 'reminder',
      title,
      priority: detectedPriority,
      completed: false
    };
  }

  // 5. TASK / TODO DETECTION
  const taskRegex = /(?:add|create|new)\s+(?:task|todo)\s+(.+)/i;
  const taskMatch = text.match(taskRegex);
  if (taskMatch) {
    const rawTitle = taskMatch[1].trim();
    const title = cleanAndOrganizeTopic(rawTitle, 'Task');
    return {
      type: 'task',
      title,
      priority: detectedPriority,
      completed: false
    };
  }

  return null;
};

export const getPriorityConfig = (priority?: PriorityLevel) => {
  switch (priority) {
    case 'high':
      return {
        label: 'High',
        shortLabel: 'High',
        icon: Flame,
        colorClass: 'text-rose-400',
        bgClass: 'bg-rose-950/40',
        borderClass: 'border-rose-500/30',
        cardBg: 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700',
        activeBadge: 'bg-rose-950/60 text-rose-300 border-rose-500/40',
        inactiveBadge: 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200',
        dotColor: 'bg-rose-400',
        barColor: 'bg-rose-500'
      };
    case 'low':
      return {
        label: 'Low',
        shortLabel: 'Low',
        icon: ArrowDown,
        colorClass: 'text-sky-400',
        bgClass: 'bg-sky-950/40',
        borderClass: 'border-sky-500/30',
        cardBg: 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700',
        activeBadge: 'bg-sky-950/60 text-sky-300 border-sky-500/40',
        inactiveBadge: 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200',
        dotColor: 'bg-sky-400',
        barColor: 'bg-sky-500'
      };
    case 'medium':
    default:
      return {
        label: 'Medium',
        shortLabel: 'Med',
        icon: ArrowUp,
        colorClass: 'text-amber-400',
        bgClass: 'bg-amber-950/40',
        borderClass: 'border-amber-500/30',
        cardBg: 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700',
        activeBadge: 'bg-amber-950/60 text-amber-300 border-amber-500/40',
        inactiveBadge: 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200',
        dotColor: 'bg-amber-400',
        barColor: 'bg-amber-500'
      };
  }
};

export const SidebarTaskArea: React.FC<SidebarTaskAreaProps> = ({
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onUpdateTask,
  onSyncTaskToGoogle,
  onSyncAllTasksToGoogle,
  isGoogleConnected
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'timers' | 'reminders' | 'tasks'>('all');
  const [newInput, setNewInput] = useState('');
  const [newType, setNewType] = useState<TaskType>('timer');
  const [newPriority, setNewPriority] = useState<PriorityLevel>('medium');
  const [showFormDetails, setShowFormDetails] = useState(false);
  
  // Custom timer creation states
  const [durationValue, setDurationValue] = useState(5);
  const [durationUnit, setDurationUnit] = useState<'s' | 'm' | 'h'>('m');

  // Google Sync state
  const [syncingTaskId, setSyncingTaskId] = useState<string | null>(null);
  const [syncingType, setSyncingType] = useState<'tasks' | 'calendar' | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Current time state for live ticking
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSyncSingleTask = async (task: TaskItem, type: 'tasks' | 'calendar') => {
    if (!onSyncTaskToGoogle) return;
    setSyncingTaskId(task.id);
    setSyncingType(type);
    try {
      const res = await onSyncTaskToGoogle(task, type);
      if (res.success) {
        setSyncFeedback(`Synced to Google ${type === 'calendar' ? 'Calendar' : 'Tasks'}`);
        setTimeout(() => setSyncFeedback(null), 3000);
      }
    } catch (e) {
      console.error('Task sync failed:', e);
    } finally {
      setSyncingTaskId(null);
      setSyncingType(null);
    }
  };

  const handleSyncAll = async () => {
    if (!onSyncAllTasksToGoogle) return;
    setIsSyncingAll(true);
    try {
      const res = await onSyncAllTasksToGoogle();
      if (res.success) {
        setSyncFeedback(
          res.syncedCount > 0
            ? `Synced ${res.syncedCount} task${res.syncedCount === 1 ? '' : 's'} to Google Tasks`
            : 'All tasks are already synced'
        );
        setTimeout(() => setSyncFeedback(null), 3500);
      }
    } catch (e) {
      console.error('All tasks sync failed:', e);
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newInput.trim() || (newType === 'timer' ? `Timer (${durationValue}${durationUnit})` : 'New Task');

    if (newType === 'timer') {
      let durationSeconds = durationValue;
      if (durationUnit === 'm') durationSeconds = durationValue * 60;
      if (durationUnit === 'h') durationSeconds = durationValue * 3600;

      onAddTask({
        type: 'timer',
        title,
        durationSeconds,
        targetTime: Date.now() + durationSeconds * 1000,
        completed: false,
        priority: newPriority,
        isPaused: false
      });
    } else {
      onAddTask({
        type: newType,
        title,
        priority: newPriority,
        completed: false
      });
    }

    setNewInput('');
    setShowFormDetails(false);
  };

  const setQuickTimerPreset = (val: number, unit: 's' | 'm') => {
    setDurationValue(val);
    setDurationUnit(unit);
    setNewType('timer');
  };

  const handleCyclePriority = (task: TaskItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onUpdateTask) return;
    const current = task.priority || 'medium';
    const next: PriorityLevel = current === 'low' ? 'medium' : current === 'medium' ? 'high' : 'low';
    onUpdateTask(task.id, { priority: next });
  };

  const handleTogglePause = (task: TaskItem) => {
    if (!onUpdateTask) return;
    if (task.isPaused) {
      // Resume
      const remainingMs = task.pausedRemainingMs || 0;
      onUpdateTask(task.id, {
        isPaused: false,
        targetTime: Date.now() + remainingMs
      });
    } else {
      // Pause
      const remainingMs = Math.max(0, (task.targetTime || 0) - Date.now());
      onUpdateTask(task.id, {
        isPaused: true,
        pausedRemainingMs: remainingMs
      });
    }
  };

  const handleRestartTimer = (task: TaskItem) => {
    if (!onUpdateTask) return;
    const durSecs = task.durationSeconds || 60;
    onUpdateTask(task.id, {
      completed: false,
      isExpired: false,
      isPaused: false,
      targetTime: Date.now() + durSecs * 1000
    });
  };

  const handleAddExtraMinute = (task: TaskItem) => {
    if (!onUpdateTask) return;
    const currentTarget = task.targetTime || Date.now();
    const newTarget = Math.max(Date.now(), currentTarget) + 60000;
    onUpdateTask(task.id, {
      completed: false,
      isExpired: false,
      targetTime: newTarget,
      durationSeconds: (task.durationSeconds || 0) + 60
    });
  };

  // Sort tasks primarily by urgency (Urgency algorithm)
  const sortedAndFilteredTasks = useMemo(() => {
    const filtered = tasks.filter(t => {
      if (activeTab === 'timers') return t.type === 'timer' || t.type === 'alarm';
      if (activeTab === 'reminders') return t.type === 'reminder';
      if (activeTab === 'tasks') return t.type === 'task';
      return true;
    });

    return [...filtered].sort((a, b) => {
      // 1. Completed tasks always go to bottom
      if (a.completed !== b.completed) {
        return a.completed ? 1 : -1;
      }

      const aIsTimerLike = a.type === 'timer' || a.type === 'alarm' || (a.type === 'reminder' && a.targetTime);
      const bIsTimerLike = b.type === 'timer' || b.type === 'alarm' || (b.type === 'reminder' && b.targetTime);

      const aExpired = a.isExpired || (a.targetTime ? a.targetTime <= now : false);
      const bExpired = b.isExpired || (b.targetTime ? b.targetTime <= now : false);

      // 2. Expired/ringing timers come first (Tier 1 urgency)
      if (aExpired !== bExpired) {
        return aExpired ? -1 : 1;
      }

      // Priority rank: High (1) > Medium (2) > Low (3)
      const priorityRank = (p?: PriorityLevel) => {
        if (p === 'high') return 1;
        if (p === 'medium') return 2;
        if (p === 'low') return 3;
        return 2;
      };

      const aPri = priorityRank(a.priority);
      const bPri = priorityRank(b.priority);

      // 3. Active timers with remaining time: sort by urgency
      if (aIsTimerLike && bIsTimerLike && a.targetTime && b.targetTime && !aExpired && !bExpired) {
        const aRemaining = a.isPaused ? (a.pausedRemainingMs || 0) : Math.max(0, a.targetTime - now);
        const bRemaining = b.isPaused ? (b.pausedRemainingMs || 0) : Math.max(0, b.targetTime - now);

        if (aPri !== bPri) {
          const aAdjusted = aRemaining * (aPri === 1 ? 0.65 : aPri === 3 ? 1.35 : 1.0);
          const bAdjusted = bRemaining * (bPri === 1 ? 0.65 : bPri === 3 ? 1.35 : 1.0);
          return aAdjusted - bAdjusted;
        }
        return aRemaining - bRemaining;
      }

      // 4. Compare priority rank if different (High > Med > Low)
      if (aPri !== bPri) {
        return aPri - bPri;
      }

      // 5. If priorities are equal, upcoming timers take precedence over static tasks
      if (aIsTimerLike !== bIsTimerLike) {
        return aIsTimerLike ? -1 : 1;
      }

      // 6. Secondary tie-breaker: newest creation first
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [tasks, activeTab, now]);

  const activeCount = tasks.filter(t => !t.completed).length;
  const highPriorityCount = tasks.filter(t => !t.completed && t.priority === 'high').length;

  return (
    <div className="w-full rounded-xl border border-zinc-800/80 bg-zinc-900/40 backdrop-blur-sm overflow-hidden mb-3">
      {/* Header Bar */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-3 py-2.5 flex items-center justify-between text-left hover:bg-zinc-800/50 transition-colors cursor-pointer select-none"
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-zinc-800 border border-zinc-700/70 flex items-center justify-center text-zinc-300">
            <Timer className="w-3 h-3" />
          </div>
          <span className="text-[11px] font-semibold text-zinc-200 uppercase tracking-wider">
            Tasks & Timers
          </span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 text-[10px] font-mono border border-zinc-700/60">
              {activeCount}
            </span>
          )}
          {highPriorityCount > 0 && (
            <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-950/50 text-rose-300 text-[9px] font-medium border border-rose-500/30">
              <Flame className="w-2.5 h-2.5 text-rose-400" />
              {highPriorityCount} High
            </span>
          )}
        </div>
        <div className="text-zinc-400 hover:text-zinc-200 transition-colors">
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </div>
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="px-3 pb-3 pt-1 border-t border-zinc-800/80 space-y-2.5"
          >
            {/* Category Filter Tabs */}
            <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-zinc-950/60 border border-zinc-800/70">
              {(['all', 'timers', 'reminders', 'tasks'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "py-1 rounded-md text-[10px] font-medium text-center transition-all capitalize cursor-pointer",
                    activeTab === tab
                      ? "bg-zinc-800 text-zinc-100 font-semibold shadow-xs border border-zinc-700/60"
                      : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Google Sync Status / Bulk Action Bar */}
            {onSyncAllTasksToGoogle && (
              <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-[10px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Cloud className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="text-zinc-400 truncate">
                    {syncFeedback || (isGoogleConnected ? 'Connected to Google Workspace' : 'Google Tasks & Calendar')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={isSyncingAll}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  title="Push all pending tasks to Google Tasks"
                >
                  {isSyncingAll ? (
                    <Loader2 className="w-2.5 h-2.5 animate-spin text-emerald-400" />
                  ) : (
                    <UploadCloud className="w-2.5 h-2.5 text-emerald-400" />
                  )}
                  <span>{isSyncingAll ? 'Syncing...' : 'Sync All'}</span>
                </button>
              </div>
            )}

            {/* Quick Add Form */}
            <form onSubmit={handleManualAdd} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newInput}
                  onFocus={() => setShowFormDetails(true)}
                  onChange={(e) => setNewInput(e.target.value)}
                  placeholder="+ Add a task or timer..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 placeholder-zinc-500 text-[11px] focus:outline-none focus:border-zinc-600 transition-colors"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-lg bg-zinc-100 text-zinc-900 hover:bg-white font-medium text-[11px] transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-1 shadow-xs"
                  title="Add Task / Start Timer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="text-[10px]">Add</span>
                </button>
              </div>

              {/* Collapsible Options (Type selector, presets, priority) */}
              {(showFormDetails || newInput.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-2 rounded-lg bg-zinc-950/70 border border-zinc-800/80 space-y-2 text-[10px]"
                >
                  {/* Type Segmented Switch */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500 font-medium">Type:</span>
                    <div className="grid grid-cols-3 gap-1 flex-1">
                      {(['timer', 'reminder', 'task'] as const).map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setNewType(t)}
                          className={cn(
                            "py-1 rounded text-center font-medium capitalize transition-colors cursor-pointer border",
                            newType === t
                              ? "bg-zinc-800 text-zinc-100 border-zinc-700"
                              : "bg-zinc-900/50 text-zinc-400 border-transparent hover:text-zinc-200"
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Priority Selector */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500 font-medium">Priority:</span>
                    <div className="grid grid-cols-3 gap-1 flex-1">
                      {(['low', 'medium', 'high'] as const).map(pri => {
                        const cfg = getPriorityConfig(pri);
                        const isSelected = newPriority === pri;
                        return (
                          <button
                            key={pri}
                            type="button"
                            onClick={() => setNewPriority(pri)}
                            className={cn(
                              "flex items-center justify-center gap-1 py-1 rounded text-[9px] font-medium transition-colors cursor-pointer border",
                              isSelected ? cfg.activeBadge : cfg.inactiveBadge
                            )}
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", isSelected ? cfg.dotColor : "bg-zinc-600")} />
                            <span>{cfg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Timer Specific Config: Quick Presets & Duration */}
                  {newType === 'timer' && (
                    <div className="pt-1.5 border-t border-zinc-800/80 space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-zinc-500 font-medium">Presets:</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setQuickTimerPreset(30, 's')}
                            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[9px] font-mono transition-colors"
                          >
                            30s
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickTimerPreset(5, 'm')}
                            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[9px] font-mono transition-colors"
                          >
                            5m
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickTimerPreset(15, 'm')}
                            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[9px] font-mono transition-colors"
                          >
                            15m
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuickTimerPreset(25, 'm')}
                            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[9px] font-mono transition-colors"
                          >
                            25m
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-zinc-500 font-medium">Duration:</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            max="999"
                            value={durationValue}
                            onChange={(e) => setDurationValue(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-12 bg-zinc-900 border border-zinc-700 text-zinc-200 rounded px-1.5 py-0.5 text-center text-[10px]"
                          />
                          <select
                            value={durationUnit}
                            onChange={(e) => setDurationUnit(e.target.value as any)}
                            className="bg-zinc-900 border border-zinc-700 text-zinc-200 rounded px-1.5 py-0.5 text-[10px]"
                          >
                            <option value="s">Secs</option>
                            <option value="m">Mins</option>
                            <option value="h">Hours</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </form>

            {/* Task / Timer List */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {sortedAndFilteredTasks.length === 0 ? (
                <div className="text-center text-[11px] text-zinc-500 py-3 italic">
                  No {activeTab === 'all' ? 'tasks or timers' : activeTab} set
                </div>
              ) : (
                sortedAndFilteredTasks.map((task, taskIdx) => {
                  const isTimerLike = task.type === 'timer' || task.type === 'alarm' || (task.type === 'reminder' && task.targetTime);
                  const priorityConfig = getPriorityConfig(task.priority);
                  const PriorityIcon = priorityConfig.icon;
                  
                  // Calculate remaining seconds
                  let remainingMs = 0;
                  if (task.isPaused) {
                    remainingMs = task.pausedRemainingMs || 0;
                  } else if (task.targetTime) {
                    remainingMs = Math.max(0, task.targetTime - now);
                  }

                  const totalSecs = Math.ceil(remainingMs / 1000);
                  const isExpired = task.isExpired || (task.targetTime ? task.targetTime <= now && !task.completed : false);

                  // Format Time string
                  let displayTime = '';
                  if (isExpired) {
                    displayTime = "Time is up!";
                  } else if (isTimerLike && task.targetTime) {
                    const hrs = Math.floor(totalSecs / 3600);
                    const mins = Math.floor((totalSecs % 3600) / 60);
                    const secs = totalSecs % 60;
                    if (hrs > 0) {
                      displayTime = `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    } else {
                      displayTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    }
                  }

                  // Progress percentage
                  const totalDurSecs = task.durationSeconds || 60;
                  const progressPct = isTimerLike && !isExpired && !task.completed
                    ? Math.min(100, Math.max(0, (totalSecs / totalDurSecs) * 100))
                    : 0;

                  return (
                    <motion.div
                      key={`${task.id || 'task'}-${taskIdx}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      className={cn(
                        "p-2.5 rounded-lg border flex flex-col gap-2 text-xs transition-all",
                        task.completed
                          ? "bg-zinc-950/40 border-zinc-800/50 text-zinc-500 opacity-60"
                          : isExpired
                          ? "bg-rose-950/30 border-rose-500/50 text-rose-200 shadow-xs"
                          : priorityConfig.cardBg
                      )}
                    >
                      {/* Top Row: Checkbox, Icon, Title, Priority Badge & Delete */}
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <motion.button
                            id={`task-toggle-${task.id}`}
                            whileTap={{ scale: 0.85 }}
                            onClick={() => onToggleTask(task.id)}
                            className={cn(
                              "relative w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer focus:outline-none",
                              task.completed
                                ? "bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.25)]"
                                : "border-zinc-600 bg-zinc-900/60 hover:border-emerald-400/80 hover:bg-zinc-800/60 text-transparent"
                            )}
                            title={task.completed ? "Mark incomplete" : "Mark complete"}
                          >
                            <AnimatePresence mode="wait">
                              {task.completed && (
                                <motion.div
                                  key="checkmark"
                                  initial={{ scale: 0, opacity: 0 }}
                                  animate={{ scale: 1, opacity: 1 }}
                                  exit={{ scale: 0, opacity: 0 }}
                                  transition={{ type: "spring", stiffness: 500, damping: 28 }}
                                  className="flex items-center justify-center w-full h-full"
                                >
                                  <svg
                                    className="w-2.5 h-2.5 text-emerald-400 stroke-current"
                                    viewBox="0 0 12 12"
                                    fill="none"
                                  >
                                    <motion.path
                                      d="M2.5 6.2L4.7 8.5L9.5 3.5"
                                      strokeWidth="1.8"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      initial={{ pathLength: 0 }}
                                      animate={{ pathLength: 1 }}
                                      transition={{ duration: 0.2, ease: "easeOut" }}
                                    />
                                  </svg>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </motion.button>

                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            {task.type === 'timer' && <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                            {task.type === 'alarm' && <AlarmClock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                            {task.type === 'reminder' && <Bell className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                            {task.type === 'task' && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                            <div className="relative inline-flex items-center min-w-0 max-w-full">
                              <span
                                className={cn(
                                  "font-medium truncate text-xs block transition-colors duration-200",
                                  task.completed ? "text-zinc-500" : "text-zinc-200"
                                )}
                              >
                                {task.title}
                              </span>
                              {/* Subtle animated strike-through line */}
                              <motion.span
                                className="absolute left-0 right-0 h-[1.5px] bg-zinc-400/80 rounded-full pointer-events-none origin-left"
                                initial={false}
                                animate={{
                                  scaleX: task.completed ? 1 : 0,
                                  opacity: task.completed ? 0.75 : 0
                                }}
                                transition={{
                                  duration: 0.24,
                                  ease: [0.16, 1, 0.3, 1]
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Google Sync Status / Actions & Priority Badge & Delete Button */}
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Google Workspace Sync Badge or Button */}
                          {task.isSyncedToGoogle ? (
                            <span
                              className="flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-medium bg-emerald-950/40 border-emerald-500/30 text-emerald-300 select-none"
                              title={task.syncType === 'calendar' ? 'Synced with Google Calendar' : 'Synced with Google Tasks'}
                            >
                              {task.syncType === 'calendar' ? (
                                <Calendar className="w-2.5 h-2.5" />
                              ) : (
                                <CheckCheck className="w-2.5 h-2.5" />
                              )}
                              <span>{task.syncType === 'calendar' ? 'G-Cal' : 'G-Tasks'}</span>
                            </span>
                          ) : (
                            onSyncTaskToGoogle && (
                              <div className="flex items-center gap-0.5">
                                {/* Sync to Google Tasks */}
                                <button
                                  type="button"
                                  disabled={syncingTaskId === task.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSyncSingleTask(task, 'tasks');
                                  }}
                                  className="p-1 text-zinc-500 hover:text-emerald-300 hover:bg-zinc-800 rounded transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                  title="Sync this task to Google Tasks"
                                >
                                  {syncingTaskId === task.id && syncingType === 'tasks' ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                                  ) : (
                                    <CheckSquare className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                {/* Sync to Google Calendar if targetTime or reminder/alarm */}
                                {(task.type === 'reminder' || task.type === 'alarm' || task.targetTime || task.timeString) && (
                                  <button
                                    type="button"
                                    disabled={syncingTaskId === task.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSyncSingleTask(task, 'calendar');
                                    }}
                                    className="p-1 text-zinc-500 hover:text-blue-300 hover:bg-zinc-800 rounded transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                    title="Schedule on Google Calendar"
                                  >
                                    {syncingTaskId === task.id && syncingType === 'calendar' ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                                    ) : (
                                      <Calendar className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            )
                          )}

                          <button
                            type="button"
                            onClick={(e) => handleCyclePriority(task, e)}
                            className={cn(
                              "flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-medium transition-colors cursor-pointer select-none",
                              priorityConfig.bgClass,
                              priorityConfig.borderClass,
                              priorityConfig.colorClass
                            )}
                            title={`Priority: ${priorityConfig.label} (click to cycle)`}
                          >
                            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", priorityConfig.dotColor)} />
                            <span>{priorityConfig.label}</span>
                          </button>

                          <button
                            onClick={() => onDeleteTask(task.id)}
                            className="p-1 text-zinc-500 hover:text-rose-400 rounded transition-colors cursor-pointer shrink-0"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Second Row: Timer Count, Controls, or Static Time info */}
                      {isTimerLike && (
                        <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60">
                          <div className="flex items-center gap-1.5">
                            <span className={cn(
                              "font-mono font-semibold tracking-wider text-xs",
                              isExpired
                                ? "text-rose-400 font-bold"
                                : task.isPaused
                                ? "text-zinc-500"
                                : "text-zinc-100"
                            )}>
                              {displayTime}
                            </span>
                            {task.isPaused && !isExpired && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
                                PAUSED
                              </span>
                            )}
                          </div>

                          {/* Controls for Timers */}
                          {!task.completed && (
                            <div className="flex items-center gap-1">
                              {!isExpired && (
                                <button
                                  onClick={() => handleTogglePause(task)}
                                  className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors cursor-pointer"
                                  title={task.isPaused ? "Resume Timer" : "Pause Timer"}
                                >
                                  {task.isPaused ? <Play className="w-3 h-3 fill-zinc-300" /> : <Pause className="w-3 h-3" />}
                                </button>
                              )}

                              <button
                                onClick={() => handleRestartTimer(task)}
                                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                                title="Restart Timer"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>

                              <button
                                onClick={() => handleAddExtraMinute(task)}
                                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[9px] font-mono transition-colors cursor-pointer"
                                title="Add 1 minute"
                              >
                                +1m
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {task.timeString && !task.targetTime && (
                        <div className="text-[10px] text-zinc-400 font-mono pt-0.5">
                          {task.timeString}
                        </div>
                      )}

                      {/* Progress Bar for Active Timers */}
                      {isTimerLike && !task.completed && !isExpired && (
                        <div className="w-full h-1 bg-zinc-800/90 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              "h-full transition-all duration-1000 rounded-full",
                              task.isPaused ? "bg-zinc-600" : priorityConfig.barColor
                            )}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      )}
                    </motion.div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
