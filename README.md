<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# LGED Khulna Progress Tracker

Project-wise infrastructure progress reporting, financial tracking, and scheme
management workspace for LGED Khulna. React 19 + Vite 8 + Express + Google Sheets.

**The shared Google Sheet is the database, and nobody has to sign in with Google.**

- No Google account, no OAuth popup, no password to remember per person.
- Every edit is written straight back into the Google Sheet, automatically.
- The app also refreshes itself every 45 seconds, so the team always sees the
  latest numbers.

## How is it kept private then? The office key

The **web link alone does nothing**. The tracker is protected by a shared
**office key** that the Apps Script bridge checks on every single request -
reading and writing alike.

```
browser  --POST (office key)-->  Apps Script web app  --writes-->  Google Sheet
                                   ^ rejects anything without the key
```

- Each team member types the key **once** on their own device; it is
  remembered there and never asked again.
- The key is **not** part of the app bundle, so nobody can read it out of the
  browser's developer tools. Share it privately (WhatsApp / e-mail).
- The **Lock** button in the header forgets the key on a shared computer.
- Changing the key: put the new one in cell `B1` of a sheet tab named
  `_LGED_Settings` - no redeploy needed.

## Who updated what

Every change is attributed to the person who made it:

- The **name** each person enters when unlocking is written onto the row they
  changed, so the table shows *"Updated by Md. Rahim · 29 Nov"* and the office
  can always see who touched which scheme.
- The same two columns (`updatedByName`, `updatedAt`) are written into the
  Google Sheet itself, so the information is there even when the spreadsheet is
  opened in Excel.

## How can it write to the sheet without a login?

Google's Sheets API only writes with a signed-in user, so this project uses a
small **Google Apps Script bridge** that is bound to the sheet:

```
browser  --POST-->  Apps Script web app  --writes-->  Google Sheet
```

The script runs **as the owner of the sheet**, so the browser can read and
write it on the team's behalf. The web app URL is the only configuration
needed — no OAuth client, no API key, no Firebase.

## One-Time Setup (5 minutes, once)

### 1. Deploy the bridge script

1. Open the Google Sheet → **Extensions → Apps Script**
2. Delete everything in `Code.gs` and paste the contents of
   [`apps-script/Code.gs`](apps-script/Code.gs) from this repository
3. **Deploy → New deployment → Web app**
   - *Execute as:* **Me** (the sheet owner)
   - *Who has access:* **Anyone** ← not "Anyone with Google account"
4. Copy the **Web app URL** (it ends with `/exec`)

### 2. Give the app that URL

Either paste it into the app under **Google Sheet DB → Apps Script web app
URL** (stored in that browser only — best while testing), or bake it into the
build:

```bash
# .env
VITE_APPS_SCRIPT_URL="https://script.google.com/macros/s/AKfycb.../exec"
```

### 3. Share the office key with the team

The key lives in `apps-script/Code.gs` (`var SHARED_SECRET = '...'`). Send it
to the office team privately (WhatsApp / e-mail) — **not** together with the
public web link.

Each member opens the app, types the key and their name once, and is in. To
change the key later, put the new value in cell `B1` of a sheet tab named
`_LGED_Settings` — no redeploy needed.

### 4. Share the sheet with the team (optional)

The bridge runs as the owner, so the team does **not** need edit rights. But
sharing the sheet as *"Anyone with the link → Viewer"* lets XEN Sir open the
raw Excel file directly to check the numbers.

### Updating the script later

The office key lives in `apps-script/Code.gs` (`var SHARED_SECRET = '...'`).
Apps Script keeps a **snapshot** of the code in each deployment, so changing
the file locally does nothing until the deployment is refreshed:

1. Paste the new `Code.gs` into the Apps Script editor.
2. **Deploy → Manage deployments →** the deployment → **✏️ Edit**
3. *Version:* **New version** → **Deploy**

> Tip: to change the key **without** redeploying, put the new key into cell
> `B1` of a sheet tab named `_LGED_Settings` — that value wins over the
> constant in the script. Delete the tab to fall back to the constant.

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (optional — only the
   Tuk-Tuk AI assistant needs it)
3. Run the app: `npm run dev` → http://localhost:3000

On the very first load the app fills the empty sheet with the 9 default LGED
Khulna projects (728 schemes), so the sheet is ready to use immediately.

