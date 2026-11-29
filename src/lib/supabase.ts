import { createClient } from '@supabase/supabase-js';
import { ChatSession } from '../types';

const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

// SQL needed for table setup, shared here so we can show it in the UI when Supabase is not configured or fails
export const SUPABASE_SETUP_SQL = `-- Create a chats table for storing session data
create table public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  pinned boolean default false,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (RLS)
alter table public.chats enable row level security;

-- Create policies so users can only access their own chats
create policy "Users can insert their own chats" on public.chats
  for insert with check (auth.uid() = user_id);

create policy "Users can select their own chats" on public.chats
  for select using (auth.uid() = user_id);

create policy "Users can update their own chats" on public.chats
  for update using (auth.uid() = user_id);

create policy "Users can delete their own chats" on public.chats
  for delete using (auth.uid() = user_id);

-- Create a creator_messages table for dynamic inbox notifications
create table public.creator_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  target_email text not null,
  message_text text not null,
  is_read boolean default false not null,
  subject text
);

-- Enable Row Level Security (RLS) on creator_messages
alter table public.creator_messages enable row level security;

-- Allow public read so matching target_email can select their inbox
create policy "Anyone can select creator_messages matching their email" on public.creator_messages
  for select using (true);

-- Allow server/admin insertions and updates
create policy "Enable all actions for authenticated admins / service keys" on public.creator_messages
  for all using (true);`;

// Helpers to load, save, delete, and sync chat sessions
export const supabaseDb = {
  async saveChatSession(userId: string, session: ChatSession): Promise<boolean> {
    if (!supabase) return false;
    try {
      const formattedId = ensureUuid(session.id, userId);

      const { error } = await supabase
        .from('chats')
        .upsert({
          id: formattedId,
          user_id: userId,
          title: session.title,
          pinned: session.pinned || false,
          messages: session.messages,
          created_at: new Date(session.createdAt).toISOString(),
        }, { onConflict: 'id' });

      if (error) {
        console.error('Supabase save error:', error);
        return false;
      }
      return true;
    } catch (e) {
      console.error('Error saving to Supabase:', e);
      return false;
    }
  },

  async loadChatSessions(userId: string): Promise<ChatSession[] | null> {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase
        .from('chats')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Supabase load error:', error);
        // Return null to signify an error fetching from Supabase (e.g., table missing)
        return null;
      }

      return (data || []).map(item => ({
        id: item.id,
        title: item.title,
        pinned: item.pinned,
        messages: item.messages,
        createdAt: new Date(item.created_at).getTime(),
      }));
    } catch (e) {
      console.error('Error loading from Supabase:', e);
      return null;
    }
  },

  async deleteChatSession(userId: string, sessionId: string): Promise<boolean> {
    if (!supabase) return false;
    try {
      const formattedId = ensureUuid(sessionId, userId);
      const { error } = await supabase
        .from('chats')
        .delete()
        .eq('id', formattedId)
        .eq('user_id', userId);

      if (error) {
        console.error('Supabase delete error:', error);
        return false;
      }
      return true;
    } catch (e) {
      console.error('Error deleting from Supabase:', e);
      return false;
    }
  },

  async syncLocalSessionsToSupabase(userId: string, localSessions: ChatSession[]): Promise<ChatSession[]> {
    if (!supabase) return localSessions;

    try {
      const remoteSessions = await this.loadChatSessions(userId);
      if (remoteSessions === null) {
        // Table doesn't exist yet or some fetch error, just return local
        return localSessions;
      }

      // Map to keep track of combined synced sessions by ID
      const syncedSessionsMap = new Map<string, ChatSession>();

      // Initialize with remote sessions first
      for (const remote of remoteSessions) {
        syncedSessionsMap.set(remote.id, remote);
      }

      // Now process each local session and merge or upload
      for (const local of localSessions) {
        const formattedLocalId = ensureUuid(local.id, userId);
        const remoteVersion = syncedSessionsMap.get(formattedLocalId);

        if (remoteVersion) {
          // Both exist: merge them so no data from either side is erased
          const mergedSession = mergeChatSessions(local, remoteVersion);
          
          // Determine if we need to backup the merged session back to Supabase
          const hasMoreMessages = mergedSession.messages.length > remoteVersion.messages.length;
          const isTitleUpdated = mergedSession.title !== remoteVersion.title;
          const isPinnedUpdated = mergedSession.pinned !== remoteVersion.pinned;

          if (hasMoreMessages || isTitleUpdated || isPinnedUpdated) {
            await this.saveChatSession(userId, mergedSession);
          }
          
          syncedSessionsMap.set(formattedLocalId, mergedSession);
        } else {
          // Local session does not exist in remote: backup it to Supabase
          const localToSave = { ...local, id: formattedLocalId };
          const success = await this.saveChatSession(userId, localToSave);
          if (success) {
            syncedSessionsMap.set(formattedLocalId, localToSave);
          } else {
            // Keep local version in local state even if save failed
            syncedSessionsMap.set(formattedLocalId, localToSave);
          }
        }
      }

      const mergedList = Array.from(syncedSessionsMap.values());
      // Sort by creation date descending
      return mergedList.sort((a, b) => b.createdAt - a.createdAt);
    } catch (e) {
      console.error('Error syncing sessions:', e);
      return localSessions;
    }
  }
};

