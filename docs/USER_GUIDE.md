# Using Crumbs

The running app version appears beside the Crumbs name in the main window and in companion headers, starting with v1.10.0.

## Tasks and calendars

Use **New task** or **Ctrl+N** to capture a task. A title is enough. Add a date, optional start/end times, and a reminder when needed. The task details pane contains priority, tags, completion, links to notes, and the reminder for a timed task. Empty time fields start at the current local minute. Automatic capture defaults refresh while the form is visible and at submission. A time you type or choose deliberately is preserved, as is a selected calendar slot. Converting an all-day task to a timed task also uses the current time.

Sundays have a distinct color and shading in Month and Week views, the mini calendar, and the widget, in both themes. Month view shows work by date. Week view uses an hourly timeline, with untimed work in the All day row. In the current week, a line marks the current time. Click a half-hour slot to start a timed task. Drag a task to another date or slot to reschedule it; dragging a timed task preserves its duration. Moving it to All day removes its times.

To cover several days, set **Until** when creating a task or in task details. The task appears on every day in the range, and any start and end times apply to each of those days. Its reminder is for the first day, and the Done or reschedule follow-up comes after the last day. Dragging any day of a range moves the whole range. Clear **Until** to return to one day.

Choose a **Color** to mark a task in the calendars, lists, and widget. Use **Details** in the task pane for steps or context that does not need its own note; search includes it.

The side summary shows the selected day, overdue tasks, and undated tasks. Search finds task titles, note titles/bodies, and tags. Task lists can be sorted by due date, priority, or title. Session Undo is available for supported changes; it is not a backup.

The sidebar Tags list scrolls independently, keeping navigation and the rest of the sidebar in place.

## Schedule

Use **Schedule** in the sidebar for classes, appointments, and routines. **+ Add routine** asks for a title, weekly/monthly/no repeat, start and end times, dates, tags, and a reminder. Weekly schedules select weekdays; monthly schedules repeat on the starting day of the month and skip months without that date. A single-date schedule appears once. Schedules start and end on the same day.

The Schedule view offers Week and Month agendas with the full schedule list below. Schedules also appear in the Month and Week calendars and calendar widget, with times on Month entries. Use **Tasks** and **Schedule** to show/hide either type. Open **Filters** to select a tag or a specific schedule; these choices are shared with the widget. In a tag field, choose an existing suggestion or type a new name; commas separate multiple tags, and Enter accepts or creates the typed tag.

Select a schedule to edit it, link notes, or delete it. Changes apply to the entire series; individual recurring occurrences cannot be moved, skipped, or completed. To end a recurring schedule and keep its earlier dates, set **Until**. Deleting it removes it from all dates, with session Undo available.

To start a routine from a note, choose **Create schedule**, or select text and choose **Create schedule from selection**. The routine keeps a link to that note or exact passage.

## Notes and screenshots

Create a note with **New note** or **Ctrl+Shift+N**. From task details, create or link a note. From a note, create a task or select text and choose **Create task from selection**. The resulting task retains the passage reference. Opening its source returns to the selected text; removed text retains its saved quote in the task.

Each note shows its tags in the note list, search results, and above its writing area. Untagged notes show **Tags: None**. Note cards keep tags to one line with a **+N** count for additional tags; hover over the count to see them, or open the note for the full list. Use **Edit tags** to assign or remove tags.

Pasted screenshots and writing remain visible when switching notes or reopening them. Preview shows the images; returning to Edit restores the document editor for image notes.

Preview supports headings, lists, checkboxes, links, and inline code. Checking a box in preview updates the note. Document mode is available for arranging text and screenshots.

While writing a standalone note, paste a screenshot with **Ctrl+V**, drop an image file, or choose **Insert screenshot**. It appears in the note without creating a task. Click the image for screenshot actions or choose its inline **Create task** action; the task links back to that note and screenshot. The writing before and after the image is retained.

Paste a screenshot with **Ctrl+V** while creating a task in the main window, widget, or quick capture panel. Choose Task details, A new note, or an existing note as its destination. Routing an image to a note also links the task to that note.

A screenshot kept on a task also appears under **From linked tasks** in each note linked to that task. Drag it into the writing or choose **Add to note** to give the note its own copy. The screenshot on the task stays as it is.

