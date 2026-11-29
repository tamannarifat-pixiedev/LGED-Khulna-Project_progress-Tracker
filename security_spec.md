# Security Specification — LGED Khulna Progress Tracker

> The data layer is a **shared Google Sheet**. Firebase (Firestore + Auth) has
> been removed from this project, so there are no Firestore rules to configure
> and no `ownerId` ownership traps. Access control is enforced by Google
> itself, through a **Google Apps Script bridge** that runs as the owner of
> the sheet.

## 1. Access Model

1. **No application-side database**: the app stores no server-side copy of the
   data. Everything lives in the Google Sheet.
2. **No Google sign-in**: there is no login screen, no Google OAuth, no
   Firebase Auth and no per-person password. A user opens the app, types the
   **office key** and their name once, and is in.
3. **The office key guards everything**: the Apps Script bridge checks the key
   on *every* action - `read`, `upsert`, `delete` and `seed` alike - and on the
   `doGet` entry point too. A request without the correct key reads nothing
   and writes nothing. The public web link on its own therefore reveals no
   data at all, not even a read-only view.
4. **The key is never in the client bundle**: it is entered by the user and
   kept in that browser's `localStorage`. It is deliberately *not* a
   `VITE_`-prefixed variable, because anything in the bundle can be read out
   of the browser's developer tools by anyone who opens the page.
5. **Key validation happens on the server**: the app sends the key with each
   request and the *script* decides. A wrong key is rejected there, and the
   app does not keep a key it could not open with.
6. **Least-privilege scopes**: the script's `appsscript.json` requests only
   `spreadsheets` and `script.external_request`. No Drive, no Gmail, no
   contacts.
7. **Key rotation without a redeploy**: the key in cell `B1` of the
   `_LGED_Settings` sheet tab takes precedence over the constant in the script,
   so the office can change it from the spreadsheet itself.
8. **The bridge URL is a second factor, not the lock**: the URL alone is
   useless, because the key is also required. Treat both as office-internal.
9. **Locking a shared computer**: the **Lock** button in the header removes
   the key from that browser.
10. **The sheet can stay private**: only people you explicitly share it with
    can open it in Google Sheets. The team does not need to be added as
    editors, because the bridge writes on their behalf.
11. **Per-device attribution**: the name of the person editing is stored on
    their own device (`localStorage`) and written onto every row they change,
    together with the time. It ends up in the sheet as the `updatedByName` and
    `updatedAt` columns, so the whole office can see who changed what - and
    the information is there even when the sheet is opened in Excel. No
    e-mail address or other PII is ever written into the sheet.
12. **No secrets in the client bundle**: the only configuration value that
    ships is the sheet id and the bridge URL - both of which are visible to
    whoever can open the app, and both of which are useless without the key.
13. **Local-only fallback**: if the bridge is not configured, the app shows the
    9 built-in LGED Khulna projects as sample data and clearly says that the
    changes are not being stored anywhere. While the tracker is locked, no
    project data is rendered at all.

## 2. What is *not* in the app any more

| Removed | Why it matters |
|---|---|
| Firestore + `firestore.rules` | No database rules to keep in sync; no `ownerId` immutability trap that used to block edits with "You do not have permission for this action." |
| Firebase Auth (Email/Password + Google) | No account to manage, no shared passcode to leak |
| Google OAuth (GIS + `spreadsheets` scope) | No consent popup, no "Authorized JavaScript origins" to keep in sync, no expiring token |
| Google Sheets API key | It could only ever read; now the app does not use the Sheets API directly at all |
| Firebase project configuration | `firebase-applet-config.json`, `firebase-blueprint.json` and `firestore.rules` are deleted from the repository |
| `@google/genai` (the Gemini SDK) | The AI now runs on a **CrewAI crew** that is model agnostic, so no vendor is baked in |
| Gemini-specific config (`GEMINI_API_KEY`) | Replaced by `OLLAMA_BASE_URL` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` — pick one, or none |

## 3. The AI layer

1. **CrewAI crew, not a single prompt**: a Researcher agent chooses the
   retrieval filters, an Analyst agent audits the matched rows, and a Writer
   agent produces the answer and the PDF title.
2. **The model never invents the numbers**: the researcher only decides *what*
   to pull. The server then filters the real sheet rows deterministically, and
   the analyst only ever sees those rows.
3. **Provider agnostic**: no vendor is hard-coded. `ai/llm.ts` resolves Ollama,
   any OpenAI-compatible endpoint, OpenAI or Anthropic from the environment.
   A local Ollama is probed automatically when nothing is configured.
4. **Least-privilege keys**: the model key is a server-side secret. It is never
   inlined into the client bundle (`VITE_` prefixed variables only carry the
   sheet id and the bridge URL).
5. **No key in the browser for voice**: the microphone and the spoken answer
   use the browser's own speech engine. A server-side speech model is optional
   and is only used when the office configures one.
6. **PDFs are parsed locally**: the file is opened on the server and its text
   extracted, so no document is uploaded to a third-party model endpoint. A
   scanned PDF is refused with a clear message.
7. **The model can never write to the sheet**: it only reads the rows the
   server hands it.

## 4. Deployment Checklist

- [ ] `apps-script/Code.gs` pasted into the sheet's Apps Script project
- [ ] Deployed as **Web app**, *Execute as:* **Me**, *Who has access:* **Anyone**
- [ ] `SHARED_SECRET` set to a strong random value in `apps-script/Code.gs`
- [ ] The office key shared with the team **privately** (not with the web link)
- [ ] `VITE_APPS_SCRIPT_URL` set at build time so every device uses the same
      bridge
- [ ] `VITE_SHEET_ID` set at build time so every device opens the same sheet
- [ ] The sheet shared as **Anyone with the link → Viewer** if XEN Sir should
      be able to open the raw Excel file
- [ ] One AI provider set in the Secrets panel (`OPENAI_API_KEY`,
      `ANTHROPIC_API_KEY`, …) — **or** Ollama running on the same machine.
      The voice features need none of them.

