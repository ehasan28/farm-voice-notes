# 🎙️ খামার নোট → Notion (Bangla voice farm notes)

Tap one icon on your iPhone, speak in Bangla, and the note is **transcribed → routed to the
correct Notion page → prepended with today's date** automatically. When it isn't sure which
page you meant, it asks you to pick.

**Cost: $0/month** — Groq (Whisper) free tier + Gemini free tier + Vercel Hobby + Notion API.

```
iPhone Shortcut → POST audio → Vercel function
   1. Groq Whisper-large-v3   audio → Bangla text
   2. Gemini 2.5 Flash        text + page list → {entries:[{pageId,confidence,text}]}
   3. Notion API              prepend a dated entry to each page (asks you if unsure)
```

---

## 1. Get the three free keys

| Key | Where | Card? |
|-----|-------|-------|
| `GROQ_API_KEY` | https://console.groq.com → **API Keys** | No |
| `GEMINI_API_KEY` | https://aistudio.google.com/app/apikey | No |
| `NOTION_TOKEN` | https://www.notion.so/my-integrations → **New integration** → copy *Internal Integration Secret* | No |

Also pick a `FARM_SECRET` — any random string (e.g. from `openssl rand -hex 16`). The Shortcut
sends it so nobody else can post to your endpoint.

### Share your Notion pages with the integration
The integration starts with access to **nothing**. Open the **🧑🏻‍🌾 Farming** page in Notion →
top-right **•••** → **Connections** → **Connect to** → your integration. Sharing the parent
grants access to all child pages (দেশি মুরগি, ফাউমি মুরগি, কবুতর, লিচু, লেবু, কুল, ঘাস…).

> The page IDs are already filled in `lib/pages.ts`. To add a new page later, copy its ID from
> the page URL and add one entry there.

---

## 2. Deploy to Vercel

```bash
npm install
npx vercel            # log in + link (creates the project)
# add the env vars (or paste them in the Vercel dashboard → Settings → Environment Variables):
npx vercel env add GROQ_API_KEY
npx vercel env add GEMINI_API_KEY
npx vercel env add NOTION_TOKEN
npx vercel env add FARM_SECRET
npx vercel env add INBOX_PAGE_ID   # optional
npx vercel --prod     # deploy → gives you https://<app>.vercel.app
```

(Or push this repo to GitHub and **Import** it in the Vercel dashboard — same env vars.)

Health check: open `https://<app>.vercel.app/api/farm-note` in a browser — you should see
`{"ok":true,"pages":[…]}`.

---

## 3. Test before touching real pages

**A. Routing only (no audio, no writes)** — confirm Gemini picks the right pages:

```bash
URL=https://<app>.vercel.app ; S=<your FARM_SECRET>
curl -s $URL/api/route-test -H "x-farm-secret: $S" -H "content-type: application/json" \
  -d '{"transcript":"আজকে দেশি মুরগিরে কৃমির ওষুধ দিছি, আর একটা ফাউমি মোরগ জবাই করছি"}' | jq
```

Expect two entries: one → দেশি মুরগি পালন, one → ফাউমি মুরগি পালন.

**B. Full pipeline into the TEST page** — `lib/pages.ts` includes **ঘাস (Test)**. Record a short
clip that says "টেস্ট …", POST it (or use the Shortcut pointed at this), and confirm a dated entry
appears at the top of that page. Only after that, use the real pages.

```bash
curl -s $URL/api/farm-note -H "x-farm-secret: $S" \
  -F "audio=@/path/to/clip.m4a" | jq
```

---

## 4. Build the iPhone Shortcut

Open **Shortcuts** → **+** → name it **🎙️ খামার নোট**, then add these actions:

1. **Record Audio** — set *Finish Recording: On Tap* (tap once to start at the icon, tap Stop when done).
2. **Get Contents of URL**
   - URL `https://<app>.vercel.app/api/farm-note`, Method **POST**
   - Header: `x-farm-secret` = your `FARM_SECRET`
   - Request Body: **Form** → add field, type **File**, name `audio`, value = **Recorded Audio**
3. **Get Dictionary Value** → `status` (from *Contents of URL*) → and again → `message`.
4. **If** `status` **is** `needs_choice`:
   - **Get Dictionary Value** `pending` → **Get Item from List** (First Item) → **Get Dictionary Value** `text` → keep as *NoteText*.
   - **Choose from Menu** with items: `দেশি মুরগি পালন`, `ফাউমি মুরগি পালন`, `কবুতর পালন`, `লিচু চাষ`, `লেবু রক্ষণাবেক্ষণ`, `কুল চাষ`, `ঘাস (Test)`, `Inbox`.
   - **Dictionary** action mapping each name → its page ID (copy from `lib/pages.ts`).
   - **Get Dictionary Value** = the chosen menu name → gives *ChosenId*.
   - **Get Contents of URL**: POST `…/api/confirm`, header `x-farm-secret`, Request Body **JSON**:
     `{ "text": NoteText, "pageId": ChosenId }`. Then **Get Dictionary Value** `message` → overwrite *message*.
5. **Show Notification** → *message*.

Then **Share → Add to Home Screen** for the tap-to-record icon. Optional hands-free trigger:
**Settings → Accessibility → Touch → Back Tap → Double Tap →** this shortcut.

> v1 handles auto-saving every confident entry, and a manual pick for the *first* unsure one.
> Recordings are usually about one topic, so this covers nearly everything; multi-topic *unsure*
> notes can be re-recorded or extended later.

---

## How it works / tweaking

- **Pages & routing cues** — `lib/pages.ts`. Add pages or sharpen `description`/`aliases` here.
- **Transcription** — `lib/transcribe.ts`. `whisper-large-v3` (accurate) or `…-turbo` (faster);
  the `VOCAB_PROMPT` biases recognition toward your medicine/disease terms.
- **Routing** — `lib/route.ts` (Gemini, structured JSON). `CONFIDENCE_THRESHOLD` (auto-save cutoff)
  lives in `api/farm-note.ts`.
- **Notion writes** — `lib/notion.ts`. New entries are inserted right after the page's first
  `---` divider (top of the log), dated for **Asia/Dhaka**, continuing the running day-number and
  matching the page's Bangla/ASCII digit style.
- **Swap engines** — each step is isolated, so moving to a paid/private provider later is a one-file change.
