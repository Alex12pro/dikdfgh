# Distort Studio — Supabase + Vercel Starter

This project is a production-style static web app for Vercel with:

- Supabase email/password auth
- Supabase Google sign-in
- Cloud project saving in Supabase
- Production-ready dark UI
- Fast brush distortion editor
- Autosave and project dashboard

The landing copy only describes what the site is. Setup details stay in this README.

## Files

- `index.html` — main app shell
- `styles.css` — UI styling
- `app.js` — auth, cloud projects, and distortion engine
- `config.example.js` — example Supabase config
- `config.js` — fill this with your own Supabase values
- `supabase-schema.sql` — projects table and RLS policies
- `vercel.json` — Vercel config

## 1) Create a Supabase project

1. Go to your Supabase dashboard.
2. Create a new project.
3. Wait until the database is ready.

## 2) Create the database table

1. Open **SQL Editor** in Supabase.
2. Paste everything from `supabase-schema.sql`.
3. Run the SQL.

That creates the `projects` table and row-level security so users can only access their own rows.

## 3) Turn on Email auth

1. Open **Authentication** in Supabase.
2. Make sure **Email** is enabled.
3. If you want users to click a confirmation email before signing in, leave email confirmation on.
4. If you want faster testing, you can turn email confirmation off while building.

## 4) Turn on Google sign-in

1. Open **Authentication > Providers > Google**.
2. Enable the Google provider.
3. In Google Cloud Console, create OAuth credentials.
4. Add your Supabase callback URL from the provider screen into Google Cloud.
5. Add your Vercel production URL and local dev URL to allowed redirect/origin lists in Google Cloud.
6. Paste the Google client ID and secret into Supabase.

## 5) Add your Supabase keys to the app

1. Copy `config.example.js` to `config.js`.
2. In Supabase, open **Project Settings > API**.
3. Copy:
   - Project URL
   - anon/public key
4. Put them into `config.js`.

Example:

```js
window.SUPABASE_CONFIG = {
  url: "https://your-project-ref.supabase.co",
  anonKey: "your-anon-key"
};
```

## 6) Run locally

Because this app uses ES modules, open it with a local server instead of double-clicking the file.

### Option A: VS Code Live Server

1. Open the folder in VS Code.
2. Install **Live Server**.
3. Right-click `index.html`.
4. Click **Open with Live Server**.

### Option B: Python

```bash
python -m http.server 5500
```

Then open `http://localhost:5500`.

## 7) Deploy to Vercel

### Fastest way

1. Put this folder in a GitHub repo.
2. Import the repo into Vercel.
3. Deploy.

### Important

This starter reads Supabase config from `config.js`, which is easiest for getting started.
For a more locked-down production workflow on Vercel, you can replace `config.js` with a build step or environment-variable injection pattern later.

## 8) Add your production URL to Supabase

After Vercel gives you your production domain:

1. In Supabase open **Authentication > URL Configuration**.
2. Add your Vercel domain to:
   - Site URL
   - Redirect URLs

Recommended values:

- `https://your-site.vercel.app`
- `http://localhost:5500`

## 9) How the account system works

### Email/password

- Users sign up in the UI.
- Supabase creates the account.
- After sign-in, the browser keeps the session.
- Every saved project row stores the current user ID in `user_id`.
- Row-level security only allows the signed-in user to read or change rows where `auth.uid() = user_id`.

### Google sign-in

- Clicking **Google** starts Supabase OAuth.
- The user authenticates with Google.
- Supabase redirects back to your site.
- The saved session is restored in the browser.

## 10) How cloud projects work

Every project row stores:

- `id`
- `user_id`
- `name`
- `image_data_url`
- `original_data_url`
- `mask_data_url`
- `created_at`
- `updated_at`

The editor autosaves changes with `upsert()`.

## 11) Production notes

This starter stores edited images as data URLs inside the database row because it keeps setup simple.

That is good for a starter and small-to-medium edits, but for a larger production version you should move image files into **Supabase Storage** and keep only storage paths in the database.

## 12) Upgrade path

If you want a stronger setup later:

- move images into Supabase Storage
- add password reset
- add email templates
- add project thumbnails generated separately
- add profile table
- add team/project sharing
- add rate limiting on a server layer for heavy features

## 13) Troubleshooting

### “Add your Supabase URL and anon key to config.js”
You did not fill in `config.js` yet.

### Google login opens but comes back with an error
Usually one of these:
- callback URL missing in Google Cloud
- Vercel domain missing in Supabase URL config
- wrong Google client ID/secret in Supabase

### Sign up works but sign in does not
If email confirmation is enabled, the user may need to confirm the email first.

### Projects do not load
Usually one of these:
- SQL table not created
- RLS policies missing
- user not signed in
- wrong Supabase URL or anon key

## 14) Best next improvement

The next best improvement is converting `config.js` into environment-injected values during deployment so you never edit production keys directly inside source files.
