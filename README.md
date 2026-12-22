# Crumbs

A Windows desktop app for tasks, notes, and screenshots. Plan work on a calendar, turn note passages into tasks, and keep a calendar widget or sticky note nearby. Data stays on your computer; no account or remote service is required.

Current build: **2.0.1**. See the [changelog](CHANGELOG.md) and [release notes](docs/releases/README.md) for changes by version.

## Features

- Month and hourly week calendars, timed/all-day tasks, priorities, tags, search, and session undo.
- Weekly/monthly/single-date schedules with details, links, and date-specific edits or cancellations, shown beside tasks.
- Linked tasks and notes, including multiple precise passages attached to existing tasks that track edits.
- Note formatting, fonts, Markdown Preview, tables, checklists, and saved note zoom.
- Screenshot paste, inline images, resizing, drawing, highlights, and text annotations.
- Scrollable calendar widget with schedule and sticky-note creation, tray access, and **Alt+Space** quick capture.
- Light/dark themes, window pinning, and adjustable widget opacity.
- PAN, a pixel-art desktop assistant: reminders with snooze, a short morning brief, and a question when a task keeps slipping. Rule-based and fully local.
- Optional AI web search in a floating window, using your own free Gemini API key. Only the typed question is sent.
- Private items and sensitive fields that stay covered until clicked.
- Windows reminders, selectable female/male reminder voices, overdue follow-ups, and compact app/widget notification inboxes.
- Chosen due-day reminder times for all-day tasks, followed by a 9 AM next-morning check if incomplete.
- Media playback controls for supported browsers and music players, plus Windows system volume.
- Current local time defaults when adding a task time.
- Optional passphrase lock that encrypts tasks, notes, and screenshots.
- Local autosave, JSON backup/restore, and Markdown export.
- Select existing tags or type new ones, paste screenshots directly into notes, and create tasks from images.

## AI search (bring your own free key)

Crumbs can answer quick web questions in a small floating window. It uses Google's Gemini API (`gemini-2.5-flash-lite`) with Grounding with Google Search, so each answer comes with the web pages it is based on. It is for web searches only: one question, one short answer, no chat history, and no access to your Crumbs data.

Open it with the globe button in the top bar or **Ctrl+Alt+S** from anywhere (if another app already uses that shortcut, only the button works). Press **Esc** or **×** to close it.

### Get a free key

1. Open the search window and select **Get a free key**, or go to [Google AI Studio](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Create an API key. The free tier needs no billing account.
3. Copy the key, paste it into the search window, and select **Save**.

Select **Remove key** at the bottom of the search window to delete the key from this computer. You can also delete or replace it in Google AI Studio at any time.

### Free tier limits

The free tier of `gemini-2.5-flash-lite` has per-minute and per-day request limits, and searches with Google Search grounding have their own daily allowance. Google sets these limits and changes them from time to time; see [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) for the current numbers. When a limit is reached, Crumbs says so and search works again after the limit resets. A key from a project without billing turned on is never charged. If Google reports that the key has no free allowance for the model, the key's project may not be eligible for the free tier.

### What is stored and sent

- The key is stored only on this computer, encrypted with Windows data protection (Electron `safeStorage`) in `search-key.bin` in the Crumbs data folder. It is never written to logs or shown to the search page.
- Each search sends only the words you typed, with a fixed instruction to answer briefly, to `generativelanguage.googleapis.com`. Crumbs never sends tasks, notes, reminders, PAN data, or any other workspace data.
- Answers are not saved. Closing the window clears the answer.
- Google handles searches under the [Gemini API terms](https://ai.google.dev/gemini-api/terms). On the free tier, Google may use prompts and responses to improve its products, so do not search for anything private.
- Google's **Search Suggestions** chips appear below each grounded answer, as Google's terms require. Links in answers and suggestions open in your browser.

## Run or build

A packaged build runs from `Crumbs-win32-x64/Crumbs.exe`. Keep the whole folder together. It includes its runtime; using it does not require Node.js, a browser, a server, or an internet connection.

Build output is excluded from Git. Cloning this repository does not include an executable. For development, use Windows x64 with Node.js and npm:

```powershell
npm ci
npm start
```

```powershell
npm test
npm run package
```

The development environment has been validated with Node.js 24.16.0. Browser workflow tests require Microsoft Edge. Quit the packaged app before rebuilding it. Output goes to `dist/Crumbs-win32-x64/Crumbs.exe`.

After building, `./scripts/desktop-shortcut.ps1` creates the optional desktop shortcut. Closing the main window keeps Crumbs in the tray; use **... > Quit Crumbs** to exit. Reminders require the app to remain running.

## Documentation

| Document | Contents |
| --- | --- |
| [Changelog](CHANGELOG.md) | Changes grouped by release |
| [Release notes](docs/releases/README.md) | Scope, compatibility, and verification for each version |
| [User guide](docs/USER_GUIDE.md) | Tasks, calendars, notes, screenshots, and reminders |
| [Data and backups](docs/DATA_AND_BACKUPS.md) | Local files, export, restore, and limits |
| [Development](docs/DEVELOPMENT.md) | Setup, tests, and packaging |
| [Architecture](docs/ARCHITECTURE.md) | Modules, windows, and data flow |
| [Release process](docs/RELEASING.md) | Versioning, tags, and GitHub publication |
| [Contributing](CONTRIBUTING.md) | Issues and proposed changes |

The [original overview](TASK_TRACKER_OVERVIEW.md) records the brief. The [design review](review/DESIGN_REVIEW.md) preserves historical decisions and reversible implementation diffs; it is not the current usage guide.

## Current limits

Builds are unsigned unless you supply a [code-signing certificate](docs/RELEASING.md#signing). The distribution is a Windows x64 app folder, without an installer or auto-updater. Packaged builds enable Windows sign-in startup on first launch; this can be disabled in Quick access settings. Tasks use local times and must start and end on the same day. Schedules can repeat weekly or monthly, or occur once; individual tasks do not recur. There is no cloud sync. Encryption is off until you set a passphrase. Crumbs keeps one local copy of the workspace from the last successful start, which does not replace an exported backup. JSON is the supported restore format.

Windows controls notification banners and sounds. See [notification troubleshooting](docs/USER_GUIDE.md#task-reminders) if a reminder appears only in Notification Center.
