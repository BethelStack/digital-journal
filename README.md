# Daybook *(working name)*

A calm, warm cream & sage **digital life journal** built with **Expo (React Native + TypeScript)** and **Supabase**.

- **Private Journal:** Strictly yours — text reflections, photos, videos, voice notes, moods, tags, and optional quotes/verses.
- **Shared Pages (no invite links):** Create a shared page with a handle + passcode, or open an existing one with friends' login credentials.
- **Custom Collections:** Optional shelves to organize your moments however you like.

## 1. Rename the App (whenever you decide)
1. Change `name` in `src/config/app.ts`
2. Change `name` and `slug` in `app.json`

## 2. Connect Supabase (Free Tier)
1. Go to [supabase.com](https://supabase.com) and create a new free project.
2. Open **SQL Editor** in your Supabase dashboard, paste the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates `profiles`, `shared_pages`, `shared_page_members`, `collections`, `moments`, `moment_media`, all Row-Level Security policies, and the private `journal-media` storage bucket.
3. Copy `.env.example` to `.env` and fill in:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   *(Find both in Supabase Dashboard → Project Settings → API.)*

## 3. Run on Your Android Phone
```bash
npx expo start -c
```
Install **Expo Go** from the Google Play Store on your Android phone and scan the QR code printed in your terminal.

> **Free-tier tip:** Supabase free projects include 1 GB of file storage — great for notes, photos, and short voice notes, while long HD videos fill it quickly. Free projects also pause after 7 days of inactivity (click **Resume** in Supabase to wake them up).
