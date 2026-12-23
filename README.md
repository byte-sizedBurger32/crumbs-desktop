# Crumbs

A Windows desktop app for tasks, notes, and screenshots. Plan work on a calendar, turn note passages into tasks, and keep a calendar widget or sticky note nearby. Data stays on your computer; no account or remote service is required.

Current source version: **2.1.1**. See the [changelog](CHANGELOG.md) and [release notes](docs/releases/README.md) for changes by version.

## Features

- Month and hourly week calendars, timed/all-day tasks, priorities, tags, search, and session undo.
- Weekly/monthly/single-date schedules with details, links, and date-specific edits or cancellations, shown beside tasks.
- Linked tasks and notes, including multiple precise passages attached to existing tasks that track edits.
- Note formatting, fonts, Markdown Preview, tables, checklists, and saved note zoom.
- Screenshot paste, inline images, resizing, drawing, highlights, and text annotations.
- Scrollable calendar widget with schedule and sticky-note creation, tray access, and **Alt+Space** quick capture.
- Light/dark themes, window pinning, and adjustable widget opacity.
- PAN, a pixel-art desktop assistant: reminders with snooze, a short morning brief, and a question when a task keeps slipping. Rule-based and fully local.
- Private items and sensitive fields that stay covered until clicked.
- Windows reminders, selectable female/male reminder voices, overdue follow-ups, and compact app/widget notification inboxes.
- Chosen due-day reminder times for all-day tasks, followed by a 9 AM next-morning check if incomplete.
- Media playback controls for supported browsers and music players, plus Windows system volume.
- Current local time defaults when adding a task time.
- Optional passphrase lock that encrypts tasks, notes, and screenshots.
- Local autosave, JSON backup/restore, and Markdown export.
- Select existing tags or type new ones, paste screenshots directly into notes, and create tasks from images.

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
