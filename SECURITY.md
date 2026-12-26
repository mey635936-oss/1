# Zorith Commerce — Security Guide (simple version)

This app is now hardened for a small production store. No website can be 100%
hack-proof, but the most common attacks are blocked.

## What is already protected

| Area | Protection |
| --- | --- |
| Passwords | Stored as bcrypt hashes, never as plain text |
| Login sessions | Signed, httpOnly cookie (JavaScript cannot read it) |
| Dashboard APIs | Products, orders list, themes and AI SEO require a valid login |
| Password reset | Codes are only emailed, never returned by the API; rate-limited |
| Brute force | Login, signup, recovery and checkout are rate-limited |
| Order totals | Prices are read from the database, not trusted from the browser |
| Storefront API | Only public product fields; cost price is never exposed |
| Database file | Locked to your Windows account (no other local user can read it) |
| Secrets (`.env`) | Locked to your Windows account and excluded from git |
| Browser hardening | `nosniff`, `DENY` framing, referrer and permissions policies |
| Error messages | Internal error details are logged on the server, not shown to visitors |

A backup of the database was created in `prisma/backups/`.

## Before you put this on a real server

1. **Use HTTPS.** Put the app behind Caddy or Nginx with a free Let's Encrypt
   certificate. Never run a public store on plain `http://`.
2. **Do not expose port 3000 to the internet.** Only open ports **80** and
   **443** (and **22** for SSH). The app should listen on localhost and the
   proxy should forward to it.
3. **Set the real public URL** in `.env`:
   ```
   NEXT_PUBLIC_APP_URL="https://yourdomain.com"
   ```
   Add the same URL as an authorised origin + redirect URI in Google Cloud:
   `https://yourdomain.com/api/auth/google/callback`
4. **Keep `.env` private.** It contains the database path, `AUTH_SECRET`,
   Google client secret and email password. Never share it or commit it.
5. **Set up email (SMTP)** so password recovery works:
   ```
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="465"
   SMTP_USER="your@gmail.com"
   SMTP_PASS="your-app-password"
   ```
6. **Back up the database regularly.** Copy `prisma/dev.db` (for example with
   a daily scheduled task) to storage that only you can access.
7. **Keep the server updated** (Windows/Linux updates, `npm audit fix`).
8. **Use strong passwords** (12+ characters) and never reuse them.

## If you deploy on Linux

The Windows file lock does not apply there. Run:

```bash
chmod 600 .env prisma/dev.db
chown www-data:www-data .env prisma/dev.db   # or your app user
chmod 700 prisma/backups
```

## Still to do (next level)

- **Per-account data**: today every signed-in account sees the same demo store.
  The database already supports `Store.ownerId`; the APIs need to scope products
  and orders to the logged-in owner for true account separation.
- **Payments**: when you choose a provider (Stripe, etc.), use their hosted
  checkout. Never store card numbers in this database.
- **Admin firewall / SSH keys**: use SSH keys instead of passwords, and block
  unknown IPs on the admin port if possible.

If you want, the next step can be per-account stores so each user only sees
their own products and orders.
