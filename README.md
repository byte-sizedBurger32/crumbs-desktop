# Crumbs

A Windows desktop task tracker with linked notes. No account, remote services, external fonts, or telemetry.

## Run

Double-click `dist/Crumbs-win32-x64/Crumbs.exe`. Keep the whole `Crumbs-win32-x64` folder together. The packaged app includes its runtime: no Node.js installation, browser, server, or internet connection is needed to use it.

The **Crumbs** shortcut on your Windows desktop opens this build. To recreate it after moving the project, build the app and run `./scripts/desktop-shortcut.ps1` in PowerShell. The shortcut uses the app's embedded Crumbs icon. It points into this project, so keep the project folder in place.

For development, install Node.js, then run from this folder:

```powershell
npm install
npm start
```

This opens Crumbs in its own desktop window. Build the Windows app with `npm run package`.

## First version

- Task capture, editing, due dates, priorities, shared tags, completion, and deletion.
- Calendar is the main view, with month/week modes, a mini-calendar, and a side agenda for the selected day, overdue work, and undated tasks.
- Tasks can have local start/end times. Week view places them on a scrollable 24-hour timeline and separates overlapping tasks into columns. Untimed tasks stay in the All day row. Time ranges currently stay within one day.
- Click a date to review it, use its + button or double-click a day to capture a task, and drag tasks to another date to reschedule with undo.
- Click a half-hour slot to create a timed task. Dragging within the timeline preserves duration; moving to All day removes its times. The task inspector also has an All day switch and start/end fields.
- Undo for task creation, completion, deletion, and restore (current session).
- Standalone notes and many-to-many task/note links, with autosave on every edit.
- Create a note from a task, create a task from a note, or highlight note text and choose **Create task from selection**. New tasks created from notes start without a due date.
- Tasks created from a selection retain the exact passage reference. Click the note title under **From a passage** to return to and select that source text. References track surrounding edits and keep the saved quote if the passage is removed.
- Note formatting preview: headings, lists, checkboxes, HTTP(S) links, and inline code.
- Passage selection works in both the text editor and formatted preview. Checkboxes in preview update the note.
- Search across task titles, note titles and bodies, and tags. Sort tasks by date, priority, or title.
- Light and dark themes follow the system initially; an explicit choice persists.
- JSON export/restore and Markdown export. Restore validates data and asks before replacing the workspace.
- Integrated, draggable title bar with native Windows minimize/maximize/close controls, keyboard shortcuts, Save/Open file dialogs, and a single application instance.
- A quiet window frame, warm light/dark palettes, a calendar workspace, and a contextual properties pane. Workspace actions live in the top-right **…** menu.
- Arrow keys move between list entries; Enter opens one; Delete removes it with undo. Right-click tasks and notes for native context menus.
- Desktop calendar/agenda layout, with responsive layouts retained for narrow screens.

## Widget, sticky notes, and quick access

- **Alt+Space** opens or hides a compact Quick task window while Crumbs is running. Escape dismisses it and keeps the draft. The title alone is enough to capture a task; date and times are optional. Change the shortcut in **… → Quick access settings**. If Windows or another app has claimed the shortcut, Crumbs reports that and keeps the previously working shortcut.
- The system-tray icon offers Open Crumbs, Quick task, Calendar widget, New sticky note, and Quit Crumbs. Clicking it opens Quick task. Your desktop shortcut brings the main window back, including when it is hidden in the tray.
- The **calendar widget opens with Crumbs by default**, as requested. It is a separate frameless, translucent month calendar with a day agenda. Drag its header to move it, adjust its Glass slider to change the background opacity, and use the pin button for Always on top. Opacity, pinning, and position persist. Toggle startup behavior in Quick access settings.
- **… → New sticky note** makes an independently movable and resizable note window. In an existing note, **Float as sticky** opens the same content. Edits save into the same note and sync with the main app. Closing a sticky leaves its note in Notes. Open stickies return when Crumbs starts; their position and pin choice persist.
- Select text in a sticky and use **Create task from selection** to keep a precise source reference, just as in the main notes editor.
- Closing the main window hides it in the system tray so the shortcut and widget stay available. Use **… → Quit Crumbs** or Quit Crumbs in the tray menu to stop the application. This does not configure automatic launch at Windows sign-in.

The glass widget uses Windows acrylic blur on Windows 11 22H2 or later, with a translucent background fallback on other systems. Text keeps its normal opacity when adjusting the Glass slider. The windows share one local workspace; saves merge independent field changes and reject conflicting changes instead of silently replacing another window's edits.

The desktop app stores tasks and notes in `%APPDATA%/Crumbs/workspace.json`, using an atomic file replacement on save. **… → Show data folder** opens this location. Theme preferences live in the app's own profile. Export JSON for a portable backup; JSON is the restore format and includes precise passage references. Markdown is for reading in another editor and includes source quotes and offsets. Existing version-1 workspaces remain compatible. If you entered data in the earlier browser prototype, export its JSON and restore it in the desktop app; the app does not automatically read your browser profile.

## Checks

```powershell
npm install
npm test
```

Desktop tests launch real Electron apps in isolated data folders and check persistence across restart, the absence of a menu bar, native file dialogs, renderer isolation, widget opacity/pinning, sticky synchronization and source links, quick capture, and global-shortcut registration. Unit tests cover calendar boundaries, time validation, overlap layout, multi-window conflict handling, source-range movement/deletion, safe note rendering, and export preservation. The visual/browser suite checks both themes at 1440px and 390px, selection from raw and formatted notes, repeated passages, timed/date rescheduling, undo, search, and restore. It uses locally installed Microsoft Edge through Playwright and its own temporary development server. Tests do not populate your workspace or open startup widgets; startup behavior is checked in the regular desktop build. Screenshots are written to `output/previews/`.

There is no remote loading state: the initial view reads the local workspace synchronously. Empty lists, no search results, invalid imports, corrupt stored data, and write failures have explicit states. This version does not include reminders, recurrence, automatic backups, encryption, or device sync. The packaged build is a development distribution, without an installer or code signing.

`npm run dev:web` remains available only as a UI development harness.

See [the design review and undo instructions](review/DESIGN_REVIEW.md) for section diffs.
