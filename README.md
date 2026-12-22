# OneRoom — Global Chat Application

A real-time global chat room built with **React 19**, **TypeScript**, **Tailwind CSS 4**, and **Firebase** (Authentication, Cloud Firestore, Cloud Storage, and Cloud Messaging).

## Features

- **Single Global Room** — Real-time message stream shared across all connected users.
- **Presence & Typing** — Live `online` / `away` / `offline` status with visibility + heartbeat updates and typing indicators.
- **Rich Media** — Image attachments (lightbox preview, 10 MB limit) and in-browser voice notes with cancel + accurate playback progress.
- **Replies & Reactions** — Quote replies and live emoji reactions (`👍`, `❤️`, `🔥`, `😂`, `🚀`, `👀`).
- **Soft Delete** — Own messages can be removed and appear as “Message deleted” for everyone.
- **Push Notifications** — Browser Notification API + optional FCM service worker.
- **Local Demo Mode** — Works without Firebase credentials; switches to live Firebase once `.env.local` is set.
- **Smart Scroll** — Auto-scrolls only when you are already near the bottom of the feed.

## Quick Start

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173 — demo mode runs immediately.

## Connecting Firebase

1. Create a Firebase project and enable **Authentication** (Anonymous + Google), **Cloud Firestore**, and **Cloud Storage**.
2. Copy env template and fill credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Deploy security rules and indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```

## Scripts

| Command        | Description              |
|----------------|--------------------------|
| `npm run dev`  | Local development server |
| `npm run build`| Production build         |
| `npm run preview` | Preview production build |
| `npm run lint` | Run oxlint               |

## Project Structure

```
src/
  components/   AuthGate, ChatRoom, ChatComposer, MessageItem, PresenceSidebar
  contexts/     AuthContext (Firebase + demo auth, presence lifecycle)
  services/     chatService (Firestore / localStorage dual backend)
  lib/          firebase bootstrap
  types/        shared TypeScript models
  utils/        avatar colors, time helpers
```

## Security

Firestore and Storage rules enforce:
- Authenticated read of global messages and presence
- Users can only write their own profile and media under `chat-media/{uid}/`
- Messages created with own `uid`, empty reactions, and server timestamp
- Authors may soft-edit/delete; any user may toggle a single reaction key
- Media uploads capped at 10 MB (images + audio only)

## License

Private / personal project unless otherwise stated.
