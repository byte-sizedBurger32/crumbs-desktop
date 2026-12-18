# Using Crumbs

## Tasks and calendars

Use **New task** or **Ctrl+N** to capture a task. A title is enough. Add a date, optional start/end times, and a reminder when needed. The task details pane contains priority, tags, completion, links to notes, and the reminder for a timed task.

Month view shows work by date. Week view uses an hourly timeline, with untimed work in the All day row. Click a half-hour slot to start a timed task. Drag a task to another date or slot to reschedule it; dragging a timed task preserves its duration. Moving it to All day removes its times. Tasks currently start and end within the same day.

The side summary shows the selected day, overdue tasks, and undated tasks. Search finds task titles, note titles/bodies, and tags. Task lists can be sorted by due date, priority, or title. Session Undo is available for supported changes; it is not a backup.

## Notes and screenshots

Create a note with **New note** or **Ctrl+Shift+N**. From task details, create or link a note. From a note, create a task or select text and choose **Create task from selection**. The resulting task retains the passage reference. Opening its source returns to the selected text; removed text retains its saved quote in the task.

Preview supports headings, lists, checkboxes, links, and inline code. Checking a box in preview updates the note. Document mode is available for arranging text and screenshots.

Paste a screenshot with **Ctrl+V** while creating a task in the main window, widget, or quick capture panel. Choose Task details, A new note, or an existing note as its destination. Routing an image to a note also links the task to that note.

In a note, drag a screenshot from its attachment strip into the writing area. Write before or after it, drag it to move it, and use the lower-right handle to resize it. The handle also supports Left/Right arrows. Remove from page leaves the attachment in the strip; removing the attachment itself is a separate action.

Choose **Annotate** to draw, highlight, or add text. For text, enter a label and click the image to place it. Undo stroke and Clear marks change the draft; Save annotations commits it. Reopening the editor retains the marks, and the original screenshot remains intact.

## Windows and quick access

The main-window pin toggles Always on top. The calendar widget and sticky notes have their own pins. A pinned calendar widget hides while the main window is visible and returns when it is minimized or hidden. Focused sticky notes take priority over the widget.

The calendar widget opens with Crumbs by default. Its **Opacity** slider fades the entire widget, including text and controls, from 40% to 100%; the initial setting is 90%. **+ Task** opens capture inside the widget.

**Alt+Space** opens centered quick capture while Crumbs is running. Escape dismisses the panel and retains its draft. Change the shortcut or widget startup preference in **... > Quick access settings**. Opening a sticky from a note edits that same note. Closing a sticky does not delete its note.

Closing the main window hides it in the tray. The tray menu can reopen Crumbs, quick capture, the widget, or a sticky. Use **Quit Crumbs** to exit fully. Crumbs does not automatically start when you sign in to Windows.

## Task reminders

Timed tasks notify at start by default. Choose Off, At start, 5/10/15/30 minutes before, 1/2 hours before, or 1 day before. All-day tasks do not notify until they have a start time. **... > Task reminders** controls reminders globally.

Clicking a notification opens its task and calendar date. Keep Crumbs running, including in the tray, for scheduling. Recently missed reminders catch up within 15 minutes of their reminder time; older reminders are skipped. Completed/deleted tasks and Off reminders do not fire. Accepted deliveries are remembered locally to prevent repeats after restart.

Windows controls whether an accepted notification appears as a banner and plays sound. If it appears only in Notification Center, inspect **Windows Settings > System > Notifications > Crumbs** for notification banners and sound, and check Do not disturb and its automatic rules. If other apps alert normally, Crumbs can still have different per-app settings. Crumbs does not silently change those Windows preferences.

Version 1.1.1 explicitly requests the default Windows sound and longer display time. This is a request to Windows, not a guarantee that a banner or sound was presented. Delivery failures are shown in Crumbs' options menu. There is no user-facing test-notification button.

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
