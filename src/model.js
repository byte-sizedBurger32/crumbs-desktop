import {validSchedule,validTime} from './schedule.js';
import {validRoutine,routineLabel,validDate} from './schedules.js';
import {noteMarkdown} from './note-images.js';
import {validColor} from './task-color.js';
import {REMINDER_OPTIONS} from './reminders.js';
import {captureUrl,CAPTURE_ID,CAPTURE_DIGEST} from './capture-source.js';
import {reminderTime} from './standalone-reminders.js';
import {validPrivacy} from './pan-privacy.js';
import {validateAttachments,MAX_WORKSPACE_BYTES,screenshotMarkdown} from './attachments.js';
// Version 2 separates screenshots from the workspace file and stops 1.3 and earlier from opening, and then overwriting, newer data.
export const emptyData = () => ({ version: 2, tasks: [], notes: [], schedules: [] });
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export const newestFirst = (a,b)=>(Number.isFinite(b.updatedAt) ? b.updatedAt : 0)-(Number.isFinite(a.updatedAt) ? a.updatedAt : 0);
const validSourceHighlight = item => item.sourceHighlight === undefined ||
  (captureUrl(item.sourceUrl) && typeof item.sourceHighlight === 'string' && Array.from(item.sourceHighlight).length<=200);

export function validateData(value) {
  if (!value || ![1,2].includes(value.version) || !Array.isArray(value.tasks) || !Array.isArray(value.notes)) throw Error('Choose a Crumbs JSON export made by this version or earlier.');
  if(value.schedules!==undefined && !Array.isArray(value.schedules))throw Error('This export contains invalid schedules.');
  if (value.chromeCaptures !== undefined &&
      (!value.chromeCaptures || Object.getPrototypeOf(value.chromeCaptures) !== Object.prototype ||
       Object.entries(value.chromeCaptures).some(([id,digest])=>!CAPTURE_ID.test(id) || typeof digest!=='string' || !CAPTURE_DIGEST.test(digest)))) throw Error('This export contains invalid capture receipts.');
  if ([...value.tasks,...value.notes].some(item=>item?.sourceUrl !== undefined && !captureUrl(item.sourceUrl)) ||
      value.notes.some(note=>note?.plainText !== undefined && typeof note.plainText !== 'boolean')) throw Error('This export contains an invalid capture.');
  const ids = new Set(),imageIds = new Set();
  for (const item of [...value.tasks, ...value.notes, ...(value.schedules || [])]) {
    if (!item || typeof item.id !== 'string' || ids.has(item.id) || typeof item.title !== 'string' || !Array.isArray(item.tags) || item.tags.some(t => typeof t !== 'string')) throw Error('This export contains invalid or duplicate items.');
    ids.add(item.id);
    validateAttachments(item.attachments,imageIds);
    if (!validSourceHighlight(item) || (item.captureSources !== undefined && (!Array.isArray(item.captureSources) ||
        item.captureSources.some(source=>!source || !captureUrl(source.sourceUrl) || !validSourceHighlight(source))))) throw Error('This export contains an invalid capture source.');
  }
  if (value.notes.some(note=>note.quick!==undefined && typeof note.quick!=='boolean')) throw Error('This export contains an invalid sticky note.');
  if (value.reminders !== undefined && (!Array.isArray(value.reminders) || value.reminders.some(item=>{
    if (!item || !validSourceHighlight(item) || (item.deliveredAt!==undefined && (!Number.isFinite(item.deliveredAt) || item.deliveredAt<=0)) ||
        typeof item.id !== 'string' || ids.has(item.id) || !Number.isFinite(reminderTime(item.when)) ||
        typeof item.body !== 'string' || (item.sourceUrl === undefined ? item.body.length>2000 : !captureUrl(item.sourceUrl) || new TextEncoder().encode(item.body).length>16384) ||
        (item.title !== undefined && (typeof item.title !== 'string' || !item.title.trim() || item.title.length>500 || /[\r\n\t]/.test(item.title))) ||
        (item.itemId !== undefined && typeof item.itemId !== 'string')) return true;
    ids.add(item.id);
    return false;
  }))) throw Error('This export contains an invalid reminder.');
  for (const task of [...value.tasks,...(value.schedules || [])]) {
    const routine=(value.schedules || []).includes(task);
    if(routine && !validRoutine(task))throw Error('Schedules need weekdays, valid dates, and an end time later than the start.');
    if(!validColor(task.color))throw Error('Choose a valid task color.');
    if(task.archived!==undefined && (routine || typeof task.archived!=='boolean'))throw Error('This export contains an invalid archived task.');
    if(task.details!==undefined && typeof task.details!=='string')throw Error('Task details must be text.');
    if(!routine && task.startDate!==undefined && task.startDate!=='' && (!validDate(task.startDate) || !task.due || task.startDate>task.due))throw Error('A date range needs an end date on or after its first date.');
    if(task.reminderMinutes!==undefined && task.reminderMinutes!==null && !REMINDER_OPTIONS.includes(task.reminderMinutes))throw Error('Choose a valid task reminder.');
    if(task.allDayReminderTime!==undefined && (typeof task.allDayReminderTime!=='string' || task.allDayReminderTime && (!validTime(task.allDayReminderTime)||!task.due)))throw Error('An all-day reminder needs a valid time and due date.');
    if (!validSchedule(routine ? {...task,due:task.from} : task)) throw Error('Task times need a date and an end later than the start, within the same day.');
    if ((!routine && (typeof task.completed !== 'boolean' || !['none','low','medium','high'].includes(task.priority) || typeof task.due !== 'string' || (task.due && (!/^\d{4}-\d{2}-\d{2}$/.test(task.due) || Number.isNaN(Date.parse(task.due)) || new Date(task.due).toISOString().slice(0,10) !== task.due)))) || !Array.isArray(task.noteIds) || task.noteIds.some(id => !value.notes.some(n => n.id === id))) throw Error('This export contains an invalid task or note link.');
    if(task.passages!==undefined&&(!Array.isArray(task.passages)||task.passages.some(source=>!source||typeof source!=='object')))throw Error('This export contains invalid note passages.');
    for (const source of [task.source,...(task.passages || [])].filter(Boolean)) {
      const note = value.notes.find(n => n.id === source.noteId);
      if (!note || !task.noteIds.includes(source.noteId) || !Number.isInteger(source.start) || !Number.isInteger(source.end) || source.start < 0 || source.end < source.start || source.end > note.body.length || typeof source.quote !== 'string' || typeof source.originalQuote !== 'string' || typeof source.missing !== 'boolean' || (!source.missing && note.body.slice(source.start,source.end) !== source.quote)) throw Error('This export contains an invalid note passage reference.');
    }
    if(task.sourceImage!=null && (typeof task.sourceImage.noteId!=='string'||typeof task.sourceImage.imageId!=='string'))throw Error('This export contains an invalid screenshot reference.');
  }
  if (value.notes.some(n => typeof n.body !== 'string')) throw Error('This export contains an invalid note.');
  if(value.notes.some(n=>n.fontFamily!==undefined&&!['system','serif','mono'].includes(n.fontFamily)))throw Error('Choose a supported note font.');
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > MAX_WORKSPACE_BYTES) throw Error('This workspace exceeds 64 MB. Export a copy, then remove some screenshots to continue saving.');
  return { version: value.version, tasks: value.tasks, notes: value.notes,...(value.schedules!==undefined ? {schedules:value.schedules} : {}),
    ...(value.reminders !== undefined ? {reminders:value.reminders} : {}),
    ...(value.chromeCaptures ? {chromeCaptures:value.chromeCaptures} : {}) };
}
export function matching(data, query = '', tag = '') {
  const q = query.trim().toLocaleLowerCase();
  const matches = x => (!tag || x.tags.includes(tag)) && (!q || `${x.title} ${x.body || ''} ${x.details || ''} ${x.tags.join(' ')}`.toLocaleLowerCase().includes(q));
  return { tasks: data.tasks.filter(matches), notes: data.notes.filter(matches),schedules:(data.schedules || []).filter(matches) };
}
const escapeMarkdown = text => text.replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char])).replace(/[`*_[\]\\]/g,'\\$&');
const literalBlock = text => text.split(/\r?\n/).map(line=>'    '+line).join('\n');
export function markdownExport(data) {
  const reminders = (data.reminders || []).map(item=>[
    `- ${item.when.replace('T',' ')} · ${escapeMarkdown(item.title || 'Reminder')}${item.itemId ? ' · linked item '+item.itemId : ''}`,
    ...(item.body ? [literalBlock(item.body)] : []),
    ...(item.sourceUrl ? ['  Source URL: '+escapeMarkdown(item.sourceUrl)] : [])
  ].join('\n')).join('\n\n');
  const taskLines = data.tasks.map(t => `- [${t.completed ? 'x' : ' '}] ${t.sourceUrl ? escapeMarkdown(t.title) : t.title}${t.due ? (t.startDate && t.startDate!==t.due ? ` — ${t.startDate} to ${t.due}` : ` — due ${t.due}`) : ''}${t.priority !== 'none' ? ` — ${t.priority} priority` : ''}${t.archived ? ' — archived' : ''}${t.tags.length ? ` — ${t.tags.map(x => '#'+x).join(' ')}` : ''}\n  ID: ${t.id}${t.noteIds.length ? `\n  Linked notes: ${t.noteIds.join(', ')}` : ''}${t.source ? `\n  Source passage (${t.source.noteId}, ${t.source.start}:${t.source.end}${t.source.missing ? ', removed' : ''}): ${JSON.stringify(t.source.quote)}` : ''}`);
  return `# Crumbs\n\n## Tasks\n\n${taskLines.map((line,index)=>{const task=data.tasks[index];return line+(task.passages?.length?`\n  Additional passages: ${JSON.stringify(task.passages)}`:'')+(task.details?.trim() ? `\n  Details:\n${task.details.trim().split('\n').map(text=>`    ${text}`).join('\n')}` : '')+(task.startTime ? `\n  Time: ${task.startTime}–${task.endTime} (local time)` : '')+(task.allDayReminderTime && !task.startTime ? `\n  All-day reminder: ${task.allDayReminderTime} (local time)` : '')+(task.sourceUrl ? '\n  Source URL: '+escapeMarkdown(task.sourceUrl) : '')+(task.attachments?.length ? `\n\n${screenshotMarkdown(task)}` : '');}).join('\n')}\n\n${(data.schedules || []).length ? `## Schedule\n\n${data.schedules.map(item=>`### ${item.title}\n\nID: ${item.id}\n\n${item.frequency==='monthly'?'Monthly':item.frequency==='once'?'Date':'Weekly'}: ${routineLabel(item)}\nFrom: ${item.from}${item.until ? ` through ${item.until}` : ''}\nLinked notes: ${item.noteIds.join(', ')}${item.details?`\nDetails: ${item.details}`:''}${item.exceptions?`\nDate exceptions: ${JSON.stringify(item.exceptions)}`:''}${item.source ? `\nSource passage: ${JSON.stringify(item.source)}` : ''}\n`).join('\n')}\n` : ''}${reminders ? '## Reminders\n\n'+reminders+'\n' : ''}## Notes\n\n${data.notes.map(n => `### ${n.quick ? 'Sticky note · ' : ''}${n.title}\n\nID: ${n.id}\n\n${n.tags.map(t => '#'+t).join(' ')}\n\n${n.plainText ? literalBlock(n.body) : noteMarkdown(n)}${n.sourceUrl ? '\n\nSource URL\n\n'+literalBlock(n.sourceUrl) : ''}${n.attachments?.length ? `\n\n${screenshotMarkdown(n)}` : ''}`).join('\n\n')}\n`;
}
