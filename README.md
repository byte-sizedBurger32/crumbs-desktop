# Crumbs

A Windows desktop app for tasks, notes, and screenshots. Plan work on a calendar, turn note passages into tasks, and keep a calendar widget or sticky note nearby. Data stays on your computer; no account or remote service is required.

Current version: **2.1.1**.

## Download

Get the latest Windows x64 build from the [GitHub Releases page](https://github.com/byte-sizedBurger32/crumbs-desktop/releases). Extract the zip and run `Crumbs-win32-x64/Crumbs.exe`.

Builds are unsigned, so Windows SmartScreen shows "Windows protected your PC" on first launch. Choose **More info**, then **Run anyway**. Before running, compare the zip's SHA256 with the `.sha256` file attached to the release (`Get-FileHash Crumbs-*.zip`).

## Install, update, and uninstall

Crumbs is a portable app: there is no installer. Your tasks, notes, and settings live in `%APPDATA%\Crumbs`, separate from the app folder, so replacing or deleting the app folder does not touch your data.

**Install**

1. Download the latest `Crumbs-*-win-x64.zip` from [Releases](https://github.com/byte-sizedBurger32/crumbs-desktop/releases).
2. Extract it to a permanent location, for example `C:\Apps\Crumbs`, not your Downloads folder. Crumbs starts with Windows from this location.
3. Open the extracted `Crumbs-win32-x64` folder and run `Crumbs.exe`. If SmartScreen appears, choose **More info**, then **Run anyway**.
4. Optional: right-click `Crumbs.exe` and choose **Pin to taskbar**, or **Send to > Desktop (create shortcut)**.

**Update**

1. Optional but recommended: choose **... > Export workspace** to save a backup.
2. Quit Crumbs fully from the tray icon with **Quit Crumbs**. Closing the window only hides it in the tray.
3. Download and extract the new release, then replace the old `Crumbs-win32-x64` folder with the new one in the same location.
4. Run `Crumbs.exe`. Your data is still there, and existing shortcuts keep working because the path did not change.

To go back to an earlier version, quit Crumbs and put that release's folder back in the same place. Export a backup first, because an older version may not read data saved by a newer one.

**Uninstall**

1. Turn off **Start with Windows** in **... > Quick access settings**.
2. Quit Crumbs from the tray with **Quit Crumbs**.
3. Delete the `Crumbs-win32-x64` folder and any shortcuts you made.
4. Optional: delete `%APPDATA%\Crumbs` to remove your tasks, notes, and settings. Export a backup first if you might want them again.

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

## Requirements

- Windows x64.
- To run a downloaded build: nothing else. The app folder includes its runtime and needs no Node.js, browser, server, or internet connection.
- To run or build from source: Node.js and npm (tested with Node.js 24.16.0). The Windows helper is compiled with the .NET Framework 4 compiler that ships with Windows; build output goes to `output/` and `dist/`.

## Run or build from source

Cloning this repository does not include an executable. From the project folder:

```powershell
npm ci
npm start
```

To build your own app folder:

```powershell
npm run package
```

Quit Crumbs before rebuilding it. Output goes to `dist/Crumbs-win32-x64/Crumbs.exe`; keep the whole `Crumbs-win32-x64` folder together. After building, `./scripts/desktop-shortcut.ps1` creates an optional desktop shortcut.

Closing the main window keeps Crumbs in the tray; use **... > Quit Crumbs** to exit. Reminders require the app to remain running.

## Your data

Crumbs keeps everything in `%APPDATA%/Crumbs/` on your computer. Use **... > Export workspace** for a portable JSON backup and **... > Restore workspace** to bring one back. An optional passphrase lock encrypts tasks, notes, and screenshots. See [Data and backups](docs/DATA_AND_BACKUPS.md) for the files, backups, limits, and the passphrase lock.

## Privacy and security

Crumbs has no account, cloud sync, or telemetry. It writes a local diagnostic log of errors that is never sent anywhere. To report a security problem privately, see [SECURITY.md](SECURITY.md).

## Documentation

| Document | Contents |
| --- | --- |
| [User guide](docs/USER_GUIDE.md) | Tasks, calendars, notes, screenshots, PAN, and reminders |
| [Data and backups](docs/DATA_AND_BACKUPS.md) | Local files, export, restore, passphrase lock, and limits |
| [Security policy](SECURITY.md) | Supported versions and how to report a vulnerability |

## Current limits

Builds are unsigned. The distribution is a Windows x64 app folder, without an installer or auto-updater. Packaged builds enable Windows sign-in startup on first launch; this can be disabled in Quick access settings. Tasks use local times and must start and end on the same day. Schedules can repeat weekly or monthly, or occur once; individual tasks do not recur. There is no cloud sync. Encryption is off until you set a passphrase. Crumbs keeps one local copy of the workspace from the last successful start, which does not replace an exported backup. JSON is the supported restore format.

Windows controls notification banners and sounds. See [notification troubleshooting](docs/USER_GUIDE.md#task-reminders) if a reminder appears only in Notification Center.

## License

Crumbs is released under the MIT License. See [LICENSE](LICENSE).

## Acknowledgements

Built with AI assistance (Claude). PAN artwork created with the help of Claude.