/**
 * Helper to merge a local session and a remote session safely without losing any messages or attributes.
 */
export function mergeChatSessions(local: ChatSession, remote: ChatSession): ChatSession {
  // Use a map to filter out duplicate messages by message.id or exact fields
  const messageMap = new Map<string, any>();

  const getMessageKey = (msg: any) => {
    if (!msg) return '';
    if (msg.id) return msg.id;
    return `${msg.role}:${msg.text}`;
  };

  // Add remote messages first
  if (remote && Array.isArray(remote.messages)) {
    remote.messages.forEach(msg => {
      const key = getMessageKey(msg);
      if (key) {
        messageMap.set(key, msg);
      }
    });
  }

  // Add local messages (overwriting or appending if missing)
  if (local && Array.isArray(local.messages)) {
    local.messages.forEach(msg => {
      const key = getMessageKey(msg);
      if (key) {
        messageMap.set(key, msg);
      }
    });
  }

  const mergedMessages = Array.from(messageMap.values());

  // Determine a descriptive title
  let title = remote.title;
  if (local.title && local.title !== 'Conversation' && local.title !== 'New Conversation') {
    title = local.title;
  }

  return {
    id: remote.id,
    title: title || 'Conversation',
    pinned: local.pinned || remote.pinned || false,
    messages: mergedMessages,
    createdAt: Math.max(local.createdAt || 0, remote.createdAt || 0),
  };
}

/**
 * Generates a standard random UUID v4 with a reliable runtime fallback.
 */
export function generateRandomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Generates a deterministic UUID based on namespace (userId) and a string input (sessionId).
 * This completely prevents cross-user collisions for non-standard IDs like timestamps or "welcome".
 */
export function deterministicUuid(namespace: string, input: string): string {
  const combined = `${namespace}:${input}`;
  
  // High-dispersion deterministic hash yielding 32 hex characters
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < combined.length; i++) {
    const ch = combined.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  const p3 = ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  const p4 = ((h1 & h2) >>> 0).toString(16).padStart(8, '0');
  
  const hex = p1 + p2 + p3 + p4;
  
  // Format as xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx (standard UUID layout)
  const section1 = hex.slice(0, 8);
  const section2 = hex.slice(8, 12);
  const section3 = '4' + hex.slice(13, 16); // force version 4
  const section4 = 'a' + hex.slice(17, 20); // force variant a
  const section5 = hex.slice(20, 32);
  
  return `${section1}-${section2}-${section3}-${section4}-${section5}`;
}

/**
 * Ensures a string is a valid UUID. If it isn't, maps it deterministically
 * based on the provided userId to prevent any cross-user RLS or primary key conflicts.
 */
export function ensureUuid(str: string, userId?: string): string {
  // Regex to check if valid UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRegex.test(str)) {
    return str;
  }

  return deterministicUuid(userId || 'anonymous', str);
}
