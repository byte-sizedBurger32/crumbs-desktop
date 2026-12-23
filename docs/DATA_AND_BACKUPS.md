# Data and backups

Crumbs stores desktop data in `%APPDATA%/Crumbs/`. **... > Show data folder** opens the current profile folder.

| File | Purpose | Included in workspace JSON export? |
| --- | --- | --- |
| `workspace.json` | Tasks, notes, schedules, links, annotations, and image placement | Yes |
| `images/` | Screenshot originals and annotated previews, one file each | Yes, embedded in the export |
| `workspace.before-1.4.json` | The workspace as it was before the first start of 1.4; present only after upgrading | No |
| `workspace.backup.json` | Copy of the workspace from the last time Crumbs opened it successfully | No |
| `workspace.damaged-<number>.json` | An unreadable workspace kept when a restore replaced it; present only if that happened | No |
| `desktop.json` | Shortcut, theme, pins, widget opacity/startup, sticky/window positions, and global reminder preference, and notification inbox read time | No |
| `reminders.json` | Accepted reminder deliveries used to prevent duplicates | No |
| `notification-history.json` | Local due-reminder records and Windows delivery status, including failures | No |
| `pan-reminders.json` | Reminders PAN still has to show, snoozes, and recent nudge times; identifiers and times only | No |
| `before-v2.0/` | Dated copy of the workspace and screenshots, made once before the first private or sensitive setting is saved | Yes, when the passphrase lock is on |
| `pan-patterns.json` | The last day PAN asked about a task, and which tasks were answered in the past week; identifiers and times only | No |
| `pan-activity.json` | PAN item/reminder event metadata; configurable retention, 90 days by default | No |
| `logs/main.log` | Local diagnostic log of errors and crashes; older entries move to `main.1.log` and `main.2.log` | No |

Electron also maintains profile files for local UI state.

## Backup and restore

Use **... > Export workspace** for a portable JSON backup. Store the exported file somewhere separate from the active app folder. Crumbs does not synchronize files to another device.

Each time Crumbs starts and reads the workspace successfully, it copies it to `workspace.backup.json`, replacing the previous copy. An unreadable workspace never replaces that copy. It can be selected in **Restore workspace**, but anything added after that start is missing from it. It refers to screenshots in `images/`, so it works only on this computer. It is on the same drive and is overwritten at the next successful start, so it does not replace an exported backup.

To restore, choose **... > Restore workspace**, select a Crumbs JSON export, and confirm replacement. Restore replaces the workspace rather than merging it. Export the current workspace first if it must be retained. Validation rejects malformed records, broken references, invalid schedules, and invalid or oversized images.

Autosave writes a temporary file, flushes it to disk, and then replaces the workspace file. If saved data cannot be read, the app reports the problem and does not overwrite it. Restoring a backup at that point first keeps the unreadable file as `workspace.damaged-<number>.json`. Crumbs does not delete these files; they can contain note text and screenshots, so remove them when they are no longer needed. Session Undo is held in memory and does not replace a portable backup.

## Formats and limits

Workspace schema version is `1` through app version 1.3.0 and `2` from 1.4.0. The application version and schema version are different: a new app release does not necessarily change the file format. Reminder choices are optional fields, so older workspaces remain readable. Schedules are also an optional field. Version 1.5 adds monthly and single-date frequencies; keep an export before downgrading, since older builds do not support those records. Version 1.4 opens workspaces and exports from every earlier version. Version 1.3 and earlier report that a version 2 workspace cannot be read and leave it unchanged.

To go back to 1.3, quit Crumbs, move `workspace.json` elsewhere, and rename a copy of `workspace.before-1.4.json` to `workspace.json`. Changes made since the upgrade are not in that copy. Turn off the passphrase lock first, because it encrypts that copy too.

Screenshots are stored in `images/` under random names, and the workspace refers to them. JSON and Markdown exports embed them. Removing a screenshot takes it out of the workspace immediately; its file is deleted at a later start, once neither the workspace nor `workspace.backup.json` needs it. Cleanup is skipped while a `workspace.damaged-<number>.json` file is present. PNG, JPEG, and WebP are accepted, up to 8 MB per image. Annotation previews must also satisfy image validation. The workspace and its screenshots are limited to 64 MB together, so an export can always be restored; JSON transport allows up to 128 MB for formatting overhead. Original screenshots are retained separately from annotation marks and previews.

Inline images in notes use local attachment references in note source, for example `![Screenshot](crumbs-image:image-id){width=480}`. Document/Preview views render the image. JSON preserves these references and attachment data.

Markdown export is a readable copy, not a restore format. It embeds images as data URLs, including annotated previews in note positions. Support for displaying those URLs depends on the Markdown viewer.