## Tuk-Tuk AI (CrewAI)

Tuk-Tuk is powered by a **CrewAI crew** with three agents:

| Agent | Job |
|---|---|
| **Project Data Researcher** | Turns the question into precise retrieval filters (project, upazila, status, keyword) and decides whether a PDF report is wanted |
| **Senior Infrastructure Analyst** | Audits the matched scheme rows and writes the executive summary, findings and risks |
| **Tuk-Tuk Assistant Writer** | Writes the answer you read and titles the PDF report |

The numbers are **never** generated by the model — the researcher only chooses
*what* to pull, and the server filters the real sheet data before the analyst
sees it.

The crew is **model agnostic**. Pick whatever the office has:

| Env | Provider |
|---|---|
| `OLLAMA_BASE_URL` | Ollama — **free, local, no API key** (recommended) |
| `OPENAI_BASE_URL` + `OPENAI_API_KEY` | Any OpenAI-compatible service (OpenRouter, Groq, DeepSeek, a local vLLM…) |
| `OPENAI_API_KEY` | OpenAI |
| `ANTHROPIC_API_KEY` | Anthropic Claude |

### Setting it up with Ollama (free, no key)

```bash
# 1. Install Ollama from https://ollama.com
# 2. Download a model
ollama pull llama3.1
# 3. Put this in .env
OLLAMA_BASE_URL="http://localhost:11434/v1"
```

If nothing is configured, the server automatically looks for a local Ollama
before it gives up, so a fresh install "just works" once Ollama is running.

### Voice works with **no key at all**

- **Speaking a question** uses the browser's own microphone (`SpeechRecognition`).
- **Hearing the answer** uses the browser's own voice (`speechSynthesis`).

Both are built into Chrome/Edge, are free, and understand Bengali, Banglish and
English. A server-side speech model (Whisper / OpenAI TTS) is used instead
whenever one is configured — the app prefers it and falls back to the browser
automatically.

### PDF import

PDF progress reports are opened **on the server** and their text is extracted
locally, then handed to the crew's model. A scanned PDF (no selectable text) is
reported with a clear message instead of importing nothing.


| | |
|---|---|
| Sign-in | **None.** No Google login, no account — just the office key |
| Editing | Everybody with the key can edit; the sheet permissions are handled by the bridge |
| Saving | Automatic — every change is written to the sheet right away |
| Identity | Each person types their name when unlocking; it is written next to every change so the team can see who changed a row |
| Syncing | The app re-reads the sheet every 45 seconds and has a manual refresh button |
| Locking | The **Lock** button forgets the key on a shared computer |
| Offline | Changes stay in the browser and are reported if the sheet could not be reached |

### Sheet layout

| Tab | Content |
|---|---|
| `_LGED_Projects_Meta` | Index: one row per project (code, name, currency, fund ledger, tab name, editor) |
| `_LGED_Settings` | Optional: the office key in cell `B1` (change the key without redeploying) |
| `03. VRRP`, `04. KDRIDP`, … | One tab per project, one row per scheme (last two columns: who updated it, and when) |

Saving a project rewrites **only that project's tab**, so an edit never
rewrites the whole database.

## Testing the bridge without deploying it

Two helpers are included so the script can be verified locally:

```bash
node apps-script/mock-test.mjs          # unit-tests the script logic (36 checks)
node apps-script/mock-bridge-server.mjs 8787   # serves the script like a web app
```

Point `VITE_APPS_SCRIPT_URL` (or the in-app field) at `http://localhost:8787`
to develop against it.

## Security

See [security_spec.md](security_spec.md). Short version: there is no
application-side database. The data lives in a Google Sheet, and the bridge
script is the only door to it. **The office key is that door's lock** — it is
checked on every request, so the public web link on its own reveals nothing,
not even a read-only view.

## Deploying (AI Studio / Cloud Run)

The app runs on Cloud Run at a public URL. `APP_URL` is injected at runtime
from the AI Studio Secrets panel. `VITE_SHEET_ID` and `VITE_APPS_SCRIPT_URL`
are inlined at build time.

For the AI, add whichever provider the office uses to the Secrets panel
(`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, …). If you run Ollama on the same
machine, no secret is needed at all. **The voice features never need a key** —
they use the browser's own speech engine.

