// The only files the app's pages may load. The desktop crumbs:// handler serves this list only,
// never docs, packages, settings, or any other file in the app folder.
import path from 'node:path';
import {skinFiles} from '../src/pan-skins.js';
export const APP_FILES = new Set(['index.html','workspace.css','workspace.js','model.js','calendar.js','anchors.js','notes.js','schedule.js','week-view.js','sync.js','companion.html','companion.css','companion.js','attachments.js','screenshot-ui.js','screenshots.css','date-picker.js','date-picker.css','time-picker.js','time-picker.css','note-images.js','rich-note-editor.js','note-selection.js','note-formatting.js','note-document.js','image-markup.js','note-document.css','reminders.js','media-controls.js','media-controls.css','notification-inbox.js','notification-inbox.css','schedules.js','schedule-ui.js','schedule-ui.css','unlock.html','unlock.js','unlock.css','tag-input.js','tag-input.css','calendar-filters.js','all-day-reminder.js','task-color.js','task-color.css','sensitive-field.js','pan.html','pan.css','pan.js','pan-skins.js','pan-templates.js','pan-privacy.js','pan-brief.js',...skinFiles()]);
// Page addresses stay crumbs://app/<name> (saved page state is tied to them); on disk the pages live in src/
// and the artwork in assets/. Returns null for anything not on the list.
export const appFilePath = (root,name) => !APP_FILES.has(name) ? null : name.startsWith('assets/') ? path.join(root,...name.split('/')) : path.join(root,'src',name);
