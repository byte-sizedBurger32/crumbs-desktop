# Using Crumbs

Crumbs keeps your tasks, notes, screenshots, and routines in one place on your Windows PC. It reminds you when things are due, either through PAN, a small pixel-art character on your desktop, or through Windows notifications. A calendar widget and sticky notes keep your day in view while you work.

You can see which version you have beside the Crumbs name in the main window.

## Contents

- [Quick start](#quick-start)
- [Add a task](#add-a-task)
- [Plan with the calendar](#plan-with-the-calendar)
- [Add routines and classes](#add-routines-and-classes)
- [Get reminders](#get-reminders)
- [See past reminders in the bell](#see-past-reminders-in-the-bell)
- [Use PAN](#use-pan)
- [Write notes](#write-notes)
- [Format notes](#format-notes)
- [Add screenshots](#add-screenshots)
- [Link notes, tasks, and routines](#link-notes-tasks-and-routines)
- [Use the widget, sticky notes, and quick capture](#use-the-widget-sticky-notes-and-quick-capture)
- [Control music and volume](#control-music-and-volume)
- [Start with Windows](#start-with-windows)
- [Keep Crumbs private](#keep-crumbs-private)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Troubleshooting](#troubleshooting)

## Quick start

Try these four things in your first five minutes.

1. **Create a task.** Click **New task** (or press **Ctrl+N**). Type what you need to do and choose **Add task**. A title is enough.
2. **Set a reminder.** Give the task a **Date** and a **Start** time. Pick a choice in **Reminder**, such as "At start time" or "15 minutes before".
3. **Write a note.** Click **New note** (or press **Ctrl+Shift+N**) and start typing.
4. **Open the widget.** Click the **...** menu in the top-right corner and choose **Calendar widget**. It shows your calendar on the desktop.

Note: Closing the main window does not quit Crumbs. It keeps running in the system tray (the icons near the clock) so your reminders still work. To exit fully, choose **Quit Crumbs**.

## Add a task

1. Click **New task** or press **Ctrl+N**.
2. Type a title.
3. Optional: choose a **Date**, a **Start** and **End** time, and a **Reminder**.
4. Choose **Add task**.

Empty time fields fill in with the current time. A time you type or pick yourself is kept.

Click a task to open **Task details** on the right. There you can:

- Change the title, date, and times.
- Set **Priority** and **Tags**. Separate several tags with commas.
- Choose a **Color**. The task shows in that color in the calendars, lists, and widget.
- Write steps or context in **Details**. Search also looks in this text.
- Tick **Completed** when you finish.
- Link a note, or create a new linked note.
- Choose **Delete task**.

### Tasks that cover several days

Set **Until** to make a task span several days.

- The task appears on every day in the range.
- Start and end times apply to each day.
- The reminder is for the first day.
- The "Done or reschedule?" follow-up comes after the last day.

Clear **Until** to make it a one-day task again.

### Change your mind with Undo

When you create or delete a task, a message appears for 8 seconds with **Undo**. You can also press **Ctrl+Z** outside a text box to undo recent changes. Undo only lasts for the current session. It is not a backup.

### Find and sort tasks

- **Search** (Ctrl+F) finds task titles, task details, note titles, note text, and tags.
- The sidebar shows **All tasks** and **Completed**. You can sort task lists by due date, priority, or title.
- The side summary shows the selected day, overdue tasks, and tasks with no date.
- The sidebar **Tags** list scrolls on its own, so the rest of the sidebar stays put.

## Plan with the calendar

Open **Calendar** in the sidebar.

- **Month view** shows your work by date.
- **Week view** shows an hourly timeline. Tasks without a time sit in the **All day** row. A line marks the current time in this week.
- Sundays have their own color in both themes, in the calendars and the widget.

To use the calendar:

- Click a half-hour slot in Week view to start a timed task there.
- Drag a task to another day or time to reschedule it. A timed task keeps its length.
- Drag a task to **All day** to remove its times.
- Drag any day of a multi-day task to move the whole range.

Use **Tasks** and **Schedule** to show or hide each type. Open **Filters** to show only one tag or one routine. The widget uses the same filters.

## Add routines and classes

Use **Schedule** in the sidebar for classes, appointments, and anything that repeats.

1. Open **Schedule** and choose **+ Add routine**.
2. Enter a title, start and end times, dates, and tags.
3. Choose how it repeats:
   - **Weekly**: pick the weekdays.
   - **Monthly**: repeats on the same day of the month. Months without that date are skipped.
   - **Does not repeat**: happens once.
4. Optional: add details, links, and a reminder.
5. Save.

A routine must start and end on the same day.

Routines appear in the Schedule view (Week and Month), in the main calendars, and in the widget. Month view shows their times.

**Tip:** In a tag box, pick a suggestion or type a new name. Press Enter to add it. Use commas to add several.

### Change a routine

Click a routine to open it.

- **Edit routine** changes every date in the series.
- To change one day only, open that date in Calendar or Schedule. Choose **Edit this date** or **Delete this date**.
- **Restore this date** undoes your change to that day.
- To stop a routine but keep its past dates, set **Until**.
- **Delete routine** removes it from every date. You can undo this during the session.

Routines cannot be marked as done.

## Get reminders

Choose how Crumbs reminds you in **... > Reminders**:

- **PAN**: the desktop character shows the reminder in a speech bubble. This is the default.
- **Windows notifications**: standard Windows pop-ups.
- **Off**: no reminders.

If PAN cannot be shown, Crumbs uses Windows notifications instead.

### Reminders for timed tasks and routines

Timed tasks remind you at their start time by default. Change this in the **Reminder** box. The choices are:

- Off
- At start time
- 5, 10, 15, or 30 minutes before
- 1 or 2 hours before
- 1 day before

Routines use the same choices for each date they happen.

### Reminders for all-day tasks

An all-day task has no start time. To get a reminder:

1. Choose a **Remind at** time. If you leave it empty, Crumbs uses 9 AM.
2. Choose a **Reminder** option.

Example: a task due Friday, **Remind at** 1 PM, **Reminder** "1 day before". Crumbs reminds you Thursday at 1 PM. With "At start time", it reminds you Friday at 1 PM.

The widget and quick capture have the same controls. Choosing Off turns off both the reminder and the overdue follow-up.

### Overdue tasks

If a task is still unfinished after its end time, Crumbs asks you about it once. For an all-day task, it asks at 9 AM the next day.

- Choose **Mark done** or **Reschedule**.
- A new deadline can remind you again.
- If several tasks are overdue, one notification covers them all.
- Tasks with no date, or with the reminder set to Off, are skipped.
- Routines never become overdue.

### What you should know

- Crumbs must be running for reminders to work. Running in the tray is fine.
- If you missed a reminder, Crumbs can still show it later that day while the task is open.
- Overdue follow-ups still appear after you have been away longer.
- Completed or deleted tasks never send reminders.
- If you change a task's date or time, its reminder updates to match.
- Click a reminder to open its task on the calendar.
- Crumbs remembers which reminders it sent, so you will not get repeats after a restart.

### Reminder sound

Choose a voice in **... > Reminders > Reminder sound**:

- **Female voice** or **Male voice** reads the reminder aloud.
- **Windows sound** plays a chime.
- **Silent** plays nothing.

Choose **Preview voice** to hear it. Crumbs uses the voices installed on your PC. PAN stays silent until you choose a sound.

## See past reminders in the bell

The **Notifications** bell shows your 50 most recent reminders for tasks and routines.

- A dot on the bell means you have unseen reminders. Opening the list marks them as read.
- Each row shows whether the reminder is being sent, was sent, or failed.
- The newest row is bold with a different background.
- Click a row to open that task, even if you are searching or in Notes.
- Close the list with the bell, its close button, a click outside it, or **Escape**.

The bell is also in the widget. A new reminder opens the bell list in windows that are already open, without opening the main window.

The bell does not list new tasks you created or other apps' notifications.

## Use PAN

PAN is a small character on your desktop. It shows reminders in a speech bubble.

### Answer a reminder

- **Open**: opens the item in Crumbs.
- **Done**: marks it complete.
- **Not now**: closes the bubble. The item stays open.
- **Snooze**: reminds you again in **15 min**, **1 hour**, or **Tomorrow** at 9 AM.

Reminders due at the same time share one bubble.

### Move or hide PAN

- Drag PAN to move it.
- Click PAN to open Crumbs, hide PAN, or see how many items are due.
- To bring PAN back, use the tray menu (**Show PAN**) or **... > PAN**.
- While hidden, PAN appears only for reminders and the morning brief.

### Holiday looks

PAN, the main window, and the calendar widget dress up for the holidays. The look follows your computer's date, so there is nothing to turn on or off.

| Dates | Look |
| --- | --- |
| December 1 to 30 | Christmas: PAN wears a Santa outfit. |
| December 31 to January 9 | New Year: PAN wears a tuxedo and a party hat. |
| January 1 | New Year's Day: a special look for one day. |

Choose **PAN’s Thoughts** in the daily brief for a short remark from PAN. From December 22 to January 9, this opens the illustrated seasonal card. A new message appears each local day, and reopening the brief brings back the same message. Choose **Back to brief** to return to your list.

### PAN settings

Open **... > PAN** to change:

- **Show PAN on the desktop**.
- **Morning brief**: turn the daily summary on or off.
- **Quiet hours**: PAN holds reminders during these hours.
- **Non-urgent nudges per hour**: limits gentle nudges, such as overdue follow-ups and all-day tasks without a set time. Reminders set for a specific time are never limited.
- **Move PAN to the corner**: brings PAN back if you lost it.

PAN also holds reminders while you use a full-screen app. It shows held reminders together afterwards. Reminders you missed while your PC slept or Crumbs was closed appear once, as a group.

With **Windows notifications**, Windows' own Do not disturb applies instead of PAN's quiet hours.

### Morning brief

The first time Crumbs starts each day, PAN shows a short summary after about 10 seconds. It tells you:

- How many items are overdue and due today.
- The three that matter most.
- One line about the last day you used Crumbs.

Choose **See all** to open the full list in Crumbs. There you can open, complete, or reschedule each item. Routines show until they end. You can open or change them for that date, but not complete them.

- Reminders come before the brief. Quiet hours and full-screen apps hold it.
- Choose **Show brief** (click PAN, or **... > PAN**) to see it again.
- Leaving Crumbs running overnight does not count as a new start.

### Tasks you keep putting off

PAN asks about a task if you moved it three or more times, or it is three or more days overdue. You can choose:

- **Break it down**: opens the task details so you can add smaller steps.
- **Reschedule**: opens the date form.
- **Drop**: archives the task.
- **Keep**: leaves it as it is.

PAN asks at most one such question a day. After you answer, it leaves that task alone for seven days. It never asks about routines. Changing a date and its times together counts as one move.

Archived tasks leave your calendars, lists, reminders, and brief, but they are never deleted. To bring one back, choose **Undo** in PAN's bubble, or **Restore** under **Completed > Archived**.

## Write notes

1. Click **New note** or press **Ctrl+Shift+N**.
2. Type a title, then start writing.

Your writing and screenshots stay in place when you switch notes or reopen them.

### Tags on notes

Each note shows its tags in the note list, in search results, and above the writing area. A note without tags shows "Tags: None".

- Use **Edit tags** to add or remove tags.
- Note cards show tags on one line. A **+N** count means more tags. Hover over it to see them all.

### Preview

Choose **Preview** to see the formatted note. Preview shows headings, lists, checkboxes, links, inline code, and images. Ticking a checkbox in Preview updates the note. Choose **Edit** to go back.

### Change font and zoom

- Choose a font or text size from the toolbar.
- Zoom the note with the zoom buttons, **Ctrl+plus**, **Ctrl+minus**, **Ctrl+0**, or **Ctrl+mouse wheel**.

A font change applies to the selected text, or to what you type next. To change the whole note, press **Ctrl+A** first.

## Format notes

Select text, then choose **Bold**, **Italic**, or **Underline** (**Ctrl+B**, **Ctrl+I**, **Ctrl+U**). The toolbar also has lists, checkboxes, tables, and text color.

When you select text, a small menu appears. It has bold, italic, underline, font, and color, plus task and routine actions. It stays open so you can apply several.

- **Text color** applies to the selection, or to what you type next. Choose **Default color** to remove a color.
- Formatting switches the note to **Rich text**, so you see it while you write.
- **Markdown** shows the plain source text. **Rich text** brings back the visual editor.
- Click checkboxes to tick them.
- Click inside a table to show row and column controls. **Tab** moves to the next cell and adds a row at the end.
- **Ctrl+Z** undoes. **Ctrl+Shift+Z** redoes.

### Select text and images together

In a note with screenshots, you can select text and images at the same time.

- Drag across them, use **Shift+arrow keys**, or press **Ctrl+A** for the whole note.
- Selected images get a tint and outline.
- Copy, cut, delete, type, paste, or format the whole selection.
- Removing an image from the page keeps it in **Screenshots**.
- **Ctrl+Z** undoes. **Escape** clears the selection.

Arrow keys move from text to an image and on to the next text.

## Add screenshots

### In a note

- Press **Ctrl+V** to paste a screenshot.
- Drag an image file into the note.
- Or choose **Insert screenshot**.

The image appears in the note. It does not create a task. Your text before and after it stays in place.

To work with an image in a note:

- Drag it to move it.
- Drag the lower-right handle to resize it. The handle also responds to the Left and Right arrow keys.
- Click it for more actions, such as **Create task**. The task links back to the note and image.
- **Remove from page** takes it out of the writing but keeps it in the note's **Screenshots** panel.

The **Screenshots** panel stays at the bottom of the note while you scroll. Click **Screenshots** to open or close it. Drag a screenshot from it into your writing.

### While creating a task

Press **Ctrl+V** while creating a task in the main window, the widget, or quick capture. Then choose where the image goes:

- **Task details**
- **A new note**
- An existing note

Sending it to a note also links the task to that note.

A screenshot on a task also shows under **From linked tasks** in every note linked to that task. Drag it into the note, or choose **Add to note**, to give the note its own copy. The task keeps its screenshot.

### Mark up a screenshot

1. Choose **Annotate**.
2. Draw, highlight, or add text. For text, type a label, then click the image to place it.
3. Use **Size** for the next mark and **Zoom** for Fit or 100%.
4. Choose **Save annotations**.

**Undo stroke** and **Clear marks** change only your unsaved marks. The original screenshot is always kept. Your marks are still there when you reopen the editor. If saving fails, the error shows in the editor and it stays open.

## Link notes, tasks, and routines

### From a note

- Choose **Create task** to make a task linked to the note.
- Choose **Create schedule** to make a routine linked to the note.
- Select text and choose **Create task from selection** or **Create schedule from selection**. The task or routine links to that exact passage.
- Select text and choose **Add passage to existing task…** to add another passage to a task.

Opening the passage from the task jumps back to that text in the note. If you later delete the text, the task keeps a saved copy of the quote.

### From a task or routine

- Choose **Link an existing note…** or **+ Create linked note**.
- To detach a passage, choose **Unlink passage**. The note stays linked and its text does not change.

### Linked tasks in a note

A note's **Linked tasks** list shows open tasks. Completed tasks stay linked but are hidden from this list. Reopen a task in **Completed** to show it again.

Completed tasks are not offered when you link a task or add a passage. Reopen the task first.

## Use the widget, sticky notes, and quick capture

In **Notes**, **Sticky Notes**, **All tasks**, and **Completed**, use **Tag** in the view header to show items with a particular tag. Choose **No tag** for untagged items or **All tags** to clear the filter. The lists show recently updated items first. In the task lists, **Sort by** also lets you choose due date, priority, or title.

### Calendar widget

The widget is a small calendar that sits on your desktop. Open it from **... > Calendar widget** or the tray menu. It opens with Crumbs by default.

- **+ Task** adds a task inside the widget, with tags and screenshot paste.
- **+ Schedule** adds a routine inside the widget.
- **Schedules** shows the routines for the selected week or month. Click one to open it in the main window.
- **Filters** chooses tags, a routine, or which types to show.
- **Opacity** fades the whole widget from 40% to 100%. It starts at 90%.
- The pin keeps it on top of other windows.
- Resize it, and scroll its content up and down.

The widget hides while the main window is open. It comes back when you minimize or close the main window. Sticky notes you are using appear in front of the widget.

### Sticky notes

In the main **Sticky Notes** view, use the **+** beside the note count to create a note. Select **Open on desktop** to open the same saved note in a floating window. In **Reminders**, select **+ New reminder** to schedule an alert. The calendar’s **On this day** panel shows reminders for the selected date.

After an alert is delivered, its entry leaves **Reminders** and stays on the calendar at its scheduled time. Select it in the calendar to review its details or open its source page. Newly created floating sticky notes start with **Always on top** enabled. Use the pin button to turn it off.

### New Year’s resolution

Open **Sticky Notes** and choose **New Year’s Resolution** in December or January. In December, the button is for the upcoming year. After January 31, you can still read and edit a saved resolution in Sticky Notes.

If you saved a resolution, PAN asks about your progress on Sundays in January and on the last day of each month from February through December. PAN shows the check-in when Crumbs is running that day and honors quiet hours and full-screen apps. Choose **Open** to return to the sticky note or **Dismiss** to close the check-in. Private or sensitive notes show a generic prompt.

Clear the note’s text or delete it to stop resolution reminders. Older resolutions stay in Sticky Notes for reference.

Choose **+ Sticky note** in the widget, or **New sticky note** in the menu or tray, to put a note on your desktop.

- The pin keeps it on top.
- Opening a sticky from a note edits that same note.
- Closing a sticky does not delete the note.

### Quick capture

Press **Alt+Space** anywhere while Crumbs is running. Quick capture opens on **Task**. Switch to **Note** or **Reminder** at the top of the window.

- **Note** saves to **Sticky Notes** by default. Choose **New note** for your regular Notes library or **Add to existing note** to append text. You can set a reminder when you save. Open **Sticky Notes** in the main window to read your short notes, or use **Move to Notes** to keep one in your regular library. To schedule a reminder later, open the saved note and choose **+ Add a reminder** in the Reminders section alongside it. Linked reminders are listed there.
- **Reminder** saves a time and an optional message. You can link a note or task. Every saved reminder appears under **Reminders** in the main window, on the main calendar, and in the widget calendar. Click the calendar entry to open it in Crumbs. PAN or Windows delivers it according to your reminder settings. Dismissing the alert leaves the reminder and any linked item in Crumbs.
- **Task** saves work you intend to complete. Use **Link an existing note** to connect a note to the task. Task reminders still use the scheduling controls in the Task form.

In an item picker, leave **Find an item** empty to browse alphabetically. Use **Browse** to narrow the list to Sticky Notes, Notes, or Tasks where available. **Previous** and **Next** move through the results. Highlight an item to see a short preview, or search by title, tag, or visible text.

- **Escape** closes the panel and keeps your draft.
- Change the shortcut in **... > Quick access settings**.
- In the Calendar widget, select **+ Task** to open capture inside the widget. Task starts with the selected calendar date. Switch to **Note** or **Reminder** to capture those items from the same panel.

### Keep the main window on top

The pin in the main window turns **Always on top** on or off.

### Tray menu

Right-click the Crumbs icon in the tray to choose **Open Crumbs**, **Quick task**, **Calendar widget**, **New sticky note**, **Show PAN** or **Hide PAN**, or **Quit Crumbs**.

## Control music and volume

When a supported browser or music player is playing or paused, media controls appear. You will find them at the bottom of the sidebar and above the widget footer.

- Play and pause the current source.
- Skip to the previous or next track, if the source supports it.
- If several sources are playing, choose one from the list.

**System volume** sets the Windows volume for all apps. It matches your keyboard volume keys and the Windows volume control. Raising it above zero unmutes Windows. It stays available even with nothing playing.

Note: Games and unknown apps are not included. Game audio inside a browser cannot be separated from that browser. An app's own volume, such as YouTube's player, is separate.

## Start with Windows

Crumbs starts with Windows by default. After you sign in, it opens the calendar widget first. The main window loads when you open it.

To change this, open **... > Quick access settings**:

- **Start with Windows**: turn startup on or off.
- **Open widget with Crumbs**: choose whether the widget opens when you start Crumbs yourself.

If you use a passphrase lock, unlock Crumbs before the widget opens.

**Tip:** Keep the Crumbs folder in a permanent place. If you move it, open Crumbs once so startup finds the new location.

## Keep Crumbs private

### Passphrase lock

A passphrase lock encrypts your workspace. Crumbs asks for the passphrase each time it starts.

1. Open **... > Passphrase lock**.
2. Type a new passphrase twice. Use at least 8 characters. A few unrelated words work better than one short word.
3. Choose **Turn on**.

**Important: a forgotten passphrase cannot be recovered.**

- Crumbs stays unlocked until you choose **Quit Crumbs**. Closing the window is not enough.
- Reminders wait until you unlock.
- Exported files are not encrypted.

See [Data and backups](DATA_AND_BACKUPS.md#passphrase-lock) for details.

### Private items

On a task, routine, or note, you can tick:

- **Private (PAN says "Private item")**: PAN says "Private item" instead of the title.
- **Hide details behind dots** (or **Hide note text behind dots**): select **Show** to reveal the text or **Hide** to cover it again right away. It also covers itself after 15 seconds.

Note: This hides text from people looking at your screen. It is not encryption.

### Backups

For backups, exports, and where your data is stored, see [Data and backups](DATA_AND_BACKUPS.md).

## Keyboard shortcuts

| Shortcut | What it does |
| --- | --- |
| Alt+Space | Open or close quick capture (you can change this) |
| Ctrl+N | New task |
| Ctrl+Shift+N | New note |
| Ctrl+F | Search |
| Ctrl+V | Paste text, or attach a screenshot |
| Ctrl+Z | Undo (outside a text box it undoes workspace changes) |
| Ctrl+Shift+Z | Redo in a note |
| Ctrl+B / Ctrl+I / Ctrl+U | Bold / italic / underline |
| Ctrl+A | Select the whole note |
| Ctrl+plus / Ctrl+minus / Ctrl+0 | Zoom a note in / out / reset |
| Down Arrow in a time box | Open the time picker |
| Arrow keys, then Enter | Move through and open tasks and notes in a list |
| Delete on a task or note | Delete it (you can undo) |
| Tab in a table | Go to the next cell |
| Escape | Close the open picker or panel |

## Troubleshooting

<a id="task-reminders"></a>

### A reminder appears only in Notification Center, or makes no sound

Windows decides whether a notification pops up and plays a sound. Crumbs does not change these settings for you.

1. Open **Windows Settings > System > Notifications > Crumbs**.
2. Turn on notification banners and sound.
3. Check that **Do not disturb** is off, including its automatic rules.

Each app has its own settings, so Crumbs can behave differently from other apps.

The pop-up closes after 8 seconds, or longer if you set a longer time in Windows accessibility settings. A silent copy stays in Notification Center.

### A reminder did not arrive

- Make sure Crumbs is running. Look for its icon in the tray.
- Check that **... > Reminders** is not set to **Off**, and the task's **Reminder** is not Off.
- Open the bell. It lists failed reminders too, and you can open the task from there.
- Delivery problems also show in the **...** menu.

There is no button to send a test notification.

### PAN is missing

- Use **Show PAN** in the tray menu, or turn on **Show PAN on the desktop** in **... > PAN**.
- If PAN is off-screen, choose **Move PAN to the corner**.
- Check that **... > Reminders** is set to **PAN**.

### Crumbs does not start with Windows

- Check **Start with Windows** in **... > Quick access settings**. If Windows refused the startup setting, a message there explains why.
- If you moved the Crumbs folder, open Crumbs once so it can update startup.

### I closed Crumbs, but it is still running

That is normal. Closing the window keeps Crumbs in the tray so reminders work. Choose **Quit Crumbs** to exit.
