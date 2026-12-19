# Going live on Cloudflare (free)

```
visitor ──▶ Cloudflare (servers in Indian cities) ──▶ static site built from GitHub
aeogeoengine ──POST /api/publish──▶ Cloudflare Pages Function
                                      └─ saves content/articles/<slug>.json to GitHub
                                           └─ Cloudflare rebuilds the site (~1 minute)
```

Cost: ₹0. Free plan limits are far above what this site needs
(500 builds a month, 100,000 webhook calls a day, unlimited visitors).

You need: a GitHub account, a Cloudflare account, and access to where you bought `seeratholidays.com`.

---

## 1. Put the code on GitHub

1. Sign up at **github.com** (free).
2. Top right **+** → **New repository**
   - Name: `seerat-holidays`
   - **Private**
   - Do not add a README, .gitignore or licence (the project has them).
3. Push the code with **GitHub Desktop** (desktop.github.com; it includes git, nothing else to install):
   1. Sign in with your GitHub account.
   2. **File → Add local repository** → choose the `seerat-holidays` folder.
   3. It says "This directory does not appear to be a Git repository" → click **create a repository** → Name `seerat-holidays` → **Create repository**.
   4. Click **Publish repository** → keep **Keep this code private** ticked → Publish.

   (If you publish this way, skip creating the empty repo in step 2 above; GitHub Desktop creates it.)
   `dist/` is ignored on purpose: Cloudflare builds it.

## 2. Create a GitHub token for the webhook

The webhook uses this token to save articles into the repo. It can only touch this one repo.

1. github.com → your photo → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**
2. Name: `seerat-holidays-webhook`. Expiration: **1 year** (set a calendar reminder to renew).
3. Repository access: **Only select repositories** → `seerat-holidays`
4. Permissions → Repository permissions → **Contents: Read and write**. Leave everything else as is.
5. **Generate** and copy the token (starts with `github_pat_`). You only see it once.

## 3. Add the domain to Cloudflare

1. Sign up at **dash.cloudflare.com** (free).
2. **Add a domain** → `seeratholidays.com` → **Free** plan.
3. Cloudflare shows **two nameservers** (like `ana.ns.cloudflare.com`).
4. seeratholidays.com is registered at **GoDaddy** and currently uses Wix nameservers. Before changing them, make sure the ImprovMX mail records (MX `mx1.improvmx.com` priority 10, `mx2.improvmx.com` priority 20, plus any SPF TXT record) exist in Cloudflare, or mail to @seeratholidays.com stops. Then GoDaddy → My Products → Domain → **Nameservers** → Change → enter the two Cloudflare nameservers.
5. Wait for the email "seeratholidays.com is now active on Cloudflare" (minutes to a few hours).

## 4. Create the Pages project

1. Cloudflare → **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git** → authorise GitHub → pick `seerat-holidays`.
2. Build settings:

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `node scripts/build.mjs` |
| Build output directory | `dist` |

3. **Environment variables** (add before the first deploy, as type **Secret** where noted):

| Name | Value | Type |
|---|---|---|
| `NODE_VERSION` | `20` | Plain text |
| `WEBHOOK_SECRET` | a long random string (see below) | **Secret** |
| `GITHUB_TOKEN` | the `github_pat_…` token from step 2 | **Secret** |
| `GITHUB_REPO` | `your-github-username/seerat-holidays` | Plain text |
| `GITHUB_BRANCH` | `main` | Plain text |

   Make a random secret in PowerShell:
   ```powershell
   -join ((48..57)+(97..122) | Get-Random -Count 48 | % {[char]$_})
   ```

4. **Save and Deploy**. The site appears at `seerat-holidays.pages.dev` within a minute or two.

If you add or change variables later: Settings → Variables and Secrets, then **Deployments → Retry deployment** so they take effect.

## 5. Connect the domain

1. Pages project → **Custom domains** → **Set up a custom domain** → `seeratholidays.com` → activate.
2. Repeat for `www.seeratholidays.com`.
3. Send www to the main address: Cloudflare → your domain → **Rules** → **Redirect Rules** → **Create rule** → template **"Redirect from WWW to root"** → deploy.

HTTPS certificates are issued automatically.

## 6. Let AI engines in (important)

Cloudflare blocks some AI crawlers by default on new domains. For AEO/GEO the site must be readable by them.

In Cloudflare → your domain:

