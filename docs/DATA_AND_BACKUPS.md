# Data and backups

This guide explains where Crumbs saves your data, how to back it up, and what to do if something goes wrong.

## Where your data lives

Crumbs saves everything on your computer, in this folder:

`%APPDATA%\Crumbs`

To open it, choose **... > Workspace files > Show data folder**.

- Your data is separate from the app folder. Updating or deleting the app does not touch it.
- Nothing is uploaded or synced to other devices.

## How to back up and restore

### Back up your data

1. Choose **... > Workspace files > Export workspace**.
2. Choose where to save the file. Pick a place outside the Crumbs folders, such as a USB drive or cloud folder.
3. Crumbs saves one `.json` file. It contains your tasks, notes, routines, and screenshots.

Back up regularly, and always before you update Crumbs.

### Restore a backup

Restoring **replaces** everything in Crumbs with the backup. It does not merge the two. If you want to keep what you have now, export it first.

1. Choose **... > Workspace files > Restore workspace**.
2. Select a Crumbs `.json` backup file.
3. Confirm that you want to replace your current data.

Crumbs checks the file first. It refuses files that are damaged, incomplete, or have images that are too large.

### Good to know

- **Markdown export is for reading only.** **... > Workspace files > Export Markdown** makes a readable copy with images included. You can't restore it. Some Markdown viewers may not show the images.
- **Undo is not a backup.** Undo only lasts until you quit Crumbs.
- **The automatic copy is not a backup either.** Crumbs keeps one automatic copy of your data (see below). It sits on the same drive and is replaced each time Crumbs starts. Keep your own exported backups too.

## If something goes wrong

### Crumbs says "Saved data could not be read"

Crumbs does not overwrite your data when this happens. To continue:

1. Choose **... > Workspace files > Restore workspace**.
2. Select your latest exported backup, or the automatic copy (see the next section).
3. Confirm the restore.

Crumbs keeps the unreadable file as `workspace.damaged-<number>.json` in the data folder. Crumbs never deletes these files. They can contain your note text and screenshots, so delete them yourself when you no longer need them. While one of these files exists, Crumbs does not clean up old screenshot files.

If the passphrase lock was on, the automatic copy is still locked with your passphrase.

### Restore the automatic copy

Each time Crumbs starts and reads your data without problems, it saves a copy as `workspace.backup.json`. An unreadable workspace never replaces this copy.

1. Choose **... > Workspace files > Restore workspace**.
2. Go to the data folder (`%APPDATA%\Crumbs`) and select `workspace.backup.json`.
3. Confirm the restore.

Keep in mind:

- It doesn't include anything you added after the last successful start.
- It only works on this computer, because it points to screenshots stored here.

### Go back to an older version of Crumbs

1. Export a backup first.
2. Quit Crumbs from the tray with **Quit Crumbs**.
3. Put the older release's folder back in the same place.

An older version may not read data saved by a newer one:

- **Versions before 1.5** can't use monthly or one-time routines.
- **Version 1.3 and older** can't open data saved by 1.4 or newer. They show an error and leave the data unchanged. Version 1.4 and newer can open data and exports from every earlier version.

**To go back to 1.3:** When you first started 1.4, Crumbs saved your old data as `workspace.before-1.4.json`.

1. If the passphrase lock is on, turn it off first. Otherwise that file stays encrypted.
2. Quit Crumbs.
3. In the data folder, move `workspace.json` somewhere else.
4. Make a copy of `workspace.before-1.4.json` and rename the copy to `workspace.json`.

Changes you made after upgrading to 1.4 are not in that file.

## Passphrase lock

The passphrase lock encrypts your tasks, notes, and screenshots. It is off until you turn it on.

**Set it up:** Choose **... > Passphrase lock**. Enter a passphrase of at least 8 characters, repeat it, and choose **Turn on**. In the same place you can choose **Change passphrase** or **Turn off**.

When the lock is on, Crumbs asks for your passphrase each time it starts.

> **A forgotten passphrase cannot be recovered.** Nobody can unlock your data without it. Keep an exported backup somewhere safe if losing your data would matter.

### What it protects

- Your workspace file (tasks, notes, routines) and the copies next to it, including the `before-v2.0` safety copy.
- All screenshots.

The encryption uses AES-256, a widely used standard.

### What it doesn't protect

