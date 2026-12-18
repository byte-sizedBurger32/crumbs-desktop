# Crumbs

A local task tracker with linked notes. No account, remote services, external fonts, or telemetry.

## Run

Requires Node.js. From this folder, run:

```powershell
npm start
```

Open http://localhost:4317. Keep the process running while using Crumbs. The app itself needs no package installation or internet connection. Use the same browser and address to return to your data. Set the `PORT` environment variable if needed; changing the address or port creates a separate browser storage location.

## First version

- Task capture, editing, due dates, priorities, shared tags, completion, and deletion.
- Today includes overdue tasks; All tasks includes undated and future tasks.
- Undo for task creation, completion, deletion, and restore (current session).
- Standalone notes and many-to-many task/note links, with autosave on every edit.
- Note formatting preview: headings, lists, checkboxes, HTTP(S) links, and inline code.
- Search across task titles, note titles and bodies, and tags. Sort tasks by date, priority, or title.
- Light and dark themes follow the system initially; an explicit choice persists.
- JSON export/restore and Markdown export. Restore validates data and asks before replacing the workspace.
- Mobile task and note editing at 390px, plus desktop list/detail layout.

Data is stored in this browser's localStorage on this device. Clearing browser data removes it. Export JSON to keep a portable backup; JSON is the restore format. Markdown is for reading in another editor. If a different tab changes the workspace, this tab blocks further saves and asks you to reload. Concurrent editing is not supported.

## Checks

```powershell
npm install
npm test
```

Start the app first. The test suite uses a locally installed Microsoft Edge in headless mode through Playwright. Tests use isolated browser profiles; they do not populate your workspace. Screenshots are written to `output/previews/`.

There is no remote loading state: the initial view reads local storage synchronously. Empty lists, no search results, invalid imports, corrupt stored data, and write failures have explicit states. This version does not include reminders, recurrence, automatic backups, encryption, or device sync.

See [the design review and undo instructions](review/DESIGN_REVIEW.md) for section diffs.
