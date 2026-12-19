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

Electron also maintains profile files for local UI state. Automated tests use temporary profiles instead of these files. The browser development harness uses browser local storage and is separate from the desktop profile.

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

The app uses no account, remote storage service, or telemetry. Export files contain note text and images; do not attach a personal workspace to a public issue report.

Media session titles, playback state, and volume are read locally into memory for the controls. Crumbs does not save a listening history. The Windows helper has no independent startup service and exits with the app.