In a note, drag a screenshot from its attachment strip into the writing area. Write before or after it, drag it to move it, and use the lower-right handle to resize it. The handle also supports Left/Right arrows. Remove from page leaves the attachment in the strip; removing the attachment itself is a separate action.

Choose **Annotate** to draw, highlight, or add text. For text, enter a label and click the image to place it. Undo stroke and Clear marks change the draft; Save annotations commits it. Reopening the editor retains the marks, and the original screenshot remains intact.

Use **Size** to adjust the next mark and **Zoom** for Fit or 100%. The tool resets to Draw when opening an image. Saving errors appear inside the annotation editor and keep it open.

## Windows and quick access

The main-window pin toggles Always on top. The calendar widget and sticky notes have their own pins. The calendar widget hides whenever the main window is visible, whether pinned or not, and returns when it is minimized or hidden. Explicitly opening Calendar widget switches away from the main window. Focused sticky notes take priority over the widget.

The calendar widget opens with Crumbs by default. Its **Opacity** slider fades the entire widget, including text and controls, from 40% to 100%; the initial setting is 90%. **+ Task** opens capture inside the widget.

Resize the widget and scroll its content vertically. **+ Sticky note** creates a note on the desktop; its pin toggles Always on top. Expand **Schedules** to browse the selected week or month, or choose **+ Schedule** to create a schedule inside the widget. Clicking an occurrence opens its details in the main window. Expand **Filters** to choose tags, a schedule, or visible types. Widget task capture also supports tags and screenshot paste.

**Alt+Space** opens centered quick capture while Crumbs is running. Escape dismisses the panel and retains its draft. Change the shortcut or widget startup preference in **... > Quick access settings**. Opening a sticky from a note edits that same note. Closing a sticky does not delete its note.

Closing the main window hides it in the tray. The tray menu can reopen Crumbs, quick capture, the widget, or a sticky. Use **Quit Crumbs** to exit fully. Packaged Windows builds enable **Start with Windows** on first launch. After signing in following a shutdown or restart, Crumbs opens the calendar widget first and loads the main workspace when you open it. Startup uses a task for your Windows user with no configured delay, rather than the delayed Run entry used by v1.9. Registration runs in the background. If Windows rejects the task, Crumbs keeps standard startup and shows an explanation in Quick access settings. Turn this off in **... > Quick access settings**. **Open widget with Crumbs** separately controls widget creation on a manual launch. If the workspace has a passphrase lock, unlock it before the widget opens. Keep the app folder in a permanent location; after moving it, launch Crumbs once to update its startup path. Use the in-app startup toggle to enable or disable startup; the current-user task is also visible as **Crumbs Startup** followed by your user SID in Task Scheduler. Development and automated test runs do not register Windows startup.

## Passphrase lock

Open **... > Passphrase lock** to encrypt your workspace and require a passphrase when Crumbs starts. Use at least 8 characters; a few unrelated words are stronger than one short word. **A forgotten passphrase cannot be recovered.**

