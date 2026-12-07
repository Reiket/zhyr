# Deployment guide

Target setup:

- **Backend and database:** Railway. One Node service built from `backend/Dockerfile`, plus Railway's PostgreSQL.
- **Frontend:** Cloudflare Pages, built from the repository root with `npm run build` and published from `dist`.

Keep the backend at **one instance**. The background timer ends giveaways and posts results, and two copies would post the same results twice.

## 1. Put the code on GitHub

1. Create an empty private repository on GitHub, for example `zhyr`.
2. In `C:\it\zhyr`, run:

   ```powershell
   git add .
   git commit -m "Prepare deployment"
   git remote add origin https://github.com/<you>/zhyr.git
   git push -u origin main
   ```

Secrets stay out of Git: `.env` files are ignored in both the root and `backend/`.

## 2. Backend on Railway

1. Create a Railway account and choose **New Project → Deploy from GitHub repo**, then select the repository.
2. Open the service settings and set **Root Directory** to `backend`. Railway finds `backend/Dockerfile` automatically.
3. Add a database: **New → Database → PostgreSQL**.
4. Open the backend service's **Variables** and add the following. `${{Postgres.DATABASE_URL}}` links the database automatically.

| Variable | Value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
| `TELEGRAM_BOT_TOKEN` | the token from BotFather (copy from your local `backend/.env`) |
| `TELEGRAM_MINI_APP_LINK` | `https://t.me/zhyrhubnia_bot/<short name>` |
| `FRONTEND_URL` | the Cloudflare Pages address from step 3 (`https://<project>.pages.dev`) |
| `CORS_ORIGIN` | the same value as `FRONTEND_URL` |
| `TWITCH_CLIENT_ID` | from the Twitch developer console |
| `TWITCH_CLIENT_SECRET` | from the Twitch developer console |
| `TWITCH_REDIRECT_URI` | `https://<backend domain>/auth/twitch/callback` (see step 4) |
| `TOKEN_ENCRYPTION_KEY` | a new key, generated with `openssl rand -base64 32` |

`PORT` is set by Railway, so do not add it.

5. Under **Settings → Networking**, click **Generate Domain**. This gives the backend's public address, for example `https://zhyr-backend.up.railway.app`. Fill it into `TWITCH_REDIRECT_URI` above.
6. Under **Settings → Deploy**, set the number of replicas to **1**.
7. Open `https://<backend domain>/health`. It should return `{"ok":true}`.

Each deploy runs the database migrations first, so the database schema updates automatically.

## 3. Frontend on Cloudflare Pages

1. In the Cloudflare dashboard, choose **Workers & Pages → Create → Pages → Connect to Git**, then select the repository.
2. Use these build settings:

   - **Framework preset:** None
   - **Build command:** `npm install && npm run build`
   - **Build output directory:** `dist`

3. Under **Environment variables**, add `VITE_API_BASE_URL` with the backend address from step 2, for example `https://zhyr-backend.up.railway.app`.
4. Deploy. The app is at `https://<project>.pages.dev`. Copy this address into the backend's `FRONTEND_URL` and `CORS_ORIGIN`, then redeploy the backend.

`public/_redirects` is already in the repository, so reloading any page works.

## 4. Twitch

In the Twitch developer console, add `https://<backend domain>/auth/twitch/callback` as an OAuth redirect URL. Keep the local `http://localhost:3000/auth/twitch/callback` entry if you still develop locally.

## 5. Telegram

In BotFather, set the Mini App URL to `https://<project>.pages.dev`. Use `/newapp` or the bot's menu button settings. Opening the Mini App from the bot is the real test, since the sign-in data only exists inside Telegram.

## 6. Check before you use it

- `https://<backend domain>/health` returns `{"ok":true}`.
- Open the Mini App from Telegram. The header shows your account.
- Create a giveaway for a channel where you are an administrator. The bot must be an administrator there too.
- Publish it, then confirm the post appears in the channel with the "Брати участь" button.

## Notes

- **Local development** keeps working. `npm run dev` in both folders, plus the tunnels, is unchanged.
- **Backups:** Railway's PostgreSQL plan may include backups. Check the database's settings and enable them.
- **Logs:** Railway shows backend logs in the service's **Deployments** tab.
- **Costs:** Railway bills by usage, and Cloudflare Pages has a free tier. Check current pricing before you start.
