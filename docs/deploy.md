# Deploying Boli - the owner's checklist

Staging first (2026-11-29). Every command here is run by Niraj, from the repo root unless it says otherwise. Plan:
`plan/repo/launch/staging-deploy.md`.

## What runs where (staging)

| App | Worker | Address | Talks to |
|---|---|---|---|
| jobs | `boli-jobs-staging` | none (service binding only) | Neon, the model, R2 |
| admin | `boli-admin-staging` | https://boli-admin-staging.shunyatechofficial.workers.dev | Neon, jobs |
| main | `boli-main-staging` | https://boli-app.gurukulhq.com | Neon, jobs, the model, R2 |
| web | `boli-web-staging` | https://boli.gurukulhq.com | Neon (the contact form's one write), links to main |
| model | your Mac, `llama-server` | https://boli-llm.gurukulhq.com (chat) | - |
| embeddings | Cloudflare Workers AI, `@cf/baai/bge-m3` | Cloudflare's API (no tunnel) | - |

Database: staging = `ep-cold-violet` (shared with `.env.local`). Production = `ep-frosty-band`, untouched until a
production deploy. Cloudflare account: gurukul's (pinned in every wrangler file).

---

## 1. Log in to the right Cloudflare account

```bash
npx wrangler login
npx wrangler whoami          # must list gurukul's account (417cf3...)
```

## 2. R2 buckets (once)

Run from `apps/main` so wrangler picks the pinned account:

```bash
cd apps/main
npx wrangler r2 bucket create boli-files-staging --location apac
npx wrangler r2 bucket create boli-next-cache-staging --location apac
npx wrangler r2 bucket cors set boli-files-staging --file ../../deploy/r2-cors.staging.json
npx wrangler r2 bucket cors list boli-files-staging      # shows boli-app.gurukulhq.com + localhost:3100, GET/PUT/HEAD
cd ../..
```

- `boli-files-staging`: uploaded files (profile photos, Jawaf documents). The browser uploads straight into it with a
  signed URL, which is why it needs the CORS rule.
- `boli-next-cache-staging`: Next.js page cache for main, admin and web (web keeps its own prefix inside it).
- Production later: `boli-files` and `boli-next-cache` (same commands, a CORS file with the production origin).

## 3. R2 keys (the "other R2 things")

The app signs upload / download links itself, so it needs an S3-style key pair. `R2_ACCOUNT_ID` (the account id) and
`R2_BUCKET_NAME` (`boli-files-staging`) are already filled in. The two secrets:

1. Cloudflare dashboard -> **Storage & databases -> R2 -> Overview**.
2. **API Tokens -> Manage -> Create Account API token**.
3. Name `boli-files-staging`, permission **Object Read & Write**, **Apply to specific buckets only** ->
   `boli-files-staging`. TTL: forever.
4. **Create API Token**, then copy the **Access Key ID** and the **Secret Access Key** (the secret is shown once).
5. Paste each one at the prompt (sets main and jobs together, never in shell history):

```bash
pnpm env:set staging R2_ACCESS_KEY_ID
pnpm env:set staging R2_SECRET_ACCESS_KEY
pnpm env:check                 # "Still to fill in" no longer lists any .env
```

`R2_PUBLIC_URL` stays blank: every file is read through a signed link, nothing is public.

## 3b. Workers AI token (Jawaf embeddings)

Jawaf's embeddings run on Workers AI's bge-m3 (the same open model the Mac used). Billed on the Workers paid plan,
which includes 10,000 neurons a day (about 9 million tokens of bge-m3); past that $0.011 per 1,000 neurons.

1. Dashboard -> **My Profile -> API Tokens -> Create Token -> Create Custom Token**.
2. Name `boli-workers-ai-staging`; permission **Account -> Workers AI -> Read**; account: gurukul's. Create, copy.
3. `pnpm env:set staging CLOUDFLARE_AI_TOKEN` (sets main and jobs). `CLOUDFLARE_ACCOUNT_ID` is already filled in.
4. After the first deploy: re-index the staging bots once (Jawaf > a bot > Knowledge > Re-read), because the Mac's
   vectors came from a quantised copy of the model.

