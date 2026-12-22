export type UserStatus = 'online' | 'away' | 'offline';

export interface ChatUser {
  uid: string;
  displayName: string;
  photoURL: string | null;
  avatarColor: string;
  status: UserStatus;
  lastSeen: number; // epoch ms
  isTyping: boolean;
  typingUpdatedAt: number; // epoch ms
  fcmToken?: string | null;
}

export type MessageType = 'text' | 'image' | 'voice';

export interface ReplyReference {
  id: string;
  authorName: string;
  preview: string;
}

export interface ChatMessage {
  id: string;
  roomId: 'global';
  uid: string;
  authorName: string;
  authorAvatarColor: string;
  authorPhotoURL: string | null;
  type: MessageType;
  text: string;
  mediaURL?: string | null;
  mediaDurationSec?: number | null;
  replyTo?: ReplyReference | null;
  reactions: Record<string, string[]>;
  createdAt: number; // epoch ms
  editedAt?: number | null;
  deleted?: boolean;
}