Crumbs stays unlocked until you choose **Quit Crumbs**. Closing the window is not enough, because the app keeps running in the tray. Reminders wait until you unlock it. Exported files are not encrypted. See [data and backups](DATA_AND_BACKUPS.md#passphrase-lock) for details.

## PAN

PAN is a small character on the desktop that shows reminders in a speech bubble. Choose **Open**, **Done**, **Not now** (closes the bubble and leaves the item open), or **Snooze** for 15 minutes, 1 hour, or until 9 AM tomorrow. Reminders due together share one bubble. Drag PAN to move it; click it to open Crumbs or hide it, and use the tray or **... > PAN** to bring it back. While hidden, PAN appears only for reminders.

Under **... > Reminders** choose PAN, Windows notifications, or Off. If PAN cannot be shown, reminders use Windows notifications. **... > PAN** has quiet hours, the hourly limit for non-urgent nudges (overdue follow-ups and all-day tasks without a chosen time), and the hidden setting. PAN is silent until you choose a voice under **Reminder sound**. PAN holds reminders during quiet hours and full-screen apps, and shows reminders missed while the computer was asleep or Crumbs was closed once, as a group. With the Windows style, Windows' own Do not disturb applies instead.

The first time Crumbs starts each day, PAN shows a short morning brief after about 10 seconds: how many items are overdue and due today, the three that matter most, and one line about the last day you used Crumbs. **See all** opens the full list in Crumbs, where you can open, complete, or reschedule each item. Routines are listed until they end; they can be opened or changed for that date, but have no completed state. Reminders come first, and quiet hours and full-screen apps hold the brief. It is part of the PAN reminder style. Clicking PAN tells you the current count. Click PAN, or use **... > PAN**, to choose **Show brief** again; turn off **Morning brief** to stop it. Leaving Crumbs running overnight does not count as a new start.

When a task has been moved to a later date or time three or more times, or is three or more days overdue, PAN asks about it: **Break it down** opens the task at its details so you can add smaller steps, **Reschedule** opens the date form, **Drop** archives it, and **Keep** leaves it alone. PAN asks at most one such question a day, separate from the hourly limit on other nudges, leaves that task alone for seven days after any answer, and never asks about routines. Changing a date and its times together counts as one move. Archived tasks are left out of calendars, lists, reminders, and the brief, but are never deleted: choose **Undo** in PAN's bubble, or **Restore** under **Completed > Archived**.

Tick **Private** on a task, routine, or note to have PAN say "Private item". Tick the dots option to cover its details or text until you click it; it covers itself again after 15 seconds. This is not encryption. See [data and backups](DATA_AND_BACKUPS.md).

## Task reminders

Timed tasks notify at start by default. Routines notify for each occurrence using the same choices. Choose Off, At start, 5/10/15/30 minutes before, 1/2 hours before, or 1 day before. **... > Task and schedule reminders** controls reminders globally.

For an all-day task, choose **Remind at** and the **Reminder** dropdown when creating it or in task details. The same options as timed tasks are available. For example, a task due Friday with Remind at 1 PM and Reminder 1 day before notifies Thursday at 1 PM; At start time instead notifies Friday at 1 PM. If incomplete, it asks Done or reschedule on Saturday at 9 AM. It remains in the All day calendar row. An unset Remind at time defaults to 9 AM. The separate next-morning check stays at 9 AM. Widget and quick capture offer the same controls. Off disables both alerts. Changing its date, time, or advance choice re-arms the relevant reminder.

Clicking a notification opens its task and calendar date. Keep Crumbs running, including in the tray, for scheduling. Missed reminders can catch up later in the current day while the task or schedule occurrence remains active. Unfinished all-day tasks remain eligible through that day. The recent 15-minute window also covers reminders just across midnight. Completed/deleted tasks and Off reminders do not fire. Overdue follow-ups, described below, are not limited to 15 minutes. Accepted deliveries are remembered locally to prevent repeats after restart.

### Overdue tasks

Crumbs asks once about an unfinished task after its end time, or at 9:00 AM the next day for an all-day task. Click the notification, or open the task, to choose **Mark done** or **Reschedule**. Rescheduling sets a new deadline, which can notify again. If several tasks are overdue, one notification covers them and each is listed in the bell. Tasks with their reminder set to Off are skipped, as are tasks without a date. Routines do not become overdue.

### Notification display

Windows controls whether an accepted notification appears as a banner and plays sound. If it appears only in Notification Center, inspect **Windows Settings > System > Notifications > Crumbs** for notification banners and sound, and check Do not disturb and its automatic rules. If other apps alert normally, Crumbs can still have different per-app settings. Crumbs does not silently change those Windows preferences.

Crumbs uses native reminder-style Windows banners with a one-shot sound. The popup dismisses automatically after eight seconds, or your longer Windows accessibility duration, and a silent copy remains in Notification Center. Windows still controls whether presentation is allowed. Delivery failures are shown in Crumbs' options menu and notification inbox. Crumbs repairs its own notification shortcut after an upgrade and retries temporary registration failures. There is no user-facing test-notification button.

Crumbs submits due task and schedule notifications even while other apps are active. It does not delay delivery based on Windows' legacy Busy signal. Windows notification permissions and Do not disturb can still silence or hide banners. Same-day catch-up recovers reminders that could not be delivered earlier; overdue task follow-ups remain available after longer absences.

Open the notification bell to revisit a due reminder, including one whose Windows delivery failed; clicking it opens and focuses the task even if you are searching or viewing notes. Changing a task's start, end, or date replaces the relevant upcoming reminder or overdue follow-up, including after an earlier notification fired. Task-created/deleted messages disappear after eight seconds, with Undo available until then; other status messages disappear after five seconds.

The bell opens the latest 50 reminders recorded by Crumbs for tasks and routines still in the workspace, including overdue tasks grouped under one banner. Entries show whether they are being sent, were sent to Windows, or failed. These local records survive a restart even if Windows cannot display a notification. A dot indicates unseen reminders; opening the inbox marks the listed reminders read. Click a row to open its task. The widget bell opens an overlay inside the widget, sized to its current window. Click the bell again, its close button, outside the panel, or Escape to dismiss it. Only selecting a reminder opens the main window to its task. The bell does not list every newly created task or other apps' notifications.

## Media controls

When a supported browser or music player exposes a playing or paused Windows media session, controls appear at the bottom of the main sidebar and above the widget footer. Playback controls disappear when there is no eligible session; System volume remains available when Windows has an output device. Play/pause controls that session; previous and next are enabled only when the source supports them. If several sources are available, choose one from the source selector.

**System volume** controls Windows master volume for the current default output device and affects all apps. Its percentage and mute status stay synchronized with Windows volume controls and keyboard volume keys, including while the slider remains focused. Adjustments take effect continuously while dragging; the main window and widget follow the same system level. Raising the slider above zero unmutes Windows. The slider remains available without an active media player and follows changes to the default output device. YouTube's own player volume and individual app mixer settings remain independent.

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

### v1.11 note and schedule controls

Use the note formatting toolbar for bold, italic, underline, lists, checkboxes, and tables; Preview displays the formatting. Choose a note font, or use the zoom buttons, Ctrl+plus/minus/0, or Ctrl+wheel over the note to change its zoom. Arrow keys move from text to an inline screenshot and on to the next text block. Select text and choose **Add passage to existing task…** to keep another precise reference in that task.

Schedules accept details and links. Open a particular date in Calendar or Schedule, then choose **Edit this date** or **Delete this date** to change only that occurrence. **Edit routine** still edits the repeating schedule. Restore this date removes its exception; Undo restores a deleted date. Date picker calendars support scrolling through months without changing main calendar scrolling.

New reminders open the inbox overlay in app windows already running without opening the main window. The newest row has a distinct background and bold title. Click the bell again or press Escape to close it. Settings → Reminder sound chooses female/male narration, Windows sound, or silence; Preview voice identifies the installed voice used and reports a default-voice fallback when needed.

### v1.12: linked tasks and selection

A note’s Linked tasks list shows active tasks. Completing one keeps the note link but hides it from this list. Reopen it in Completed to show it here again.

In Document, drag across text blocks and screenshots, extend selection with Shift+arrows, or press Ctrl+A to select the whole note body. Selected images receive a tint and outline. Copy/cut, delete, typing, plain-text paste, and formatting act on the mixed selection; removing an image from the page keeps its attachment in Screenshots. Ctrl+Z undoes the document-range edit. Escape clears the selection. Preview also highlights selected screenshots and supports image-only passage links.

### v1.12: direct note formatting

Select text and choose Bold, Italic, or Underline (Ctrl+B/I/U). The note switches to Rich text so formatting is visible and editable without Preview. Markdown switches to source editing; Rich text returns to the visual editor. Checkbox items can be clicked, and tables contain editable cells. Clicking in a table shows row and column controls. Tab moves to the next cell and adds a row when needed. Ctrl+Z undoes edits and formatting; Ctrl+Shift+Z redoes them.

Font changes in rich text apply to the current selection, or to the next text typed if the cursor is collapsed. To change the whole note intentionally, select its body with Ctrl+A before choosing a font. Pending bold/italic/underline and font changes can be undone without undoing earlier note-wide preferences. Multiline underline remains visual when the note is reopened.

Selecting note text opens a menu with bold, italic, underline, font, and color controls above the task and schedule actions. The menu stays open so you can apply several. Text color is also in the toolbar, where it applies to the selection or to what you type next. Choose Default color to remove a color.

Screenshots stored with a note stay in a panel at the bottom of the note while you scroll. Click Screenshots to collapse or expand it. Drag a screenshot from the panel to place it in the writing.

To detach a passage, open the task or schedule and choose Unlink passage. The note stays linked and its text does not change. Completed tasks are not listed when connecting a task or adding a passage; reopen a task to choose it.
