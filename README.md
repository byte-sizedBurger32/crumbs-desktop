<div align="center">

<img src="docs/images/new-year-banner.png" alt="Happy New Year 2027 from PAN and Crumbs, with pixel-art fireworks and party pennants" width="800">

# Crumbs

<p><strong>A local-first Windows app for tasks, notes, and reminders, with PAN, your pixel-art reminder buddy.</strong></p>

<p>
  <a href="https://github.com/byte-sizedBurger32/crumbs-desktop/releases/latest"><img src="https://img.shields.io/github/v/release/byte-sizedBurger32/crumbs-desktop?style=flat-square&label=download&color=2ea44f" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/byte-sizedBurger32/crumbs-desktop?style=flat-square" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64-0078D4?style=flat-square" alt="Platform: 64-bit Windows">
  <a href="https://github.com/byte-sizedBurger32/crumbs-desktop/releases"><img src="https://img.shields.io/github/downloads/byte-sizedBurger32/crumbs-desktop/total?style=flat-square" alt="Total downloads"></a>
</p>

<p>
  <a href="#whats-new-in-v218"><strong>What’s new</strong></a> ·
  <a href="#crumbs-companion-for-chrome"><strong>Chrome extension</strong></a> ·
  <a href="#download"><strong>Download</strong></a> ·
  <a href="#install"><strong>Install</strong></a> ·
  <a href="#features"><strong>Features</strong></a> ·
  <a href="docs/USER_GUIDE.md"><strong>User guide</strong></a> ·
  <a href="#your-data-and-privacy"><strong>Privacy</strong></a>
</p>

<br>

<img src="docs/images/demo.gif" alt="Crumbs v2.1.8 walkthrough showing the calendar, task details, Quick Capture, notes, desktop widget, sticky notes, PAN reminders, and New Year's resolutions" width="800">

</div>

<br>

## What is Crumbs

Crumbs helps you plan your days on a calendar and keep notes and screenshots in one place. A small calendar widget, sticky notes, and PAN, a pixel-art helper, keep your plans on your desktop. Everything stays on your computer. You don't need an account or an internet connection.

## What's new in v2.1.8

**Happy New Year from PAN!** Fireworks and confetti brighten Crumbs from January 1 through 9. Save a resolution, clear a little calendar space, and bring useful finds from Chrome into Crumbs.

> **Quick Capture**
>
> Add a task, Quick Note, or reminder from the desktop or calendar widget.

> **A clearer calendar**
>
> Delivered reminders stay on the calendar. The month view shows only the weeks it needs, keeps weekday headings in view, and gives weekends their own styling.

> **New Year’s resolutions with PAN**
>
> In December or January, open **Sticky Notes** from the sidebar and click **New Year’s Resolution** next to the heading. PAN checks in on Sundays in January and on the last day of each month from February through December.

New sticky notes start pinned. This release also includes note editor fixes and security and reliability improvements.

<p align="center">
  <img src="docs/images/new-year-pan.png" alt="PAN in a gold party outfit beside a New Year’s Eve greeting" width="300">
</p>

## Crumbs Companion for Chrome

Save a page or an excerpt from Chrome straight to Crumbs on Windows. Captures keep their source links, so you can get back to the page later.

| Save as | Use it for |
| --- | --- |
| **Task** | Turn a page or selection into a to-do with an optional due date. |
| **Note** | Create a note, append to an existing note, or open a new desktop sticky note. |
| **Reminder** | Pick a future time for PAN to remind you while Crumbs is running. |

### Set up the Chrome extension

