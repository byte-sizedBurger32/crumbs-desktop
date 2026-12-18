# Using Crumbs

## Tasks and calendars

Use **New task** or **Ctrl+N** to capture a task. A title is enough. Add a date, optional start/end times, and a reminder when needed. The task details pane contains priority, tags, completion, links to notes, and the reminder for a timed task. Empty time fields start at the current local minute. Automatic capture defaults refresh while the form is visible and at submission. A time you type or choose deliberately is preserved, as is a selected calendar slot. Converting an all-day task to a timed task also uses the current time.

Month view shows work by date. Week view uses an hourly timeline, with untimed work in the All day row. Click a half-hour slot to start a timed task. Drag a task to another date or slot to reschedule it; dragging a timed task preserves its duration. Moving it to All day removes its times. Tasks currently start and end within the same day.

The side summary shows the selected day, overdue tasks, and undated tasks. Search finds task titles, note titles/bodies, and tags. Task lists can be sorted by due date, priority, or title. Session Undo is available for supported changes; it is not a backup.

## Weekly schedule

Use **Schedule** in the sidebar for things that repeat every week, such as classes or regular appointments. **+ Add routine** asks for a title, weekdays, start and end times, a start date, an optional end date, and a reminder. A routine starts and ends on the same day.

The Schedule view shows one week at a time with a list of all routines below it. Routines also appear in the month and week calendars and the calendar widget. Use the **Tasks** and **Schedule** checkboxes above the main calendar to show or hide either one.

Select a routine to edit it, link notes, or delete it. Changes apply to every week; a single occurrence cannot be moved, skipped, or completed. To end a routine and keep its earlier dates, set **Until**. Deleting it removes it from all dates, with Undo available during the session.

To start a routine from a note, choose **Create schedule**, or select text and choose **Create schedule from selection**. The routine keeps a link to that note or exact passage.

## Notes and screenshots

Create a note with **New note** or **Ctrl+Shift+N**. From task details, create or link a note. From a note, create a task or select text and choose **Create task from selection**. The resulting task retains the passage reference. Opening its source returns to the selected text; removed text retains its saved quote in the task.

Preview supports headings, lists, checkboxes, links, and inline code. Checking a box in preview updates the note. Document mode is available for arranging text and screenshots.

Paste a screenshot with **Ctrl+V** while creating a task in the main window, widget, or quick capture panel. Choose Task details, A new note, or an existing note as its destination. Routing an image to a note also links the task to that note.

In a note, drag a screenshot from its attachment strip into the writing area. Write before or after it, drag it to move it, and use the lower-right handle to resize it. The handle also supports Left/Right arrows. Remove from page leaves the attachment in the strip; removing the attachment itself is a separate action.

Choose **Annotate** to draw, highlight, or add text. For text, enter a label and click the image to place it. Undo stroke and Clear marks change the draft; Save annotations commits it. Reopening the editor retains the marks, and the original screenshot remains intact.

## Windows and quick access

The main-window pin toggles Always on top. The calendar widget and sticky notes have their own pins. The calendar widget hides whenever the main window is visible, whether pinned or not, and returns when it is minimized or hidden. Explicitly opening Calendar widget switches away from the main window. Focused sticky notes take priority over the widget.

The calendar widget opens with Crumbs by default. Its **Opacity** slider fades the entire widget, including text and controls, from 40% to 100%; the initial setting is 90%. **+ Task** opens capture inside the widget.

**Alt+Space** opens centered quick capture while Crumbs is running. Escape dismisses the panel and retains its draft. Change the shortcut or widget startup preference in **... > Quick access settings**. Opening a sticky from a note edits that same note. Closing a sticky does not delete its note.

Closing the main window hides it in the tray. The tray menu can reopen Crumbs, quick capture, the widget, or a sticky. Use **Quit Crumbs** to exit fully. Crumbs does not automatically start when you sign in to Windows.

## Passphrase lock

