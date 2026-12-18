# Data and backups

Crumbs stores desktop data in `%APPDATA%/Crumbs/`. **... > Show data folder** opens the current profile folder.

| File | Purpose | Included in workspace JSON export? |
| --- | --- | --- |
| `workspace.json` | Tasks, notes, links, screenshot originals, annotations, and image placement | Yes |
| `desktop.json` | Shortcut, theme, pins, widget opacity/startup, sticky/window positions, and global reminder preference, and notification inbox read time | No |
| `reminders.json` | Accepted reminder deliveries used to prevent duplicates | No |

Electron also maintains profile files for local UI state. Automated tests use temporary profiles instead of these files. The browser development harness uses browser local storage and is separate from the desktop profile.

## Backup and restore

Use **... > Export workspace** for a portable JSON backup. Store the exported file somewhere separate from the active app folder. Crumbs does not make automatic backups or synchronize files to another device.

To restore, choose **... > Restore workspace**, select a Crumbs JSON export, and confirm replacement. Restore replaces the workspace rather than merging it. Export the current workspace first if it must be retained. Validation rejects malformed records, broken references, invalid schedules, and invalid or oversized images.

Autosave uses a temporary file followed by replacement of the workspace file. If saved data cannot be read, the app reports the problem rather than silently overwriting it. Session Undo is held in memory and does not replace a portable backup.

## Formats and limits

Workspace schema version is `1` through app version 1.2.0. The application version and schema version are different: a new app release does not necessarily change the file format. Reminder choices are optional fields, so older workspaces remain readable.

Screenshots are inline base64 data in the workspace. PNG, JPEG, and WebP are accepted, up to 8 MB per image. Annotation previews must also satisfy image validation. The compact workspace limit is 64 MB; JSON transport allows up to 128 MB for formatting overhead. Original screenshots are retained separately from annotation marks and previews.

Inline images in notes use local attachment references in note source, for example `![Screenshot](crumbs-image:image-id){width=480}`. Document/Preview views render the image. JSON preserves these references and attachment data.

Markdown export is a readable copy, not a restore format. It embeds images as data URLs, including annotated previews in note positions. Support for displaying those URLs depends on the Markdown viewer.

Delivery history is local state, not part of a workspace backup. It retains up to 5,000 accepted deliveries from the last 30 days. Moving a workspace to a new profile does not transfer notification history.

Data is not encrypted by Crumbs. The app uses no account, remote storage service, or telemetry. Export files contain note text and images; do not attach a personal workspace to a public issue report.

Media session titles, playback state, and volume are read locally into memory for the controls. Crumbs does not save a listening history. The Windows helper has no independent startup service and exits with the app.