1. On the [v2.1.8 release page](https://github.com/byte-sizedBurger32/crumbs-desktop/releases/tag/v2.1.8), download and extract both **Crumbs-v2.1.8-win-x64.zip** and **Source code (zip)**. Keep the extracted folders somewhere permanent.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, and click **Load unpacked**. Select the source archive’s `chrome-companion/extension` folder. You can pin **Crumbs Companion** from Chrome’s Extensions menu.
3. Run `Crumbs.exe`, open **Workspace options (⋯)**, choose **Set up Chrome capture**, and confirm. Crumbs registers the helper for your Windows account. Use the same button again if you move the app.

### Save your first capture

1. With Crumbs open and unlocked, highlight a sentence on a web page. Right-click it and choose **Save to Crumbs**. To save the whole page, click **Crumbs Companion** in the Chrome toolbar.
2. Choose **Note**, select **Sticky note**, review the text and source URL, then click **Save note**. The sticky opens on your desktop.
3. Find the capture again under **Sticky Notes** in Crumbs. Click **Open source page** to return to the article.

[More capture options, troubleshooting, and removal](chrome-companion/README.md)

## Download

Download the latest version from the [GitHub Releases page](https://github.com/byte-sizedBurger32/crumbs-desktop/releases). Choose the file named `Crumbs-*-win-x64.zip`. Crumbs runs on 64-bit Windows.

---

## Install, update, and uninstall

Crumbs is a portable app. That means there is no installer: you unzip a folder and run the app from it.

> [!NOTE]
> Your tasks, notes, and settings are saved in a separate folder, `%APPDATA%\Crumbs`. Replacing or deleting the app folder does not touch your data.

### Install

> [!WARNING]
> The app is not signed, so Windows may show **"Windows protected your PC"** the first time you run it. Choose **More info**, then **Run anyway**.

1. Download the latest `Crumbs-*-win-x64.zip` from [Releases](https://github.com/byte-sizedBurger32/crumbs-desktop/releases).
2. Optional: check that the download is complete and unchanged. See [Check your download](#check-your-download) below.
3. Extract (unzip) the file to a permanent folder, for example `C:\Apps\Crumbs`. Don't leave it in your Downloads folder. Crumbs starts with Windows from this location.
4. Open the extracted `Crumbs-win32-x64` folder and run `Crumbs.exe`.
5. If Windows shows "Windows protected your PC", choose **More info**, then **Run anyway**. This happens because the app is not signed.
6. Optional: right-click `Crumbs.exe` and choose **Pin to taskbar**. Or choose **Send to > Desktop (create shortcut)**.

### Check your download

Each release has a `.sha256` file next to the zip. It holds a code that matches the zip exactly.

1. Open PowerShell in the folder with the zip.
2. Run `Get-FileHash Crumbs-*.zip`.
3. Compare the long code it shows with the code in the `.sha256` file. If they differ, delete the zip and download it again.

### Update

1. Recommended: back up your data first. Choose **... > Workspace files > Export workspace**.
2. Right-click the Crumbs icon in the system tray and choose **Quit Crumbs**. Closing the window is not enough: it only hides Crumbs in the tray.
3. Download and extract the new release.
4. Replace the old `Crumbs-win32-x64` folder with the new one, in the same location.
5. Run `Crumbs.exe`. Your data is still there. Your shortcuts still work, because the folder path did not change.

> [!CAUTION]
> **Going back to an older version:** Export a backup first, because an older version may not read data saved by a newer one. Then quit Crumbs and put the older release's folder back in the same place.

### Uninstall

1. Open the **...** menu, then **Quick access settings**, and turn off **Start with Windows**.
2. Right-click the Crumbs icon in the tray and choose **Quit Crumbs**.
3. Delete the `Crumbs-win32-x64` folder and any shortcuts you made.
4. Optional: delete the `%APPDATA%\Crumbs` folder to remove your tasks, notes, and settings. Export a backup first if you might want them again.

---

## Features

<table>
  <tr>
    <td align="center" width="60%">
      <img src="docs/images/notes.png" alt="A note with headings, a checklist, and a table, linked to a task" width="400"><br>
      <sub><b>Notes</b>: checklists, tables, and tags, linked to your tasks.</sub>
    </td>
    <td align="center" width="40%">
      <img src="docs/images/widget.png" alt="The scrollable calendar widget on the desktop" width="260"><br>
      <sub><b>Calendar widget</b>: your plans, always on your desktop.</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/quick-capture.png" alt="The quick capture box for adding a task with Alt+Space" width="400"><br>
      <sub><b>Quick capture</b>: press <b>Alt+Space</b> to add a task from anywhere.</sub>
    </td>
    <td align="center">
      <img src="docs/images/pan.png" alt="PAN, the pixel-art helper, showing overdue and due-today tasks" width="220"><br>
      <sub><b>PAN</b>: a pixel-art helper for reminders and a morning brief.</sub>
    </td>
  </tr>
</table>

### Tasks and calendar

- Month view and an hourly week view.
- Timed and all-day tasks, with priorities and tags. Pick an existing tag or type a new one.
- Search, and undo for the current session.
- Routines in the **Schedule** panel that repeat weekly or monthly, or happen once. Each can have details and links. You can change or cancel a single date. Routines show next to your tasks.
- New task times start at the current local time.

### Notes and screenshots

- Note formatting, fonts, tables, checklists, and a Markdown preview. Notes remember their zoom level.
- Paste screenshots straight into notes. Resize them, draw on them, highlight, and add text.
- Create a task from an image.
- Link tasks and notes. Attach exact passages from a note to a task. The link follows the passage as you edit.

### Desktop tools

- A scrollable calendar widget. You can add routines and sticky notes from it.
- Sticky notes, tray access, and **Alt+Space** to add a task quickly.
- Light and dark themes, **Always on top** windows, and an **Opacity** slider on the widget.
- Controls for music and media playing in supported browsers and players, plus Windows volume.

### Reminders and PAN

- Windows reminders, with a female or male voice. Overdue tasks get a follow-up.
- Notification inboxes in the app and the widget.
- All-day tasks can remind you at a time you choose on the due day. If the task is still open, you get another check at 9 AM the next morning.
- PAN, a pixel-art desktop helper. PAN shows reminders you can snooze and a short morning brief. It also asks about a task that keeps slipping. PAN follows simple rules and runs only on your computer.

### Privacy

- Mark items **Private** so PAN and Windows notifications don't show their titles.
- Hide details or note text behind dots until you click.
- An optional passphrase lock encrypts your tasks, notes, and screenshots.
- Automatic saving, JSON backup and restore, and Markdown export.

---

## Your data and privacy

- Crumbs saves everything on your computer, in `%APPDATA%\Crumbs`.
- There is no account, no cloud sync, and no usage tracking.
- Crumbs keeps a small error log on your computer. It is never sent anywhere.
- To back up, use **... > Workspace files > Export workspace**. To bring a backup back, use **... > Workspace files > Restore workspace**.

Read [Data and backups](docs/DATA_AND_BACKUPS.md) to learn how to back up, recover data, and use the passphrase lock. To report a security problem privately, see [SECURITY.md](SECURITY.md).

## Known limits

- The app is not signed, so Windows shows a warning on first run.
- There is no installer and no automatic updates.
- Crumbs turns on **Start with Windows** the first time it runs. You can turn it off in **... > Quick access settings**.
- Reminders work only while Crumbs is running. Closing the window keeps it running in the tray.
- Tasks use your local time. A task must start and end on the same day.
- Single tasks don't repeat. Use a routine for things that repeat weekly or monthly.
- There is no sync between computers.
- Encryption is off until you set a passphrase.
- Crumbs keeps one automatic copy of your data from the last successful start. It does not replace a backup you export yourself.
- Only JSON exports can be restored. Markdown exports are for reading.
- Windows decides how notification banners and sounds appear. If a reminder shows only in Notification Center, see [Troubleshooting](docs/USER_GUIDE.md#a-reminder-appears-only-in-notification-center-or-makes-no-sound) in the user guide.

---

## Build from source

<details>
<summary>For developers: run Crumbs from the source code or build your own app folder.</summary>

<br>

This section is for developers. You need Windows x64, Node.js, and npm (tested with Node.js 24.16.0). The Windows helper is compiled with the .NET Framework 4 compiler that comes with Windows. Cloning the repository does not include an app you can run.

Run from the project folder:

```powershell
npm ci
npm start
```

Build your own app folder:

```powershell
npm run package
```

Quit Crumbs before rebuilding it. The app is created at `dist/Crumbs-win32-x64/Crumbs.exe`. Keep the whole `Crumbs-win32-x64` folder together. Build files go to `output/` and `dist/`. To add a desktop shortcut afterwards, run `./scripts/desktop-shortcut.ps1`.

</details>

## Documentation

- [User guide](docs/USER_GUIDE.md): tasks, calendars, notes, screenshots, PAN, and reminders.
- [Data and backups](docs/DATA_AND_BACKUPS.md): where your data lives, backup and restore, recovery, and the passphrase lock.
- [Security policy](SECURITY.md): how to report a security problem.

## License

Crumbs is released under the MIT License. See [LICENSE](LICENSE).

## Acknowledgements

Built with AI assistance (Claude). PAN artwork created with the help of Claude.

<div align="center">
<sub><a href="#crumbs">Back to top</a></sub>
</div>