Delivery history is local state, not part of a workspace backup. It retains up to 5,000 accepted deliveries from the last 30 days. Entries for tasks that are still overdue are kept longer so they do not notify again. Moving a workspace to a new profile does not transfer notification history.

## Passphrase lock

Encryption is off by default. **... > Passphrase lock** turns it on, changes the passphrase, or turns it off. When it is on, Crumbs asks for the passphrase at startup and encrypts `workspace.json`, the copies beside it, and everything in `images/`.

- **A forgotten passphrase cannot be recovered.** Keep an export somewhere safe if losing the data would matter.
- Crumbs stays unlocked while it runs, including in the tray. Use **Quit Crumbs** to lock it.
- Reminders are not sent until Crumbs is unlocked.
- Exported files are not encrypted. Neither are exports or copies made before the lock was turned on and stored elsewhere.
- `desktop.json` and `reminders.json` are not encrypted. They hold settings, item identifiers, and dates, not titles or note text. Windows may keep the titles of recent notifications.
- Encryption replaces the earlier files, but a drive can retain traces of deleted data. Use BitLocker or Windows device encryption if the whole drive needs protection.

Files use AES-256-GCM with a random key. That key is protected by the passphrase through scrypt, so changing the passphrase does not re-encrypt every screenshot.

## Privacy

PAN's activity log records item creation, edits, completion, deletion, rescheduling, and reminder events. It contains item identifiers/types, event timestamps, old/new scheduling dates and times, and reminder occurrence identifiers/times. It never copies item titles, tags, details, note bodies, passage quotes, passwords, or passphrase fields. It is not encrypted and is not included in workspace exports; it does not change the workspace schema or existing encryption settings.

**Workspace options > PAN activity** sets retention from 1 to 3650 whole days (default 90). Reducing retention removes older entries immediately; startup and hourly maintenance also remove expired entries. Rapid edits to the same item merge while they remain within five seconds of each other on the same local day; completion, rescheduling, deletion, backward clock changes, and app restarts end an editing run. Reopening a completed task is an edit. Explicit workspace restores do not generate item activity; subsequent edits and Undo/Redo record their resulting transitions.

Reminder firing is recorded on accepted display, not merely a delivery attempt. Missed events record a reminder at least one minute past due while undelivered, when reminders are enabled, and only for due times since PAN logging started. Repeated callbacks/restarts are deduplicated within retained history. Native Windows explicit dismissal is recorded when its reason is available; timeouts and cancellation on reschedule are excluded. Current schedule reminder expansion still bounds which past occurrences can be observed; this log is not a reconstruction of all historical missed reminders.

The log is written atomically after a workspace save. A logging failure does not undo or reject the workspace save; a persistent warning appears in the main window and PAN settings when history may be incomplete. A saved file timestamp/size marker detects an interrupted workspace/log pair or an external replacement on the next launch. A corrupt log is kept untouched and new logging stops with a warning. This is local activity history, not an audit trail or a data backup; file markers cannot detect every possible external change, and missing history is not reconstructed from private contents.

Marking an item **Private** replaces its title with "Private item" in PAN and Windows notifications; titles that appear to contain a password, PIN, or key are replaced automatically. Inside Crumbs, including the notification bell, titles stay visible. **Hide details/note text behind dots** only covers the text on screen. It is not encryption: without the passphrase lock, `workspace.json` and its backups are plain text, and exports are always plain text. Use the passphrase lock, or a password manager, for real secrets.

Before the first of these settings is saved, Crumbs copies and verifies the workspace and screenshots into `before-v2.0/`. If that copy fails, the setting is not saved. The copy is never replaced or deleted automatically.

### Diagnostic log

Crumbs writes errors and crashes from its main process to `%APPDATA%/Crumbs/logs/main.log`: startup, unexpected errors, crashed windows and helper processes, and failed saves or backups. A crashed Crumbs window reloads once; if it crashes again within 30 seconds, it is only logged. Each line has a time, a level, and what failed, with an error code or stack trace. It records no task titles, note text, or other workspace contents. When `main.log` passes about 1 MB, it becomes `main.1.log`, the previous one becomes `main.2.log`, and the oldest is deleted. The log stays on this computer and is never sent anywhere. Stack traces can include folder names, such as your Windows user name, so read a log before attaching it to a public issue.

The app uses no account, remote storage service, or telemetry. Export files contain note text and images; do not attach a personal workspace to a public issue report.

Media session titles, playback state, and volume are read locally into memory for the controls. Crumbs does not save a listening history. The Windows helper has no independent startup service and exits with the app.
