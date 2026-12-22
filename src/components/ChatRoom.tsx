import { Bell, BellOff, Globe, LogOut, Sparkles, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  deleteOwnMessage,
  requestPushNotifications,
  sendGlobalMessage,
  setTypingState,
  subscribeToGlobalMessages,
  subscribeToUsers,
  toggleMessageReaction,
  uploadMediaFile,
} from '../services/chatService';
import type { ChatMessage, ChatUser } from '../types/chat';
import { ChatComposer } from './ChatComposer';
import { MessageItem } from './MessageItem';
import { PresenceSidebar } from './PresenceSidebar';

export function ChatRoom() {
  const { user, signOut, isDemoMode } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [notifEnabled, setNotifEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const lastNotifiedIdRef = useRef<string | null>(null);

  const showError = useCallback((msg: string) => {
    setErrorBanner(msg);
    window.setTimeout(() => setErrorBanner(null), 4500);
  }, []);

  useEffect(() => {
    const unsubMsgs = subscribeToGlobalMessages((incoming) => {
      setMessages(incoming);

      const latest = incoming[incoming.length - 1];
      if (
        latest &&
        user &&
        latest.uid !== user.uid &&
        latest.id !== lastNotifiedIdRef.current &&
        document.visibilityState === 'hidden' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        !latest.deleted
      ) {
        lastNotifiedIdRef.current = latest.id;
        new Notification(`${latest.authorName} in OneRoom`, {
          body: latest.text || (latest.type === 'image' ? 'Sent an image' : 'Sent a voice note'),
          icon: '/favicon.svg',
        });
      }
    });

    const unsubUsers = subscribeToUsers(setUsers);
    return () => {
      unsubMsgs();
      unsubUsers();
    };
  }, [user?.uid]);

  // Smart auto-scroll: only when the user is already near the bottom
  useEffect(() => {
    if (stickToBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 120;
  };

  const typingUsers = useMemo(() => {
    if (!user) return [];
    const now = Date.now();
    return users.filter(
      (u) => u.uid !== user.uid && u.isTyping && now - u.typingUpdatedAt < 8000
    );
  }, [users, user]);

  const onlineCount = useMemo(
    () => users.filter((u) => u.status === 'online').length,
    [users]
  );

  if (!user) return null;

  async function handleEnableNotifications() {
    if (!user) return;
    const perm = await requestPushNotifications(user.uid);
    setNotifEnabled(perm === 'granted');
  }

  async function handleSendText(text: string) {
    if (!user) return;
    try {
      await sendGlobalMessage({
        user,
        type: 'text',
        text,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              authorName: replyTo.authorName,
              preview: replyTo.text || `[${replyTo.type}]`,
            }
          : null,
      });
      setReplyTo(null);
      stickToBottomRef.current = true;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to send message.');
    }
  }

  async function handleSendImage(file: File, caption: string) {
    if (!user) return;
    try {
      const ext = file.name.split('.').pop() || 'png';
      const url = await uploadMediaFile(user.uid, file, ext);
      await sendGlobalMessage({
        user,
        type: 'image',
        text: caption,
        mediaURL: url,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              authorName: replyTo.authorName,
              preview: replyTo.text || `[${replyTo.type}]`,
            }
          : null,
      });
      setReplyTo(null);
      stickToBottomRef.current = true;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to send image.');
    }
  }

  async function handleSendVoice(blob: Blob, durationSec: number) {
    if (!user) return;
    try {
      const url = await uploadMediaFile(user.uid, blob, 'webm');
      await sendGlobalMessage({
        user,
        type: 'voice',
        text: '',
        mediaURL: url,
        mediaDurationSec: durationSec,
        replyTo: replyTo
          ? {
              id: replyTo.id,
              authorName: replyTo.authorName,
              preview: replyTo.text || `[${replyTo.type}]`,
            }
          : null,
      });
      setReplyTo(null);
      stickToBottomRef.current = true;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to send voice note.');
    }
  }

  return (
    <div className="h-full flex flex-col bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="h-14 px-4 border-b border-slate-800/80 bg-slate-900/90 backdrop-blur-xl flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Globe className="w-5 h-5" aria-hidden />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white truncate">OneRoom</h1>
              {isDemoMode && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  <Sparkles className="w-2.5 h-2.5" aria-hidden />
                  Demo
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Global Room · {onlineCount} online
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleEnableNotifications}
            className={`p-2 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
              notifEnabled
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
            title={notifEnabled ? 'Notifications enabled' : 'Enable push notifications'}
            aria-label={notifEnabled ? 'Notifications enabled' : 'Enable push notifications'}
          >
            {notifEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            <span className="hidden md:inline">{notifEnabled ? 'Alerts On' : 'Alerts'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-300 lg:hidden flex items-center gap-1.5 text-xs cursor-pointer"
            title="Show people"
            aria-label="Show people"
          >
            <Users className="w-4 h-4" />
            <span>{onlineCount}</span>
          </button>

          <button
            type="button"
            onClick={() => void signOut()}
            className="p-2 rounded-xl border border-slate-800 bg-slate-900 hover:bg-rose-500/15 hover:border-rose-500/30 text-slate-300 hover:text-rose-300 transition cursor-pointer"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {errorBanner && (
        <div
          role="alert"
          className="mx-3 mt-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-center justify-between gap-2"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="p-1 rounded-md hover:bg-rose-500/20 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        <main className="flex-1 flex flex-col min-w-0">
          {/* Messages Feed */}
          <div
            ref={feedRef}
            onScroll={handleFeedScroll}
            className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-2"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 px-4">
                <Globe className="w-10 h-10 mb-3 text-slate-700" aria-hidden />
                <p className="text-sm font-medium text-slate-300">No messages yet</p>
                <p className="text-xs mt-1">Say hello to start the global conversation.</p>
              </div>
            ) : (
              messages.map((msg) => (
                <MessageItem
                  key={msg.id}
                  message={msg}
                  isOwn={msg.uid === user.uid}
                  currentUid={user.uid}
                  onReply={(m) => {
                    if (!m.deleted) setReplyTo(m);
                  }}
                  onToggleReaction={(id, emoji) => void toggleMessageReaction(id, emoji, user.uid)}
                  onDelete={(id) => void deleteOwnMessage(id).catch((err) => showError(err instanceof Error ? err.message : 'Delete failed'))}
                  onPreviewImage={setPreviewImage}
                />
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Typing Indicator */}
          {typingUsers.length > 0 && (
            <div className="px-5 py-1.5 text-xs text-indigo-300 flex items-center gap-2 bg-slate-950/80" aria-live="polite">
              <span className="flex gap-1" aria-hidden>
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-bounce" />
              </span>
              <span>
                {typingUsers.length === 1
                  ? `${typingUsers[0].displayName} is typing...`
                  : `${typingUsers.map((u) => u.displayName).slice(0, 2).join(', ')} are typing...`}
              </span>
            </div>
          )}

          {/* Composer */}
          <ChatComposer
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onTypingChange={(typing) => void setTypingState(user.uid, typing)}
            onSendText={handleSendText}
            onSendImage={handleSendImage}
            onSendVoice={handleSendVoice}
          />
        </main>

        {/* Presence Sidebar */}
        <PresenceSidebar
          users={users}
          currentUid={user.uid}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* Image Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-slate-900/80 text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close image preview"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewImage}
            alt="Full preview"
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
