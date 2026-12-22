import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getToken } from 'firebase/messaging';
import { db, getMessagingInstance, isFirebaseConfigured, storage } from '../lib/firebase';
import type { ChatMessage, ChatUser, MessageType, ReplyReference, UserStatus } from '../types/chat';

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

// --- Demo Mode Store (used automatically when Firebase env vars are not set) ---
const DEMO_USERS_KEY = 'oneroom_demo_users_v1';
const DEMO_MESSAGES_KEY = 'oneroom_demo_messages_v1';

const demoSeedUsers: ChatUser[] = [
  {
    uid: 'demo-aria',
    displayName: 'Aria Vance',
    photoURL: null,
    avatarColor: 'bg-violet-500',
    status: 'online',
    lastSeen: Date.now(),
    isTyping: false,
    typingUpdatedAt: 0,
  },
  {
    uid: 'demo-kai',
    displayName: 'Kai Nakamura',
    photoURL: null,
    avatarColor: 'bg-cyan-500',
    status: 'online',
    lastSeen: Date.now(),
    isTyping: false,
    typingUpdatedAt: 0,
  },
  {
    uid: 'demo-elena',
    displayName: 'Elena Rostova',
    photoURL: null,
    avatarColor: 'bg-emerald-500',
    status: 'away',
    lastSeen: Date.now() - 180_000,
    isTyping: false,
    typingUpdatedAt: 0,
  },
];

const demoSeedMessages: ChatMessage[] = [
  {
    id: 'msg-1',
    roomId: 'global',
    uid: 'demo-aria',
    authorName: 'Aria Vance',
    authorAvatarColor: 'bg-violet-500',
    authorPhotoURL: null,
    type: 'text',
    text: 'Welcome to OneRoom! Every connected user around the world shares this single real-time room.',
    reactions: { '👋': ['demo-kai', 'demo-elena'], '🔥': ['demo-kai'] },
    createdAt: Date.now() - 320_000,
  },
  {
    id: 'msg-2',
    roomId: 'global',
    uid: 'demo-kai',
    authorName: 'Kai Nakamura',
    authorAvatarColor: 'bg-cyan-500',
    authorPhotoURL: null,
    type: 'text',
    text: 'Try replying to a message, reacting with emojis, attaching an image, or recording a voice note!',
    replyTo: {
      id: 'msg-1',
      authorName: 'Aria Vance',
      preview: 'Welcome to OneRoom! Every connected user around the world...',
    },
    reactions: { '🚀': ['demo-aria'] },
    createdAt: Date.now() - 180_000,
  },
];

const demoListeners = {
  messages: new Set<(msgs: ChatMessage[]) => void>(),
  users: new Set<(users: ChatUser[]) => void>(),
};

function readDemoMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(DEMO_MESSAGES_KEY);
    if (raw) return JSON.parse(raw) as ChatMessage[];
  } catch {
    // ignore storage errors
  }
  return [...demoSeedMessages];
}

function writeDemoMessages(msgs: ChatMessage[]) {
  try {
    localStorage.setItem(DEMO_MESSAGES_KEY, JSON.stringify(msgs));
  } catch {
    // ignore storage errors
  }
  demoListeners.messages.forEach((cb) => cb(msgs));
}

function readDemoUsers(): ChatUser[] {
  try {
    const raw = localStorage.getItem(DEMO_USERS_KEY);
    if (raw) return JSON.parse(raw) as ChatUser[];
  } catch {
    // ignore storage errors
  }
  return [...demoSeedUsers];
}

