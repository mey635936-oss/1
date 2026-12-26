# Real Google Sign-In — Setup Guide

The Google button now uses a real Google OAuth 2.0 flow. Clicking it opens Google's
account chooser, and after approval the server verifies the Google account, saves the
user in the database, and sets an HTTP-only session cookie valid for 7 days.

Email/password sign-in is now real too: accounts are stored in the database with a
bcrypt password hash, and signing in requires an existing account + correct password.
Google accounts can sign in with the Google button once their email is in the database.

---

## 1. Create Google OAuth credentials

1. Open <https://console.cloud.google.com/> and create/select a project.
2. **APIs & Services → OAuth consent screen**
   - User type: **External**
   - App name: `Zorith Commerce`, add your support email
   - Scopes: `openid`, `email`, `profile`
   - While the app is in **Testing**, add your Gmail under **Test users** (otherwise
     Google blocks the login). Publish the app when ready for public users.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized JavaScript origins**
     - `http://localhost:3000`
     - `https://YOUR-DOMAIN.com`
   - **Authorized redirect URIs** (must match exactly)
     - `http://localhost:3000/api/auth/google/callback`
     - `https://YOUR-DOMAIN.com/api/auth/google/callback`
4. Copy the **Client ID** and **Client secret**.

> Use `http://localhost:3000` (not `127.0.0.1`) during local testing so the OAuth
> state cookie and redirect URI match what you registered.

## 2. Add them to `.env`

```env
GOOGLE_CLIENT_ID="xxxxx.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-xxxxx"
```

For the server, also set the public URL (used to build the callback URL):

```env
NEXT_PUBLIC_APP_URL="https://YOUR-DOMAIN.com"
```

`AUTH_SECRET` is already set to a random value. Keep it secret; changing it logs
everyone out.

## 3. Restart the app

```bash
# local
npm run dev

# server (pm2)
pm2 restart zorith
```

Then open `http://localhost:3000`, click **Google**, and choose your account.

## 4. What happens

- `GET /api/auth/google` → redirects to Google
- `GET /api/auth/google/callback` → verifies the code, upserts the user in Prisma,
  sets the `zorith_session` HTTP-only cookie, redirects to `/`
- `GET /api/auth/session` → returns the signed-in user
- `POST /api/auth/logout` → clears the session cookie
- `GET /api/auth/providers` → tells the UI whether Google is configured

## Notes / next steps

- Session cookie is `httpOnly`, `sameSite=lax`, and `secure` automatically on HTTPS.
- Without `GOOGLE_CLIENT_ID`/`SECRET`, the login page shows a clear setup message
  instead of a broken flow.
- **Before public launch:** protect the API routes with this session (currently they
  are still open), add per-user stores, and add rate limiting.
