# OrbChat — Vercel version

Chat app ka Vercel-ready version: static UI (`public/`) + serverless API routes (`api/`) jo tumhare CLIProxyAPI ko proxy karte hain. Key sirf Vercel env vars me rehti hai, browser ko kabhi nahi milti.

## Deploy (5 minute)

1. Is folder ko GitHub repo me push karo (ya `npx vercel` CLI se deploy karo).
2. Vercel par **Add New → Project** → repo import karo. Framework preset: **Other**. Koi build command nahi chahiye.
3. **Settings → Environment Variables** me ye dalo:
   - `CLI_PROXY_BASE_URL` = tumhare CLIProxyAPI ka public URL, `/v1` ke saath (jaise `https://api.bhartidiary.cv/v1`)
   - `CLI_PROXY_API_KEY` = nayi rotated key
   - `PUBLIC_MODE` = `1`
   - `MAX_TOKENS_CAP` = `2048`
4. Deploy karo. `https://<project>.vercel.app/api/health` khol kar check karo — `keyConfigured: true` aana chahiye.
5. **Settings → Domains** me `chat.bhartidiary.cv` add karo. Vercel jo CNAME value de (aam taur par `cname.vercel-dns.com`), wo DNS me dalna hoga — Muse ko bolo, Ola.cv DNS me record dal dega.

## Upstream (CLIProxyAPI) kahan chalega?

Vercel sirf chat ki screen aur API layer host karta hai. Asli jawab CLIProxyAPI se aata hai, to use internet se reachable hona chahiye:

- **PC par (abhi ka setup):** PC par CLIProxyAPI + `cloudflared` named tunnel chalao, tunnel ka hostname `CLI_PROXY_BASE_URL` me dalo. PC band = jawab band (page khulega, chat fail hogi). Quick Tunnel sirf test ke liye hai — URL badalta hai aur kabhi Cloudflare edge block (403) aa sakta hai.
- **VPS par (24×7):** CLIProxyAPI ko chhote VPS par le jao, phir sab kuch hamesha online rahega.

## Limits jo dhyaan rakhna

- Vercel Hobby (free) par function 300 second tak chal sakta hai (Fluid compute) — streaming chat ke liye kaafi hai. Request body limit 4.5 MB hai; UI attachments 2 MB par capped hain.
- Rate limit/concurrency guards har instance ki memory me hain, isliye Vercel par ye approximate hain. Pakki limit chahiye to Upstash Redis (free tier) jodna hoga.
- Hobby plan non-commercial fair-use ke liye hai. Public traffic badhe to Pro plan lag sakta hai.
- Public traffic tumhare CLIProxyAPI accounts ki quota kharch karegi. Subscription-OAuth providers par ToS/suspension risk rehta hai — stable public launch ke liye API-key providers (Gemini API key, OpenRouter) behtar hain.

## Local test

```bash
npx vercel dev
```

Env vars ke liye `.env.example` ko `.env.local` bana kar values dalo.

## v3 — Glassmorphism redesign (2026-12-04)

- Glassmorphism UI: frosted glass panels, animated gradient-mesh background, glass sidebar/composer/bubbles/modals, dark + light themes.
- Fully responsive (mobile drawer, stacked compare columns, safe-area composer).
- Backend state machine: ready / setup-pending / token-required / unreachable, each with Hinglish banner + retry — UI never sticks on loading.
- Export (JSON, all chats) + MD export; Import round-trips the JSON export.
- Settings: optional Backend URL override + access token (localStorage only).
