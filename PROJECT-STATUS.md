# Seerat Holidays website: project status

_Last updated: 19 December 2026_

## Resume here
- Built locally 19 Dec 2026: home, about, privacy, 404, `/tours/` and 16 destination pages, article templates, webhook. 22 pages, SEO audit 0 errors.
  Checked at 1280px and 390px, trip form tested, webhook tested on a throwaway copy (verify, 401, AEOGEOEngine payload to `/guides/<slug>`).
- GitHub: private repo `palashjain71/seerat-holidays`, branch **`master`** (not main). Cloudflare: Seerat's own account (seeratholidays@gmail.com, id 06e1301eb8d4a4d89125cd8e2f50c3e0); Pages project `seerat-holidays`, test link **https://seerat-holidays.pages.dev** live 19 Dec 2026 (build `node scripts/build.mjs`, output `dist`; GITHUB_REPO, GITHUB_BRANCH=master, NODE_VERSION set). The old Wix site is still live at www.seeratholidays.com.
- Secrets saved and webhook verified 19 Dec 2026 (401 without the secret; 32 of 32 live checks). The GitHub token itself is proven only by the first real publish.
- Next: AEOGEOEngine connection → Seerat approves the test link → domain move.
- Watch: Cloudflare shows "disconnected from your Git account" although builds work. Confirm the next push deploys by itself.
- The first deployment (8aa4618d, made without build settings) was deleted 19 Dec 2026.
- Preview: launch config `seerat` (port 5178); run `node scripts/build.mjs` first.

## How this site differs from fitance
- Shared head, menu, footer and trip form live once in `templates/partials/` (`<!-- include:name -->`); `{{SITE_URL}}` is filled at build.
- Destinations: `content/destinations.json` (one entry = page, poster card, footer link, form option, sitemap, llms.txt). Home FAQ: `content/home-faq.json`.
- Artwork is original flat SVG from `scripts/art.mjs` (posters + horizon). A new destination needs a scene there with the same slug.
- `_redirects` sends old Wix addresses (/contact, /book-online, /book-a-room) to the new pages.
- No Google Tag Manager yet: Seerat needs its own container, never Fitance's.

## Facts used
| Fact | Value | Source |
|---|---|---|
| Phone | +91 87007 99360 | own website, Google, Justdial |
| Email | seeratholidays@gmail.com | own website |
| Address | Flat No 1, JG III, Shop No 1 A, Vikaspuri, Delhi 110018 | Google listing, confirmed by Palash 19 Dec 2026 |
| Services | packages, flights, trains, buses, hotels, cruises, car rental, transfers, MICE, events | own website, Instagram bio |
| Founders | "two True Travel lovers" | own website |
| Contact person | Shamsher | Google reviews (LinkedIn: Shamsher Singh, Proprietor, since Sep 2020; not on the site) |
| Rating | 5.0 from 25 reviews | Google Maps, 19 Dec 2026 |
| Reviews | 5 quoted, lightly trimmed | Google Maps |
| Destinations | own website list; Goa from Justdial; Singapore from a Google review | |
| Slogan | always keep smiling | logo |

Destination pages hold general travel information (seasons, days, sights), not business claims. Entry rules are deliberately vague: they change.

## Left out on purpose
- **Wix testimonials** (Scott Lowe, The Robertsons, Jody and Tom Larson): template text from "Urban Nomad Adventures", not customers.
- **Wix prices** (e.g. Kerala from Rs.12,999 and also Rs.16,999; Switzerland Rs.13,999): old and contradictory. Justdial shows others.
- **Wix photos**: unknown licence. **D Paul's** was used for structure only.
- The owner of this workspace (Palash Jain) has a review on the listing: not quoted.
- Schema has no hours or rating, and the site has no map link, until the Google listing is open again.

## Pending: need confirmation
1. **Google listing says "Permanently closed"** (Vikaspuri: Flat No 1, JG III, Shop No 1 A, 110018). Justdial shows it open at D94, 2nd Floor, Major Bhupinder Singh Nagar, 110018. **Confirmed running by Palash, 19 Dec 2026.** **Address confirmed: Vikaspuri.** Still needed: Google listing marked open again (same listing, keeps its 25 reviews) and the Justdial address corrected. Then add the map link, hours and rating to the site.
2. Is +91 87007 99360 the WhatsApp number? Use the second number 75035 14564 too?
3. Opening hours (Justdial: Mon to Sat 9 to 7, Sunday looks wrong).
4. Starting prices, if any should be shown.
5. Cancellation and payment terms (for a terms page), GST or tourism registration.
6. Is help during the trip really available at all hours? (Own site says round the clock; new site says "on call".)
7. Real trip photos and videos, with permission from the travellers.

## Domain
- seeratholidays.com: GoDaddy, expires 2 Feb 2027 (**renew**). Nameservers at Wix (ns6/ns7.wixdns.net).
- ⚠️ Email forwarding runs through ImprovMX (MX mx1/mx2.improvmx.com). Copy the MX and SPF records into Cloudflare **before** changing nameservers.
