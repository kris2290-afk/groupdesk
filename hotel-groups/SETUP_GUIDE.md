# GroupDesk — Deployment Guide
## Total time: ~20 minutes | Cost: €0/month

---

## STEP 1 — Create your Supabase project (5 min)

1. Go to https://supabase.com and click **Start your project**
2. Sign up with your Google or GitHub account (free)
3. Click **New project**
   - Name: `groupdesk` (or anything you like)
   - Database password: choose a strong password and **save it somewhere**
   - Region: **West EU (Ireland)** — closest to Greece
4. Click **Create new project** and wait ~2 minutes for it to spin up

---

## STEP 2 — Set up the database (3 min)

1. In your Supabase project, click **SQL Editor** in the left sidebar
2. Click **New query**
3. Open the file `supabase_schema.sql` from this folder
4. Copy the entire contents and paste into the SQL editor
5. Click **Run** (or press Ctrl+Enter)
6. You should see "Success. No rows returned" — that means it worked!

---

## STEP 3 — Get your API keys (2 min)

1. In Supabase, click **Project Settings** (gear icon, bottom left)
2. Click **API** in the settings menu
3. You need two values:
   - **Project URL** — looks like `https://abcdefgh.supabase.co`
   - **anon / public key** — a long string starting with `eyJ...`
4. Open the file `app.js` in this folder
5. At the very top, replace the placeholders:
   ```
   const SUPABASE_URL = 'YOUR_SUPABASE_URL';       ← paste your Project URL here
   const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';  ← paste your anon key here
   ```
6. Save the file

---

## STEP 4 — Enable email sign-up (1 min)

1. In Supabase, go to **Authentication** > **Providers**
2. Make sure **Email** is enabled (it is by default)
3. Go to **Authentication** > **Email Templates** if you want to customize the confirmation email

**Optional:** To skip email confirmation during testing:
- Go to **Authentication** > **Settings**
- Turn off **Enable email confirmations**
- (Turn it back on when you go live)

---

## STEP 5 — Deploy to Vercel (5 min)

1. Go to https://vercel.com and sign up (free) — use your Google account
2. Click **Add New** > **Project**
3. Choose **Deploy from your computer** or drag and drop the folder
   
   **Easiest method — drag and drop:**
   - Click **Deploy** on the Vercel dashboard
   - Drag the entire `hotel-groups` folder into the upload area
   - Click **Deploy**

   **Alternative — via GitHub (recommended for future updates):**
   - Upload the folder to a new GitHub repository
   - In Vercel, click **Import Git Repository**
   - Select your repository and click **Deploy**

4. After ~1 minute, Vercel gives you a free URL like:
   `https://groupdesk-yourname.vercel.app`

5. Share this URL with your team — that's it!

---

## STEP 6 — First login (2 min)

1. Open your Vercel URL
2. Click **Create agent account**
3. Fill in name, email, and password
4. If email confirmation is enabled, check your inbox and confirm
5. Sign in
6. Go to **Settings** and add your hotels
7. Go to **Pricelists** and upload your first pricelist CSV

---

## CSV Pricelist Format

Your CSV file should have these columns (first row = header, ignored):

```
Room Type, Date From, Date To, Price per room per night, Meal Plan
DBL Standard, 2026-06-01, 2026-08-31, 145, HB
DBL Sea View, 2026-06-01, 2026-08-31, 175, HB
SGL Standard, 2026-06-01, 2026-08-31, 95, HB
SUITE, 2026-06-01, 2026-08-31, 280, HB
DBL Standard, 2026-09-01, 2026-09-30, 120, HB
```

Dates must be in YYYY-MM-DD format.

---

## Adding new agents

Each team member:
1. Opens the app URL
2. Clicks **Create agent account**
3. Fills in their name, email, password
4. Confirms email (if enabled)
5. Signs in and starts working

All agents share the same data in real time.

---

## Custom domain (optional, ~€12/year)

If you want `groups.yourhotel.com` instead of the Vercel URL:
1. Buy a domain at Namecheap, GoDaddy, or Papaki (Greek registrar)
2. In Vercel, go to your project > **Settings** > **Domains**
3. Add your domain and follow the DNS instructions

---

## Need help?

If you get stuck at any step, just come back here and describe the error message you see. Everything can be fixed!
