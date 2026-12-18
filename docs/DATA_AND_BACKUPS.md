# Data and backups

Crumbs stores desktop data in `%APPDATA%/Crumbs/`. **... > Show data folder** opens the current profile folder.

| File | Purpose | Included in workspace JSON export? |
| --- | --- | --- |
| `workspace.json` | Tasks, notes, weekly routines, links, screenshot originals, annotations, and image placement | Yes |
| `workspace.backup.json` | Copy of the workspace from the last time Crumbs opened it successfully | No |
| `workspace.damaged-<number>.json` | An unreadable workspace kept when a restore replaced it; present only if that happened | No |
| `desktop.json` | Shortcut, theme, pins, widget opacity/startup, sticky/window positions, and global reminder preference, and notification inbox read time | No |
| `reminders.json` | Accepted reminder deliveries used to prevent duplicates | No |

Electron also maintains profile files for local UI state. Automated tests use temporary profiles instead of these files. The browser development harness uses browser local storage and is separate from the desktop profile.

## Backup and restore

Use **... > Export workspace** for a portable JSON backup. Store the exported file somewhere separate from the active app folder. Crumbs does not synchronize files to another device.

Each time Crumbs starts and reads the workspace successfully, it copies it to `workspace.backup.json`, replacing the previous copy. An unreadable workspace never replaces that copy. It can be selected in **Restore workspace**, but anything added after that start is missing from it. It is on the same drive and is overwritten at the next successful start, so it does not replace an exported backup.

To restore, choose **... > Restore workspace**, select a Crumbs JSON export, and confirm replacement. Restore replaces the workspace rather than merging it. Export the current workspace first if it must be retained. Validation rejects malformed records, broken references, invalid schedules, and invalid or oversized images.

Autosave writes a temporary file, flushes it to disk, and then replaces the workspace file. If saved data cannot be read, the app reports the problem and does not overwrite it. Restoring a backup at that point first keeps the unreadable file as `workspace.damaged-<number>.json`. Crumbs does not delete these files; they can contain note text and screenshots, so remove them when they are no longer needed. Session Undo is held in memory and does not replace a portable backup.

## Formats and limits

Workspace schema version is `1` through app version 1.3.0. The application version and schema version are different: a new app release does not necessarily change the file format. Reminder choices are optional fields, so older workspaces remain readable. Weekly routines are also an optional field. Version 1.2 and earlier open such a workspace but ignore its routines and remove them at the next save; export a JSON backup before going back to an older version.

Screenshots are inline base64 data in the workspace. PNG, JPEG, and WebP are accepted, up to 8 MB per image. Annotation previews must also satisfy image validation. The compact workspace limit is 64 MB; JSON transport allows up to 128 MB for formatting overhead. Original screenshots are retained separately from annotation marks and previews.

Every edit saves the whole workspace, including screenshots, so typing becomes slower as images accumulate. On the development computer, the storage step alone took about 15 ms for a small workspace, 0.2 seconds with about 5 MB of screenshots, and 0.9 seconds with about 20 MB. Remove screenshots that are no longer needed if typing lags.

Inline images in notes use local attachment references in note source, for example `![Screenshot](crumbs-image:image-id){width=480}`. Document/Preview views render the image. JSON preserves these references and attachment data.

Markdown export is a readable copy, not a restore format. It embeds images as data URLs, including annotated previews in note positions. Support for displaying those URLs depends on the Markdown viewer.

Delivery history is local state, not part of a workspace backup. It retains up to 5,000 accepted deliveries from the last 30 days. Entries for tasks that are still overdue are kept longer so they do not notify again. Moving a workspace to a new profile does not transfer notification history.

Data is not encrypted by Crumbs. The app uses no account, remote storage service, or telemetry. Export files contain note text and images; do not attach a personal workspace to a public issue report.

Media session titles, playback state, and volume are read locally into memory for the controls. Crumbs does not save a listening history. The Windows helper has no independent startup service and exits with the app.