| Where | Setting |
|---|---|
| **Security → Settings** (or **AI Crawl Control**) | "Block AI bots" → **Do not block** |
| Same page | "Manage your robots.txt" / "Instruct AI bot traffic with robots.txt" → **Off** (the site ships its own robots.txt that allows them) |
| **Security → Bots** | **Bot Fight Mode → Off** (it can challenge legitimate crawlers) |
| **Caching → Configuration** | **Crawler Hints → On** (tells Bing and other IndexNow engines about changes automatically) |

Check: open `https://seeratholidays.com/robots.txt`. It should start with
"# Search engines and AI assistants are welcome…" and contain no `Disallow` lines for GPTBot, ClaudeBot or PerplexityBot.

## 7. Test the webhook

In PowerShell (replace the secret):

```powershell
$h = @{ Authorization = "Bearer YOUR_WEBHOOK_SECRET" }
Invoke-RestMethod https://seeratholidays.com/api/health
Invoke-RestMethod https://seeratholidays.com/api/publish -Method Post -Headers $h -ContentType "application/json" -InFile scripts\sample-payload.json
```

Expected: `ok: True, action: published, live_in: about 1 minute`. A new commit appears in GitHub, Cloudflare starts a build,
and a minute later `https://seeratholidays.com/articles/test-shimla-or-manali/` is live.

Remove the test article:

```powershell
Invoke-RestMethod https://seeratholidays.com/api/publish/test-shimla-or-manali -Method Delete -Headers $h
```

## 8. Connect aeogeoengine

| Setting | Value |
|---|---|
| URL | `https://seeratholidays.com/api/publish` |
| Method | POST |
| Auth header | `Authorization: Bearer <WEBHOOK_SECRET>` (or `X-Webhook-Secret: <secret>`; HMAC `X-Signature: sha256=…` also works) |
| Content type | JSON |

Fields read (others ignored): `title`, `slug`, `description` / `meta_description` / `excerpt`, `content_html` or `content_markdown`,
`author`, `published_at`, `updated_at`, `cover_image`, `faq: [{question, answer}]`.
The article can be top level or wrapped as `{ "article": {...} }` / `{ "data": {...} }`.
An `event` containing `delete` or `unpublish` removes the article. Sending the same slug again updates it in place.

Responses: `201` published, `200` updated or deleted, `401` wrong secret, `422` missing title or content, `502` GitHub problem.

## 8b. Live Instagram feed (latest posts on the homepage)

The homepage section "Latest on Instagram" fills itself from @seeratholidays's newest posts. It stays hidden until this is set up.

1. Instagram app → Settings → Account type: make sure @seeratholidays is a **Professional** (Business or Creator) account.
2. Sign up at **behold.so** (free) → **Add source** → **Connect Instagram** → log in as @seeratholidays.
3. **Create feed** → type **JSON** → keep the default 6 posts → copy the **feed URL** (`https://feeds.behold.so/…`).
   If Behold asks for allowed domains, add `seeratholidays.com` and `seerat-holidays.pages.dev` (or leave the list empty).
4. Cloudflare → Pages project `seerat-holidays` → **Settings → Variables and Secrets** → add
   `BEHOLD_FEED_URL` = the feed URL (plain text) → **Deployments → Retry deployment**.
5. Check: open `https://seeratholidays.com/api/instagram`. It should list posts. The homepage section appears within a few seconds of page load.

How it stays fresh and free: Behold refreshes the feed once a day (free plan). Our `/api/instagram` keeps a copy for 6 hours,
so Behold is asked about 4 times a day regardless of visitors (free plan limit: 1,200 a month). New posts therefore show up
within about a day. For faster updates or more than 6 posts, upgrade Behold; no code changes needed.

## 9. Tell search and AI engines the site exists

1. **Google Search Console**: add `seeratholidays.com` (Domain property; Cloudflare can add the DNS record for you), submit `https://seeratholidays.com/sitemap.xml`.
2. **Bing Webmaster Tools**: "Import from Google Search Console", submit the sitemap. Bing feeds ChatGPT search and Copilot.
3. Check these load: `/robots.txt`, `/llms.txt`, `/sitemap.xml`.
4. Paste the homepage into **validator.schema.org** and **search.google.com/test/rich-results**.

---

## Everyday work

- **Change the design or text:** edit files, commit, push (GitHub Desktop → Commit → Push). Cloudflare rebuilds automatically, and every article is regenerated with the new template.
- **Preview locally:** `npm run dev` → http://localhost:5173
- **See what was published:** the `content/articles/` folder in GitHub. Every publish and delete is a commit, so you have full history and can undo.
- **A broken article** is skipped in the build (the build log in Cloudflare says why); the rest of the site still deploys.
