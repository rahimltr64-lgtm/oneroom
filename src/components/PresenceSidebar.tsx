import { Users, X } from 'lucide-react';
import type { ChatUser } from '../types/chat';
import { getInitials } from '../utils/avatar';

interface PresenceSidebarProps {
  users: ChatUser[];
  currentUid: string;
  open: boolean;
  onClose: () => void;
}

const STATUS_DOT: Record<ChatUser['status'], string> = {
  online: 'bg-emerald-400',
  away: 'bg-amber-400',
  offline: 'bg-slate-500',
};

export function PresenceSidebar({ users, currentUid, open, onClose }: PresenceSidebarProps) {
  const onlineCount = users.filter((u) => u.status === 'online').length;

  const sorted = [...users].sort((a, b) => {
    const order = { online: 0, away: 1, offline: 2 };
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    return b.lastSeen - a.lastSeen;
  });

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 w-72 border-l border-slate-800/80 bg-slate-900/95 backdrop-blur-xl flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="h-14 px-4 border-b border-slate-800/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-400" />
            <span className="text-sm font-semibold text-white">People</span>
            <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              {onlineCount} online
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 lg:hidden cursor-pointer"
            aria-label="Close people list"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {sorted.map((u) => {
            const isSelf = u.uid === currentUid;
            const isFreshTyping = u.isTyping && Date.now() - u.typingUpdatedAt < 8000;

            return (
              <div
                key={u.uid}
                className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-slate-800/50 transition"
              >
                <div className="relative shrink-0">
                  {u.photoURL ? (
                    <img
                      src={u.photoURL}
                      alt={u.displayName}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div
                      className={`h-9 w-9 rounded-full ${u.avatarColor} flex items-center justify-center text-xs font-bold text-white`}
                    >
                      {getInitials(u.displayName)}
                    </div>
                  )}
                  <span
                    className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-slate-900 ${STATUS_DOT[u.status]}`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {u.displayName}
                    </p>
                    {isSelf && (
                      <span className="text-[10px] font-medium text-indigo-300 bg-indigo-500/15 px-1.5 py-0.5 rounded">
                        you
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate">
                    {isFreshTyping ? (
                      <span className="text-indigo-400 font-medium">typing...</span>
                    ) : (
                      u.status
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}
