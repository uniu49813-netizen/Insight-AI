import {
  collection,
  doc,
  setDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

export interface CommunityRoom {
  id: string;
  name: string;
  description: string;
  icon?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  roomId?: string;
  chatId?: string;
  senderId: string;
  senderName: string;
  senderPhoto?: string | null;
  content: string;
  createdAt: number;
}

export interface DirectChatSummary {
  id: string;
  participants: string[];
  participantDetails: Record<
    string,
    {
      displayName?: string | null;
      email?: string | null;
      photoUrl?: string | null;
    }
  >;
  lastMessage?: string;
  lastSenderId?: string;
  updatedAt: number;
}

export const DEFAULT_COMMUNITY_ROOMS: CommunityRoom[] = [
  {
    id: 'general',
    name: 'General Lounge',
    description: 'Casual talk, project discussions, and meeting fellow members',
    icon: 'MessageSquare',
    createdAt: 1700000000000,
  },
  {
    id: 'ai-prompting',
    name: 'AI & Prompt Lab',
    description: 'Share top prompts, model comparisons, and creative experiments',
    icon: 'Sparkles',
    createdAt: 1700000001000,
  },
  {
    id: 'tech-discussions',
    name: 'Tech & Development',
    description: 'Full-stack tips, APIs, cloud tools, and coding problem-solving',
    icon: 'Code',
    createdAt: 1700000002000,
  },
];

/**
 * Ensures initial default rooms exist in Firestore
 */
export async function ensureDefaultCommunityRooms(): Promise<void> {
  const collectionPath = 'community_rooms';
  try {
    const snap = await getDocs(collection(db, collectionPath));
    if (snap.empty) {
      for (const room of DEFAULT_COMMUNITY_ROOMS) {
        await setDoc(doc(db, collectionPath, room.id), room, { merge: true });
      }
    }
  } catch (error) {
    console.warn('Could not auto-seed rooms directly, will fall back to defaults:', error);
  }
}

/**
 * Real-time listener for community channels
 */
export function subscribeToCommunityRooms(
  onUpdate: (rooms: CommunityRoom[]) => void,
  onError?: (error: any) => void
): () => void {
  const collectionPath = 'community_rooms';
  const q = query(collection(db, collectionPath), orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        // Fall back to default rooms list
        onUpdate(DEFAULT_COMMUNITY_ROOMS);
        return;
      }
      const rooms: CommunityRoom[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        rooms.push({
          id: docSnap.id,
          name: data.name || docSnap.id,
          description: data.description || '',
          icon: data.icon,
          createdAt: data.createdAt || Date.now(),
        });
      });
      onUpdate(rooms);
    },
    (error) => {
      console.error('Error listening to community rooms:', error);
      onError?.(error);
      onUpdate(DEFAULT_COMMUNITY_ROOMS);
    }
  );
}

/**
 * Real-time listener for messages in a community room
 */
export function subscribeToCommunityMessages(
  roomId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (error: any) => void
): () => void {
  const collectionPath = `community_rooms/${roomId}/messages`;
  const q = query(
    collection(db, 'community_rooms', roomId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const messages: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        messages.push({
          id: docSnap.id,
          roomId,
          senderId: data.senderId,
          senderName: data.senderName || 'Anonymous',
          senderPhoto: data.senderPhoto || null,
          content: data.content || '',
          createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
        });
      });
      onUpdate(messages);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, collectionPath);
      onError?.(error);
    }
  );
}

/**
 * Send a message into a community room
 */