function writeDemoUsers(users: ChatUser[]) {
  try {
    localStorage.setItem(DEMO_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage errors
  }
  demoListeners.users.forEach((cb) => cb(users));
}

function mapMessageDoc(id: string, data: Record<string, unknown>): ChatMessage {
  return {
    id,
    roomId: 'global',
    uid: String(data.uid ?? ''),
    authorName: String(data.authorName ?? 'Anonymous'),
    authorAvatarColor: String(data.authorAvatarColor ?? 'bg-indigo-500'),
    authorPhotoURL: (data.authorPhotoURL as string | null) ?? null,
    type: (data.type as MessageType) ?? 'text',
    text: String(data.text ?? ''),
    mediaURL: (data.mediaURL as string | null) ?? null,
    mediaDurationSec: (data.mediaDurationSec as number | null) ?? null,
    replyTo: (data.replyTo as ChatMessage['replyTo']) ?? null,
    reactions: (data.reactions as Record<string, string[]>) ?? {},
    createdAt: tsToMillis(data.createdAt),
    editedAt: data.editedAt ? tsToMillis(data.editedAt) : null,
    deleted: Boolean(data.deleted),
  };
}

// --- Public Chat Service API ---

export async function upsertUserPresence(user: ChatUser): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const users = readDemoUsers();
    const idx = users.findIndex((u) => u.uid === user.uid);
    if (idx >= 0) users[idx] = user;
    else users.unshift(user);
    writeDemoUsers(users);
    return;
  }

  await setDoc(
    doc(db, 'users', user.uid),
    {
      uid: user.uid,
      displayName: user.displayName,
      photoURL: user.photoURL,
      avatarColor: user.avatarColor,
      status: user.status,
      lastSeen: serverTimestamp(),
      isTyping: user.isTyping,
      typingUpdatedAt: serverTimestamp(),
      ...(user.fcmToken !== undefined ? { fcmToken: user.fcmToken } : {}),
    },
    { merge: true }
  );
}

export async function setUserStatus(uid: string, status: UserStatus): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const users = readDemoUsers();
    const next = users.map((u) =>
      u.uid === uid ? { ...u, status, lastSeen: Date.now() } : u
    );
    writeDemoUsers(next);
    return;
  }

  await updateDoc(doc(db, 'users', uid), {
    status,
    lastSeen: serverTimestamp(),
  });
}

export async function setTypingState(uid: string, isTyping: boolean): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const users = readDemoUsers();
    const next = users.map((u) =>
      u.uid === uid ? { ...u, isTyping, typingUpdatedAt: Date.now() } : u
    );
    writeDemoUsers(next);
    return;
  }

  await updateDoc(doc(db, 'users', uid), {
    isTyping,
    typingUpdatedAt: serverTimestamp(),
  });
}

export function subscribeToUsers(callback: (users: ChatUser[]) => void): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    demoListeners.users.add(callback);
    callback(readDemoUsers());
    return () => {
      demoListeners.users.delete(callback);
    };
  }

  const q = query(collection(db, 'users'), orderBy('lastSeen', 'desc'), limit(100));
  return onSnapshot(q, (snap) => {
    const users: ChatUser[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid ?? d.id,
        displayName: data.displayName ?? 'Anonymous',
        photoURL: data.photoURL ?? null,
        avatarColor: data.avatarColor ?? 'bg-indigo-500',
        status: (data.status as UserStatus) ?? 'offline',
        lastSeen: tsToMillis(data.lastSeen),
        isTyping: Boolean(data.isTyping),
        typingUpdatedAt: tsToMillis(data.typingUpdatedAt),
        fcmToken: data.fcmToken ?? null,
      };
    });
    callback(users);
  });
}

