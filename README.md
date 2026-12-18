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
- Today includes overdue tasks; All tasks includes undated and future tasks.
- Undo for task creation, completion, deletion, and restore (current session).
- Standalone notes and many-to-many task/note links, with autosave on every edit.
- Note formatting preview: headings, lists, checkboxes, HTTP(S) links, and inline code.
- Search across task titles, note titles and bodies, and tags. Sort tasks by date, priority, or title.
- Light and dark themes follow the system initially; an explicit choice persists.
- JSON export/restore and Markdown export. Restore validates data and asks before replacing the workspace.
- Native File/Edit/View menus, keyboard shortcuts, Save/Open file dialogs, and a single application instance.
- Compact application toolbar, aligned task columns, a properties pane, and independently scrolling workspace panes.
- Arrow keys move between list entries; Enter opens one; Delete removes it with undo. Right-click tasks and notes for native context menus.
- Desktop list/detail layout, with responsive layouts retained for narrow screens.

The desktop app stores tasks and notes in `%APPDATA%/Crumbs/workspace.json`, using an atomic file replacement on save. File → Show data folder opens this location. Theme preferences live in the app's own profile. Export JSON for a portable backup; JSON is the restore format. Markdown is for reading in another editor. If you entered data in the earlier browser prototype, export its JSON and restore it in the desktop app; the app does not automatically read your browser profile.

## Checks

```powershell
npm install
npm test
```

The desktop test launches the real Electron app in an isolated data folder and checks persistence across a full restart, native menus, and renderer isolation. The visual/browser suite uses locally installed Microsoft Edge through Playwright and its own temporary development server. Tests do not populate your workspace. Screenshots are written to `output/previews/`.

There is no remote loading state: the initial view reads the local workspace synchronously. Empty lists, no search results, invalid imports, corrupt stored data, and write failures have explicit states. This version does not include reminders, recurrence, automatic backups, encryption, or device sync. The packaged build is a development distribution, without an installer or code signing.

`npm run dev:web` remains available only as a UI development harness.

See [the design review and undo instructions](review/DESIGN_REVIEW.md) for section diffs.
