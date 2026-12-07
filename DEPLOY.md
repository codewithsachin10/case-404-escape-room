# Deploying CASE #404: The Broken App Escape Room (Vercel + Supabase)

This setup runs **100% serverless for \$0**, scales cleanly for **100+ students** over campus Wi-Fi or mobile data, prevents client-side cheating via locked Postgres RPC functions, and automatically falls back to 5-second polling if Realtime ever hits the 200-connection free cap.

---

## Step 1: Set Up Supabase (2 Minutes)

1. Go to [supabase.com](https://supabase.com) and click **Start your project** (free tier).
2. Create a new project (choose the region closest to your campus).
3. In the left sidebar, open **SQL Editor → New query**.
4. Copy the entire contents of [`supabase/schema.sql`](./supabase/schema.sql), paste it in, and click **Run**.
   - This creates `event_config`, `event_secrets`, `teams`, `activities`, enables Row-Level Security, turns on Realtime, creates all cheat-proof RPC functions, and sets up the `leaderboard_export` view.
5. In **Project Settings → API** (or **Connect**), copy:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **`anon` public key** (safe for browser use; secrets live in `event_secrets` with zero public policies).

---

## Step 2: Test Locally with Supabase (Optional)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Paste your `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into `.env`.
3. Start the Vite frontend:
   ```bash
   npm run dev:client
   ```
4. Open `http://localhost:5173`. The navbar badge will show **`CLOUD LIVE`**.

---

## Step 3: Deploy to Vercel (1 Minute)

### Option A: GitHub Import (Recommended)
1. Push this repo to GitHub (make sure `.env` is **not** committed — `.gitignore` excludes it).
2. On [vercel.com](https://vercel.com), click **Add New → Project** and import your repo.
3. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase `anon` public key
   - `GEMINI_API_KEY` *(Optional)* = your Google AI Studio Gemini API key to enable live AI Vision CCTV monitoring inside `/admin` (`gemini-3.5-flash-lite`)
4. Click **Deploy** (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`).

### Option B: Vercel CLI
```bash
npx vercel
```
Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel dashboard (or via `npx vercel env add`) and run `npx vercel --prod`.

---

## Step 4: Event-Day Host Checklist

- **Change Default Passcodes (Recommended before the event)**:
  In Supabase **SQL Editor**, run:
  ```sql
  update public.event_secrets
  set admin_pin = 'YOUR_HOST_PIN', mentor_pin = 'YOUR_HINT_PIN'
  where id = 1;
  ```
  *(Defaults are `IEEE2026` for `/admin` and `HINT404` for Mentor Hints.)*
- **Rehearsal Before Doors Open**:
  Open `/admin`, click **Seed 6 Demo Squads** to test the projector on `/leaderboard`, then click **Wipe All Squads & Reset Event** before students arrive.
- **Wake Supabase Project**:
  If created >7 days before the event, open the Supabase dashboard once the morning of the event so it isn't paused.
- **Export Final CSV for IEEE Certificates**:
  In Supabase **Table Editor → `leaderboard_export`** (or SQL Editor `select * from public.leaderboard_export;`), click **Export → CSV**.
