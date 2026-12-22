# Daybook

A quiet, minimal digital journal for mobile built with **Expo (React Native + TypeScript)** and **Supabase**.

## Features

- **Private Journal** — Personal chronological timeline supporting text reflections, photos, videos, voice notes, moods, tags, and optional quotes or verses.
- **Shared Pages** — Separate shared spaces accessed via a handle and passcode, keeping personal entries isolated from group moments.
- **Collections** — Optional custom shelves to organize entries within either a private journal or a shared page.
- **Timeline Filters** — Filter entries by media type (Photos, Videos, Voice, Notes & Quotes) or collection.
- **Row-Level Security** — Database policies and private storage buckets ensure entries and media are only accessible to their owner or verified shared-page members.

## Tech Stack

- **Mobile:** Expo SDK 58, React Native, TypeScript
- **Media:** `expo-image-picker`, `expo-audio`, `expo-video`
- **Backend:** Supabase (Auth, Postgres with RLS, Storage)
- **Tooling:** ESLint (`eslint-config-expo`), TypeScript strict mode

## Project Structure

```text
├── App.tsx                       # Root layout and tab navigation
├── src/
│   ├── config/app.ts             # App name, tagline, and storage bucket config
│   ├── theme/colors.ts           # Design tokens (palette, spacing, mood options)
│   ├── types/models.ts           # Shared TypeScript interfaces
│   ├── context/AuthContext.tsx   # Auth session, profile, and active space state
│   ├── lib/
│   │   ├── supabase.ts           # Supabase client initialization
│   │   ├── api.ts                # Data access and media upload helpers
│   │   └── format.ts             # Date, duration, handle, and file helpers
│   ├── components/               # Reusable UI, media players, moment card, space switcher
│   └── screens/                  # Auth, Journal, Composer, Collections, Spaces
└── supabase/schema.sql           # Database tables, RLS policies, RPCs, and storage rules
```

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project
- [Expo Go](https://expo.dev/go) on Android or iOS (or an emulator/simulator)

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Run [`supabase/schema.sql`](./supabase/schema.sql) in the Supabase SQL Editor to create the tables, RLS policies, RPC functions, and private `journal-media` storage bucket.

3. Create a `.env` file from the template:
   ```bash
   cp .env.example .env
   ```
   Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to your project's API URL and publishable/anon key.

4. Start the development server:
   ```bash
   npx expo start -c
   ```

## Scripts

```bash
npm start           # Start Expo dev server
npm run android     # Start targeting Android
npm run ios         # Start targeting iOS
npm run web         # Start targeting web
npm run lint        # Run ESLint
npx tsc --noEmit    # Run TypeScript type check
```

## License

See [LICENSE](./LICENSE) for details.
