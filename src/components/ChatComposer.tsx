import { ImagePlus, Mic, Send, Square, X } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import type { ChatMessage } from '../types/chat';
import { formatDuration } from '../utils/avatar';

interface ChatComposerProps {
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  onTypingChange: (isTyping: boolean) => void;
  onSendText: (text: string) => Promise<void>;
  onSendImage: (file: File, caption: string) => Promise<void>;
  onSendVoice: (blob: Blob, durationSec: number) => Promise<void>;
}

export function ChatComposer({
  replyTo,
  onCancelReply,
  onTypingChange,
  onSendText,
  onSendImage,
  onSendVoice,
}: ChatComposerProps) {
  const [text, setText] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

  function handleTextChange(val: string) {
    setText(val);
    onTypingChange(val.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      onTypingChange(false);
    }, 3000);
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  }

  function clearImage() {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(null);
    setImagePreviewUrl(null);
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if (sending) return;
    if (!selectedImage && !text.trim()) return;

    setSending(true);
    onTypingChange(false);
    try {
      if (selectedImage) {
        await onSendImage(selectedImage, text);
        clearImage();
        setText('');
      } else {
        const msg = text;
        setText('');
        await onSendText(msg);
      }
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  }

  async function startRecording() {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        const elapsed = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setRecording(false);
        setRecordSeconds(0);
        if (blob.size > 0) {
          setSending(true);
          try {
            await onSendVoice(blob, elapsed);
          } finally {
            setSending(false);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recordStartRef.current = Date.now();
      setRecordSeconds(0);
      setRecording(true);
      recorder.start();

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setVoiceError('Microphone permission denied.');
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
  }

  return (
    <div className="border-t border-slate-800/80 bg-slate-900/90 backdrop-blur-xl p-3 sm:p-4">
      {replyTo && (
        <div className="mb-2.5 flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-indigo-300">Replying to {replyTo.authorName}: </span>
            <span className="text-slate-300 truncate">{replyTo.text || `[${replyTo.type}]`}</span>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="ml-2 p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Cancel reply"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {imagePreviewUrl && (
        <div className="mb-2.5 relative inline-block">
          <img
            src={imagePreviewUrl}
            alt="Preview"
            className="h-24 w-auto rounded-xl border border-slate-700 object-cover"
          />
          <button
            type="button"
            onClick={clearImage}
            className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-slate-800 border border-slate-600 flex items-center justify-center text-slate-200 hover:bg-rose-600 cursor-pointer"
            aria-label="Remove image"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {voiceError && (
        <p className="mb-2 text-xs text-rose-400">{voiceError}</p>
      )}

      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={recording || sending}
          className="h-10 w-10 shrink-0 rounded-xl border border-slate-700/80 bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition disabled:opacity-50 cursor-pointer"
          title="Attach image"
        >
          <ImagePlus className="w-4 h-4" />
        </button>

        {recording ? (
          <div className="flex-1 h-10 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
              <span className="text-xs font-medium text-rose-200">
                Recording voice note · {formatDuration(recordSeconds)}
              </span>
            </div>
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              Send
            </button>
          </div>
        ) : (
          <textarea
            rows={1}
            value={text}
            onChange={(e) => handleTextChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message OneRoom globally..."
            className="flex-1 max-h-32 min-h-[40px] resize-none rounded-xl border border-slate-700/80 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
          />
        )}

        {!recording && !text.trim() && !selectedImage ? (
          <button
            type="button"
            onClick={startRecording}
            disabled={sending}
            className="h-10 w-10 shrink-0 rounded-xl border border-slate-700/80 bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition disabled:opacity-50 cursor-pointer"
            title="Record voice note"
          >
            <Mic className="w-4 h-4" />
          </button>
        ) : !recording ? (
          <button
            type="submit"
            disabled={sending || (!text.trim() && !selectedImage)}
            className="h-10 px-4 shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white flex items-center justify-center gap-1.5 text-sm font-semibold transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        ) : null}
      </form>
    </div>
  );
}