Open **... > Passphrase lock** to encrypt your workspace and require a passphrase when Crumbs starts. Use at least 8 characters; a few unrelated words are stronger than one short word. **A forgotten passphrase cannot be recovered.**

Crumbs stays unlocked until you choose **Quit Crumbs**. Closing the window is not enough, because the app keeps running in the tray. Reminders wait until you unlock it. Exported files are not encrypted. See [data and backups](DATA_AND_BACKUPS.md#passphrase-lock) for details.

## Task reminders

Timed tasks notify at start by default. Routines notify for each occurrence using the same choices. Choose Off, At start, 5/10/15/30 minutes before, 1/2 hours before, or 1 day before. All-day tasks do not notify until they have a start time. **... > Task reminders** controls reminders globally.

Clicking a notification opens its task and calendar date. Keep Crumbs running, including in the tray, for scheduling. Recently missed reminders catch up within 15 minutes of their reminder time; older reminders are skipped. Completed/deleted tasks and Off reminders do not fire. Overdue follow-ups, described below, are not limited to 15 minutes. Accepted deliveries are remembered locally to prevent repeats after restart.

### Overdue tasks

Crumbs asks once about an unfinished task after its end time, or at 9:00 AM the next day for an all-day task. Click the notification, or open the task, to choose **Mark done** or **Reschedule**. Rescheduling sets a new deadline, which can notify again. If several tasks are overdue, one notification covers them and each is listed in the bell. Tasks with their reminder set to Off are skipped, as are tasks without a date. Routines do not become overdue.

### Notification display

Windows controls whether an accepted notification appears as a banner and plays sound. If it appears only in Notification Center, inspect **Windows Settings > System > Notifications > Crumbs** for notification banners and sound, and check Do not disturb and its automatic rules. If other apps alert normally, Crumbs can still have different per-app settings. Crumbs does not silently change those Windows preferences.

Crumbs uses native short-duration Windows banners with a one-shot reminder sound, explicitly allowing a popup. This is a request to Windows, not a guarantee that a banner or sound was presented. Delivery failures are shown in Crumbs' options menu. There is no user-facing test-notification button.

Windows banners dismiss automatically using the Windows display-duration preference. Open the notification bell to revisit a sent reminder; clicking it opens and focuses the task even if you are searching or viewing notes. Task-created/deleted messages disappear after eight seconds, with Undo available until then; other status messages disappear after five seconds.

The bell opens the latest 50 sent reminders for tasks and routines still in the workspace, including overdue tasks grouped under one banner. A dot indicates unseen reminders; opening the inbox marks the listed reminders read. Click a row to open its task. The widget bell opens this same inbox in the main window. The bell does not list every newly created task or other apps' notifications.

## Media controls

When a supported browser or music player exposes a playing or paused Windows media session, controls appear at the bottom of the main sidebar and above the widget footer. They disappear when there is no eligible session. Play/pause controls that session; previous and next are enabled only when the source supports them. If several sources are available, choose one from the source selector.

Volume targets the selected browser/player's audio sessions on the default output device. It does not change master volume or other executable names. The volume slider is hidden if no matching audio session is available. Browser volume affects that browser's audio, including other tabs.

Known browsers and music players are included; game and unknown application executables are not. Windows does not identify a browser tab as a game, so game audio inside a supported browser cannot be separated from the rest of that browser's audio. Apps that do not publish Windows media controls cannot provide play/next/previous through Crumbs.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| Alt+Space | Show/hide quick capture while Crumbs runs; configurable |
| Ctrl+N | New task in the main window |
| Ctrl+Shift+N | New note |
| Ctrl+F | Search |
| Ctrl+V | Paste text or attach an image during task capture |
| Down Arrow in a time field | Open the themed time picker |
| Escape | Close the active picker/panel where supported |
| Arrow keys / Enter | Navigate/open task and note list entries |
| Delete on a task/note entry | Delete with session Undo |
| Ctrl+Z outside a text field | Workspace Undo; inside a text field, normal text undo |

For portable backups and recovery, see [data and backups](DATA_AND_BACKUPS.md).