export async function sendCommunityMessage(
  roomId: string,
  sender: { uid: string; displayName?: string | null; photoURL?: string | null; email?: string | null },
  content: string
): Promise<void> {
  const trimmed = content.trim();
  if (!trimmed) return;

  const collectionPath = `community_rooms/${roomId}/messages`;
  try {
    // Also ensure room doc exists
    await setDoc(
      doc(db, 'community_rooms', roomId),
      {
        id: roomId,
        name: DEFAULT_COMMUNITY_ROOMS.find((r) => r.id === roomId)?.name || roomId,
        description: DEFAULT_COMMUNITY_ROOMS.find((r) => r.id === roomId)?.description || '',
        createdAt: Date.now(),
      },
      { merge: true }
    );

    await addDoc(collection(db, 'community_rooms', roomId, 'messages'), {
      roomId,
      senderId: sender.uid,
      senderName: sender.displayName || sender.email?.split('@')[0] || 'Insight Member',
      senderPhoto: sender.photoURL || null,
      content: trimmed.slice(0, 1000),
      createdAt: Date.now(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, collectionPath);
  }
}

/**
 * Generates canonical two-party chat ID
 */
export function getCanonicalChatId(uid1: string, uid2: string): string {
  return [uid1, uid2].sort().join('_');
}

/**
 * Real-time listener for all direct chats involving the current user
 */
export function subscribeToUserDirectChats(
  currentUserId: string,
  onUpdate: (chats: DirectChatSummary[]) => void,
  onError?: (error: any) => void
): () => void {
  const collectionPath = 'direct_chats';
  const q = query(
    collection(db, collectionPath),
    where('participants', 'array-contains', currentUserId),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const chats: DirectChatSummary[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        chats.push({
          id: docSnap.id,
          participants: data.participants || [],
          participantDetails: data.participantDetails || {},
          lastMessage: data.lastMessage || '',
          lastSenderId: data.lastSenderId,
          updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : Date.now(),
        });
      });
      onUpdate(chats);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, collectionPath);
      onError?.(error);
    }
  );
}

/**
 * Real-time listener for messages in a 1-on-1 direct chat
 */
export function subscribeToDirectMessages(
  chatId: string,
  onUpdate: (messages: ChatMessage[]) => void,
  onError?: (error: any) => void
): () => void {
  const collectionPath = `direct_chats/${chatId}/messages`;
  const q = query(
    collection(db, 'direct_chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const messages: ChatMessage[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        messages.push({
          id: docSnap.id,
          chatId,
          senderId: data.senderId,
          senderName: data.senderName || 'Anonymous',
          senderPhoto: data.senderPhoto || null,
          content: data.content || '',
          createdAt: typeof data.createdAt === 'number' ? data.createdAt : Date.now(),
        });
      });
      onUpdate(messages);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, collectionPath);
      onError?.(error);
    }
  );
}

/**
 * Send a 1-on-1 direct message
 */
export async function sendDirectMessage(
  currentUser: { uid: string; displayName?: string | null; photoURL?: string | null; email?: string | null },
  recipient: { uid: string; displayName?: string | null; photoUrl?: string | null; email?: string | null },
  content: string
): Promise<string> {
  const trimmed = content.trim();
  if (!trimmed) throw new Error('Message cannot be empty');

  const chatId = getCanonicalChatId(currentUser.uid, recipient.uid);
  const now = Date.now();

  try {
    // 1. Update/set the direct chat thread parent
    const chatDocRef = doc(db, 'direct_chats', chatId);
    await setDoc(
      chatDocRef,
      {
        id: chatId,
        participants: [currentUser.uid, recipient.uid],
        participantDetails: {
          [currentUser.uid]: {
            displayName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Insight Member',
            email: currentUser.email || null,
            photoUrl: currentUser.photoURL || null,
          },
          [recipient.uid]: {
            displayName: recipient.displayName || recipient.email?.split('@')[0] || 'Friend',
            email: recipient.email || null,
            photoUrl: recipient.photoUrl || null,
          },
        },
        lastMessage: trimmed.slice(0, 1000),
        lastSenderId: currentUser.uid,
        updatedAt: now,
      },
      { merge: true }
    );

    // 2. Add message to the subcollection
    await addDoc(collection(db, 'direct_chats', chatId, 'messages'), {
      chatId,
      senderId: currentUser.uid,
      senderName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Insight Member',
      senderPhoto: currentUser.photoURL || null,
      content: trimmed.slice(0, 1000),
      createdAt: now,
    });

    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `direct_chats/${chatId}/messages`);
  }
}