export function subscribeToGlobalMessages(
  callback: (messages: ChatMessage[]) => void
): Unsubscribe {
  if (!isFirebaseConfigured || !db) {
    demoListeners.messages.add(callback);
    callback(readDemoMessages());
    return () => {
      demoListeners.messages.delete(callback);
    };
  }

  const q = query(
    collection(db, 'messages'),
    where('roomId', '==', 'global'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );

  return onSnapshot(q, (snap) => {
    const msgs: ChatMessage[] = snap.docs.map((d) => mapMessageDoc(d.id, d.data()));
    callback(msgs);
  });
}

const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

export async function uploadMediaFile(
  uid: string,
  file: Blob,
  ext: string
): Promise<string> {
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error('File is too large (max 10 MB).');
  }

  if (!isFirebaseConfigured || !storage) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read media file'));
      reader.readAsDataURL(file);
    });
  }

  const path = `chat-media/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

export interface SendMessageInput {
  user: ChatUser;
  type: MessageType;
  text: string;
  mediaURL?: string | null;
  mediaDurationSec?: number | null;
  replyTo?: ReplyReference | null;
}

export async function sendGlobalMessage(input: SendMessageInput): Promise<void> {
  const cleanText = input.text.trim().slice(0, 2000);

  if (!isFirebaseConfigured || !db) {
    const msgs = readDemoMessages();
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomId: 'global',
      uid: input.user.uid,
      authorName: input.user.displayName,
      authorAvatarColor: input.user.avatarColor,
      authorPhotoURL: input.user.photoURL,
      type: input.type,
      text: cleanText,
      mediaURL: input.mediaURL ?? null,
      mediaDurationSec: input.mediaDurationSec ?? null,
      replyTo: input.replyTo ?? null,
      reactions: {},
      createdAt: Date.now(),
    };
    writeDemoMessages([...msgs, newMsg]);
    return;
  }

  await addDoc(collection(db, 'messages'), {
    roomId: 'global',
    uid: input.user.uid,
    authorName: input.user.displayName,
    authorAvatarColor: input.user.avatarColor,
    authorPhotoURL: input.user.photoURL,
    type: input.type,
    text: cleanText,
    mediaURL: input.mediaURL ?? null,
    mediaDurationSec: input.mediaDurationSec ?? null,
    replyTo: input.replyTo ?? null,
    reactions: {},
    createdAt: serverTimestamp(),
  });
}

export async function toggleMessageReaction(
  messageId: string,
  emoji: string,
  uid: string
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const msgs = readDemoMessages();
    const next = msgs.map((m) => {
      if (m.id !== messageId) return m;
      const existing = m.reactions[emoji] ?? [];
      const hasReacted = existing.includes(uid);
      const updated = hasReacted
        ? existing.filter((id) => id !== uid)
        : [...existing, uid];
      const nextReactions = { ...m.reactions };
      if (updated.length === 0) delete nextReactions[emoji];
      else nextReactions[emoji] = updated;
      return { ...m, reactions: nextReactions };
    });
    writeDemoMessages(next);
    return;
  }

  const msgRef = doc(db, 'messages', messageId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(msgRef);
    if (!snap.exists()) return;
    const reactions = { ...(snap.data().reactions ?? {}) } as Record<string, string[]>;
    const current = reactions[emoji] ?? [];
    if (current.includes(uid)) {
      const filtered = current.filter((id) => id !== uid);
      if (filtered.length === 0) delete reactions[emoji];
      else reactions[emoji] = filtered;
    } else {
      reactions[emoji] = [...current, uid];
    }
    tx.update(msgRef, { reactions });
  });
}

/** Soft-delete: mark as deleted so the room stays consistent for everyone. */
export async function deleteOwnMessage(messageId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const msgs = readDemoMessages().map((m) =>
      m.id === messageId
        ? { ...m, deleted: true, text: '', mediaURL: null, reactions: {} }
        : m
    );
    writeDemoMessages(msgs);
    return;
  }

  await updateDoc(doc(db, 'messages', messageId), {
    deleted: true,
    text: '',
    mediaURL: null,
    reactions: {},
    editedAt: serverTimestamp(),
  });
}

export async function requestPushNotifications(uid: string): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;

  if (isFirebaseConfigured && db) {
    try {
      const messaging = await getMessagingInstance();
      const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
      if (messaging && vapidKey) {
        const reg = await navigator.serviceWorker?.register('/firebase-messaging-sw.js');
        const token = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration: reg,
        });
        if (token) {
          await updateDoc(doc(db, 'users', uid), { fcmToken: token });
        }
      }
    } catch {
      // Browser Notification API still works even if FCM VAPID key is not set
    }
  }
  return permission;
}
