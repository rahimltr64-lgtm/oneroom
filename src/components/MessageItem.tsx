import { CornerUpLeft, Pause, Play, SmilePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types/chat';
import { formatDuration, formatTime, getInitials } from '../utils/avatar';

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '😂', '🚀', '👀'];

interface MessageItemProps {
  message: ChatMessage;
  isOwn: boolean;
  currentUid: string;
  onReply: (message: ChatMessage) => void;
  onToggleReaction: (messageId: string, emoji: string) => void;
  onDelete: (messageId: string) => void;
  onPreviewImage: (url: string) => void;
}

export function MessageItem({
  message,
  isOwn,
  currentUid,
  onReply,
  onToggleReaction,
  onDelete,
  onPreviewImage,
}: MessageItemProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setProgress(audio.currentTime / audio.duration);
      }
    };
    const onEnded = () => {
      setPlaying(false);
      setProgress(0);
    };

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
    };
  }, [message.mediaURL]);

  function toggleAudio() {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play();
      setPlaying(true);
    }
  }

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([, uids]) => uids.length > 0
  );

  if (message.deleted) {
    return (
      <div
        className={`group flex gap-3 px-2 py-1.5 rounded-xl ${isOwn ? 'flex-row-reverse' : ''}`}
      >
        <div className="shrink-0 mt-0.5 opacity-40">
          <div
            className={`h-9 w-9 rounded-full ${message.authorAvatarColor} flex items-center justify-center text-xs font-bold text-white`}
          >
            {getInitials(message.authorName)}
          </div>
        </div>
        <div className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${isOwn ? 'items-end' : 'items-start'}`}>
          <div className={`flex items-baseline gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
            <span className="text-xs font-semibold text-slate-500">{message.authorName}</span>
            <span className="text-[11px] text-slate-600">{formatTime(message.createdAt)}</span>
          </div>
          <div className="rounded-2xl px-3.5 py-2.5 text-sm italic text-slate-500 border border-dashed border-slate-700/60 bg-slate-900/40">
            Message deleted
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group flex gap-3 px-2 py-1.5 rounded-xl hover:bg-slate-900/50 transition ${
        isOwn ? 'flex-row-reverse' : ''
      }`}
    >
      {/* Avatar */}
      <div className="shrink-0 mt-0.5">
        {message.authorPhotoURL ? (
          <img
            src={message.authorPhotoURL}
            alt=""
            className="h-9 w-9 rounded-full object-cover"
          />
        ) : (
          <div
            className={`h-9 w-9 rounded-full ${message.authorAvatarColor} flex items-center justify-center text-xs font-bold text-white shadow-sm`}
            aria-hidden
          >
            {getInitials(message.authorName)}
          </div>
        )}
      </div>

      {/* Content */}
      <div className={`flex flex-col max-w-[78%] sm:max-w-[68%] ${isOwn ? 'items-end' : 'items-start'}`}>
        <div className={`flex items-baseline gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
          <span className="text-xs font-semibold text-slate-200">{message.authorName}</span>
          <span className="text-[11px] text-slate-500">{formatTime(message.createdAt)}</span>
        </div>

        {/* Reply Reference */}
        {message.replyTo && (
          <div
            className={`mb-1.5 rounded-lg border-l-2 border-indigo-400 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-300 max-w-full ${
              isOwn ? 'text-right' : 'text-left'
            }`}
          >
            <span className="font-semibold text-indigo-300">{message.replyTo.authorName}: </span>
            <span className="text-slate-400 line-clamp-1">{message.replyTo.preview}</span>
          </div>
        )}

        {/* Bubble */}
        <div
          className={`relative rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${
            isOwn
              ? 'bg-indigo-600 text-white rounded-tr-xs'
              : 'bg-slate-800/90 text-slate-100 border border-slate-700/60 rounded-tl-xs'
          }`}
        >
          {message.type === 'image' && message.mediaURL && (
            <button
              type="button"
              onClick={() => onPreviewImage(message.mediaURL!)}
              className="block mb-1.5 overflow-hidden rounded-xl cursor-zoom-in"
              aria-label="Open image full screen"
            >
              <img
                src={message.mediaURL}
                alt="Shared attachment"
                className="max-h-64 w-auto rounded-xl object-cover hover:opacity-95 transition"
                loading="lazy"
              />
            </button>
          )}

          {message.type === 'voice' && message.mediaURL && (
            <div className="flex items-center gap-3 min-w-[180px] py-0.5">
              <button
                type="button"
                onClick={toggleAudio}
                className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                  isOwn ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300'
                }`}
                aria-label={playing ? 'Pause voice note' : 'Play voice note'}
              >
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <div className="flex-1">
                <div className="h-1.5 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${isOwn ? 'bg-white' : 'bg-indigo-400'}`}
                    style={{ width: `${Math.max(4, progress * 100)}%` }}
                  />
                </div>
                <span className="text-[11px] opacity-80 mt-1 block">
                  Voice note {message.mediaDurationSec ? `· ${formatDuration(message.mediaDurationSec)}` : ''}
                </span>
              </div>
              <audio ref={audioRef} src={message.mediaURL} preload="metadata" className="hidden" />
            </div>
          )}

          {message.text && (
            <p className="whitespace-pre-wrap break-words leading-relaxed">{message.text}</p>
          )}
        </div>

        {/* Reactions Row */}
        {reactionEntries.length > 0 && (
          <div className={`flex flex-wrap gap-1.5 mt-1.5 ${isOwn ? 'justify-end' : 'justify-start'}`}>
            {reactionEntries.map(([emoji, uids]) => {
              const reacted = uids.includes(currentUid);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onToggleReaction(message.id, emoji)}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs border transition cursor-pointer ${
                    reacted
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-slate-800/80 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                  }`}
                  aria-pressed={reacted}
                >
                  <span>{emoji}</span>
                  <span className="font-medium text-[11px]">{uids.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Hover / Tap Action Toolbar */}
        <div
          className={`relative flex items-center gap-1 mt-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition ${
            isOwn ? 'flex-row-reverse' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => setShowPicker((prev) => !prev)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            title="Add reaction"
            aria-label="Add reaction"
          >
            <SmilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onReply(message)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            title="Reply"
            aria-label="Reply"
          >
            <CornerUpLeft className="w-3.5 h-3.5" />
          </button>
          {isOwn && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
              title="Delete message"
              aria-label="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {showPicker && (
            <div
              className={`absolute bottom-7 z-20 flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900 px-2 py-1 shadow-xl ${
                isOwn ? 'right-0' : 'left-0'
              }`}
              role="listbox"
              aria-label="Emoji reactions"
            >
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onToggleReaction(message.id, emoji);
                    setShowPicker(false);
                  }}
                  className="hover:scale-125 transition text-sm px-1 cursor-pointer"
                  role="option"
                  aria-label={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