## 4. The model through a fixed tunnel (your Mac)

Once:

```bash
cloudflared tunnel login                          # pick gurukulhq.com in the browser
cloudflared tunnel create boli-mac                # prints the tunnel id and writes ~/.cloudflared/<id>.json
cloudflared tunnel route dns boli-mac boli-llm.gurukulhq.com
```

`~/.cloudflared/boli-mac.yml` (put the id from `create` in the path):

```yaml
tunnel: boli-mac
credentials-file: /Users/nirajjha/.cloudflared/<TUNNEL_ID>.json
ingress:
  - hostname: boli-llm.gurukulhq.com
    service: http://localhost:8080
  - service: http_status:404
```

Every time you want staging to have a model (two terminal tabs). The key is the one in `~/.config/boli/api_key`,
which is the same value as staging's `LLAMA_API_KEY` (checked), so nobody can use the servers without it:

```bash
LLAMA_API_KEY="$(cat ~/.config/boli/api_key)" llama-server -hf ggml-org/gemma-4-E4B-it-GGUF:Q4_0 --no-mmproj -c 16384 --port 8080 --jinja --reasoning auto
cloudflared tunnel --config ~/.cloudflared/boli-mac.yml run boli-mac
```

Check (expects 401 without the key, then a model list with it):

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://boli-llm.gurukulhq.com/v1/models
curl -s https://boli-llm.gurukulhq.com/v1/models -H "Authorization: Bearer $(cat ~/.config/boli/api_key)" | head -c 200; echo
```

The Mac asleep = Kura and Jawaf say the model is unavailable; everything else keeps working.

## 5. Google sign-in

Google Cloud Console -> **APIs & Services -> Credentials ->** the OAuth client that local uses ->

- Authorised JavaScript origins: add `https://boli-app.gurukulhq.com`
- Authorised redirect URIs: add `https://boli-app.gurukulhq.com/api/auth/callback/google`

## 6. Deploy

```bash
pnpm deploy:staging all --dry-run      # prints: jobs, admin, main, web
pnpm deploy:staging all
```

Order is automatic: jobs first (main and admin bind to it). The site has ONE deployment: `boli-web-staging` is the live
site (owner, 2026-12-21), so `pnpm deploy:prod web` (and `deploy:prod all`) skips it with a line saying to run
`pnpm deploy:staging web`. One app again later: `pnpm deploy:staging main`; only the
Next apps: `pnpm deploy:staging next`. If a deploy is killed half way and an env file looks missing: `pnpm env:restore`.

## 7. Domains (dashboard, by hand)

Workers & Pages -> the Worker -> **Settings -> Domains & Routes -> Add -> Custom domain**:

- `boli-main-staging` -> `boli-app.gurukulhq.com`
- `boli-web-staging` -> `boli.gurukulhq.com`

Admin keeps its workers.dev address. jobs has none (it is private on purpose).

## 8. Smoke test

1. https://boli.gurukulhq.com opens; "Start" goes to boli-app.gurukulhq.com.
2. Sign up / sign in on main (email and Google). Kura answers (the Mac stack from step 4 running).
3. Admin: sign in at the workers.dev address with the super admin; Users lists the new account.
4. Jawaf: create a bot from a website; the read finishes (that is a Workflow in boli-jobs) and a question gets an answer.
5. Profile photo upload works (R2 + CORS).
6. Add credits with the eSewa test account (staging is test mode).
7. Workers & Pages -> each Worker -> **Logs**: no errors.

---

## Later: production

`.env.production` already holds the production database. `deploy:prod all` deploys jobs, admin and main; the site stays
the one `boli-web-staging` Worker (bolihq.com attaches to it as a custom domain when the domain is ready). Before
`pnpm deploy:prod all`: new internal secrets
(`BETTER_AUTH_SECRET`, `APP_ENCRYPTION_KEY`, `CRON_SECRET`), the production addresses, the `boli-files` /
`boli-next-cache` buckets with their own R2 key, the schema created on the fresh database, a super admin seeded, and the
model on the monthly GPU instead of the Mac. That is its own plan.