- **Exported files.** Backups you export are not encrypted. Neither are backups or copies you made before turning the lock on.
- **Crumbs while it is running.** Crumbs stays unlocked while it runs, even in the tray. Choose **Quit Crumbs** to lock it.
- **Settings files.** `desktop.json` and `reminders.json` are not encrypted. They hold settings, item IDs, and dates, but no titles or note text.
- **PAN activity history.** It is not encrypted (see [Privacy details](#privacy-details)).
- **Windows notifications.** Windows may keep the titles of recent notifications.
- **Deleted data on your drive.** Turning on the lock replaces the old files, but a drive can keep traces of deleted data. To protect the whole drive, use BitLocker or Windows device encryption.

Reminders wait until you unlock Crumbs.

## Privacy details

Crumbs has no account, no cloud storage, and no usage tracking.

### Private items and hidden text

- **Private:** Tick **Private** on a task, routine, or note. PAN and Windows notifications then show "Private item" instead of the title. Titles that look like a password, PIN, or key are hidden this way automatically. Inside Crumbs, including the notification bell, titles stay visible.
- **Hide behind dots:** **Hide details behind dots** and **Hide note text behind dots** cover the text on screen until you click it.

> **Hidden text is not encryption.** Without the passphrase lock, your data files are plain text. Exports are always plain text. For real secrets, use the passphrase lock or a password manager.

The first time you save one of these privacy settings, Crumbs makes a safety copy of your data and screenshots in the `before-v2.0` folder. If that copy fails, the setting is not saved. Crumbs never replaces or deletes this copy.

### PAN activity history

PAN keeps a history of what happens to your items, so it can notice patterns.

**What it records:** when items are created, edited, completed, deleted, or rescheduled, and when reminders are shown, missed, or dismissed. It saves item IDs, item types, times, and old and new dates.

**What it never records:** titles, tags, details, note text, passage quotes, passwords, or passphrases.

- It stays on your computer. It is not encrypted and not included in exports.
- **How long it's kept:** Choose **... > PAN activity** and set **Keep activity for (days)**. You can choose 1 to 3650 days. The default is 90. Lowering the number removes older entries right away.
- If Crumbs warns that the history may be incomplete, your tasks and notes are still saved. Only some activity entries may be missing.
- If the history file is damaged, Crumbs leaves it as it is and stops adding to it. A warning tells you when this happens.
- This history is not a backup and not a complete record.

### Diagnostic log

Crumbs keeps an error log at:

`%APPDATA%\Crumbs\logs\main.log`

- It records startup, errors, crashes, and failed saves or backups.
- It does **not** record task titles, note text, or anything else from your workspace.
- It stays on your computer and is never sent anywhere.
- When it grows past about 1 MB, Crumbs renames it `main.1.log` and starts a new one. Older logs move to `main.2.log`, then get deleted.
- If a Crumbs window crashes, it reloads once. If it crashes again within 30 seconds, Crumbs only logs it.

**Before you share a log or file publicly:** Error details can include folder names, such as your Windows user name. Read a log before you attach it to a public issue. Never attach your exported backup: it contains your note text and images.

### Media controls

Crumbs reads what's playing and the volume level only to show the controls. It doesn't save a listening history. Its Windows helper stops when Crumbs quits.

## File reference

All files are in `%APPDATA%\Crumbs`. "In exports" means included when you choose **Export workspace**.

| File or folder | What it holds | In exports? |
| --- | --- | --- |
| `workspace.json` | Tasks, notes, routines, links, and screenshot layout | Yes |
| `images/` | Your screenshots, original and marked up | Yes |
| `workspace.backup.json` | Automatic copy from the last successful start | No |
| `workspace.damaged-<number>.json` | An unreadable workspace, kept when a restore replaced it | No |
| `workspace.before-1.4.json` | Your data before you first started 1.4 (only if you upgraded from an older version) | No |
| `before-v2.0/` | Safety copy made before your first privacy setting | No |
| `desktop.json` | Settings: shortcut, theme, window positions, widget, reminders | No |
| `reminders.json` | Reminders already shown, to avoid repeats | No |
| `notification-history.json` | Past reminders and whether Windows showed them | No |
| `pan-reminders.json` | Reminders PAN still has to show, and snoozes (IDs and times only) | No |
| `pan-patterns.json` | Which tasks PAN asked about recently (IDs and times only) | No |
| `pan-activity.json` | PAN activity history (see above) | No |
| `logs/main.log` | Error log, plus older `main.1.log` and `main.2.log` | No |

**Limits:**

- Screenshots can be PNG, JPEG, or WebP, up to 8 MB each.
- Your workspace and screenshots together can be up to 64 MB. This keeps every export restorable.
- When you remove a screenshot, its file is deleted at a later start.
- Reminder history keeps up to 5,000 reminders from the last 30 days. Overdue tasks are kept longer so they don't remind you again. Reminder history doesn't move with an exported backup.
