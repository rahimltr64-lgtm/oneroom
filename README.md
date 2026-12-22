# OneRoom — Global Chat Application

A real-time global chat room built with **React**, **TypeScript**, **Tailwind CSS**, and **Firebase** (Authentication, Cloud Firestore, Cloud Storage, and Cloud Messaging).

## Features

- **Single Global Room:** Real-time message stream shared across all connected users.
- **Presence & Typing Indicators:** Live `online` / `away` / `offline` status with automatic visibility & heartbeat updates and real-time typing indicators.
- **Rich Media:** Image attachments (with full-screen lightbox preview) and in-browser voice note recording & playback.
- **Replies & Reactions:** Threaded quote replies and live emoji reactions (`👍`, `❤️`, `🔥`, `😂`, `🚀`, `👀`).
- **Push Notifications:** Browser Notification API + Firebase Cloud Messaging service worker (`public/firebase-messaging-sw.js`).
- **Local Demo Mode:** Works out of the box without Firebase credentials so you can test the full UI locally, then seamlessly switches to live Firebase once `.env.local` is configured.

## Quick Start

```bash
npm install
npm run dev
```

## Connecting Firebase

1. Create a Firebase project and enable **Authentication** (Anonymous and/or Google), **Cloud Firestore**, and **Cloud Storage**.
2. Copy `.env.example` to `.env.local` and fill in your Firebase Web App credentials:
   ```bash
   cp .env.example .env.local
   ```
3. Deploy the included security rules and indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
