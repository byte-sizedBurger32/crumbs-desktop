import {installNotificationInbox} from './notification-inbox.js';
import {installMediaControls} from './media-controls.js';
import {reminderOptions,reminderValue} from './reminders.js';
import {installTimePicker} from './time-picker.js';
import {installNoteDocument} from './note-document.js';
import {installImageMarkup} from './image-markup.js';
import {emptyData, today, validateData, matching, markdownExport} from './model.js';
import {dateKey, parseDay, addDays, monthDays, weekDays, shiftMonth} from './calendar.js';
import {textAnchor, moveAnchor} from './anchors.js';
import {renderNote} from './notes.js';
import {defaultEnd,validSchedule,timeRange,movedSchedule,currentTime,refreshClockDefaults,updateDefaultEnd} from './schedule.js';
import {weekHTML,positionWeekEvents} from './week-view.js';
import {mergeWorkspace} from './sync.js';
import {attachScreenshots,MAX_TRANSFER_BYTES} from './attachments.js';
import {ScreenshotDraft,attachmentGallery,installImageViewer} from './screenshot-ui.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const desktop = window.crumbsDesktop;
const state = {view:'calendar',date:today(),mode:'month',taskId:null,noteId:null,notePreview:false,tag:'',query:''};
let data = emptyData(), storageError = '', undoStack = [], selectedPassage = null, suppressSelection = false, pendingRestore;
document.body.classList.toggle('native-desktop',!!desktop);
try {
  if (desktop) { const result = desktop.loadWorkspace(); if (result.error) storageError = result.error; else data = validateData(result.data); }
  else { const saved = localStorage.getItem('crumbs.v1'); if (saved) data = validateData(JSON.parse(saved)); }
} catch { storageError = 'Saved data could not be read. Existing data has not been overwritten. Restore a JSON backup to continue.'; }
let savedBase = structuredClone(data), syncConflict = false;
const captureScreenshots = new ScreenshotDraft({zone:$('#capture'),container:$('#capture-media'),getNotes:()=>data.notes,onError:message=>notify(message)});
installImageViewer(()=>data);
$('#task-reminder').innerHTML=reminderOptions(0);
try {state.mode = localStorage.getItem('crumbs.calendarMode') === 'week' ? 'week' : 'month';$('#calendar-mode').value = state.mode;} catch {}
let theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try { theme = localStorage.getItem('crumbs.theme') || theme; } catch {}
function setTheme() {
  document.documentElement.dataset.theme = theme;
  $('#theme').textContent = theme === 'dark' ? 'Use light mode' : 'Use dark mode';
  desktop?.setTheme(theme);
}
setTheme();
function save() {
  if (storageError.startsWith('Saved data') || storageError.startsWith('Another window')) { showSaveState(); return; }
  try {
    if (desktop) { const result = desktop.saveWorkspace(data,savedBase); if (result.error) {syncConflict = !!result.conflict; throw Error(result.error);} data = result.data || data; savedBase = structuredClone(data); }
    else localStorage.setItem('crumbs.v1',JSON.stringify(data));
    storageError = '';
  } catch(error) { storageError = error.message || 'Changes could not be saved. Export your workspace before closing Crumbs.'; }
  showSaveState();
}
function showSaveState() { $('#save-state').textContent = storageError; $('#storage-status').textContent = storageError ? 'Save needs attention' : 'On this device'; }
function checkpoint() { undoStack.push(structuredClone(data)); if (undoStack.length > 40) undoStack.shift(); }
let noticeTimer;
function dismissNotice() { clearTimeout(noticeTimer); $('#notice').hidden = true; }
function notify(message, undo = false) {
  clearTimeout(noticeTimer);
  $('#notice span').textContent = message; $('#undo').hidden = !undo; $('#notice').hidden = false;
  noticeTimer = setTimeout(dismissNotice,undo ? 8000 : 5000);
}
function commit(message) { save(); render(); if (message) notify(message,true); }
function taskById(id) { return data.tasks.find(task => task.id === id); }
function noteById(id) { return data.notes.find(note => note.id === id); }
function shortDate(value) { return value ? parseDay(value).toLocaleDateString(undefined,{month:'short',day:'numeric'}) : 'No date'; }
function fullDate(value) { return parseDay(value).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}); }
function taskRow(task) {
  return `<div class="task-row ${task.completed ? 'is-complete' : ''}"><input class="task-check" type="checkbox" data-complete="${escape(task.id)}" aria-label="Complete ${escape(task.title)}" ${task.completed ? 'checked' : ''}><button class="task-open" data-task="${escape(task.id)}"><span>${escape(task.title || 'Untitled task')}</span><small>${escape([task.due ? shortDate(task.due) : '',task.startTime ? timeRange(task) : '',...task.tags,task.noteIds.length ? 'Linked note' : ''].filter(Boolean).join(' · '))}</small></button>${task.priority === 'high' ? '<span class="priority-dot" title="High priority" aria-label="High priority"></span>' : ''}</div>`;
}
function taskGroup(title,tasks,empty = '') {
  return `<section class="agenda-group"><h3>${escape(title)}<span>${tasks.length}</span></h3>${tasks.map(taskRow).join('') || `<p class="quiet">${escape(empty)}</p>`}</section>`;
}
function openTask(id) { if (!taskById(id)) return; state.taskId = id; renderRight(); }
function openNotificationTask(id) {
  const task = taskById(id); if (!task) return;
  state.view = 'calendar'; state.date = task.due || today(); state.query = ''; state.tag = '';
  $('#search').value = ''; $('#capture').hidden = true; hideSelection(); closeSettings();
  render(); openTask(id); $('#edit-task-title').focus();
}
function openNote(id) {
  if (!noteById(id)) return;
  state.view = 'notes'; state.noteId = id; state.taskId = null; state.query = ''; state.tag = ''; $('#search').value = ''; hideSelection(); render();
}
function navigate(view) {
  state.view = view; state.taskId = null; state.tag = ''; state.query = ''; $('#search').value = ''; $('#capture').hidden = true; hideSelection(); render();
}
function render() {
  if (state.taskId && !taskById(state.taskId)) state.taskId = null;
  const searching = !!state.query.trim();
  document.body.dataset.view = searching ? 'search' : state.view;
  $('#location').textContent = searching ? 'Search' : ({calendar:'Calendar',notes:'Notes',tasks:'All tasks',completed:'Completed'}[state.view]);
  document.querySelectorAll('[data-view]').forEach(button => { if (button.dataset.view === state.view && !searching && !state.tag) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current'); });
  const isCalendar = state.view === 'calendar' && !searching && !state.tag;
  const isNotes = state.view === 'notes' && !searching && !state.tag;
  $('#calendar').hidden = !isCalendar; $('#calendar-controls').hidden = !isCalendar;
  $('#task-controls').hidden = isCalendar || isNotes;
  $('#note-workspace').hidden = !isNotes; $('#list').hidden = isCalendar || isNotes;
  $('#page-title').textContent = isCalendar ? (state.mode === 'month' ? parseDay(state.date).toLocaleDateString(undefined,{month:'long',year:'numeric'}) : `${shortDate(weekDays(state.date)[0])} – ${shortDate(weekDays(state.date)[6])}`) : searching ? 'Search results' : state.tag || ({notes:'Notes',tasks:'All tasks',completed:'Completed'}[state.view]);
  const tags = [...new Set([...data.tasks,...data.notes].flatMap(item => item.tags))].sort();
  $('#tags').innerHTML = tags.map(tag => `<button data-tag="${escape(tag)}" class="${state.tag === tag ? 'active' : ''}"><span aria-hidden="true">#</span>${escape(tag)}</button>`).join('') || '<p class="quiet">No tags yet</p>';
  $('#item-count').textContent = `${data.tasks.filter(task => !task.completed).length} open tasks`;
  renderMiniCalendar();
  if (isCalendar) renderCalendar();
  else if (isNotes) renderNotes();
  else renderList();
  renderRight(); showSaveState();
}
function renderMiniCalendar() {
  const month = state.date.slice(0,7);
  $('#mini-calendar').innerHTML = `<div class="mini-heading"><span>${escape(parseDay(state.date).toLocaleDateString(undefined,{month:'long',year:'numeric'}))}</span><button data-period="-1" aria-label="Previous month">‹</button><button data-period="1" aria-label="Next month">›</button></div><div class="mini-grid">${['M','T','W','T','F','S','S'].map(day=>`<span>${day}</span>`).join('')}${monthDays(state.date).map(day=>`<button data-day="${day}" aria-label="${escape(fullDate(day))}" class="${day === state.date ? 'selected' : ''} ${day === today() ? 'today' : ''} ${day.startsWith(month) ? '' : 'outside'}">${parseDay(day).getDate()}</button>`).join('')}</div>`;
}
function renderCalendar() {
  if (state.mode === 'week') {
    const scroll = innerWidth <= 700 && $('#calendar').classList.contains('hourly-week') ? $('#calendar').scrollTop : $('#week-scroll')?.scrollTop ?? 8*64-12;
    const horizontal = $('#calendar').classList.contains('hourly-week') ? $('#calendar').scrollLeft : null;
    $('#calendar').className = 'week hourly-week'; $('#calendar').innerHTML = weekHTML(state.date,data.tasks,today());
    positionWeekEvents($('#calendar'));
    if (innerWidth <= 700) {$('#calendar').scrollTop = scroll;$('#calendar').scrollLeft = horizontal ?? 4*95;}else $('#week-scroll').scrollTop = scroll;
    return;
  }
  if ($('#calendar').classList.contains('hourly-week')) {$('#calendar').scrollTop = 0;$('#calendar').scrollLeft = 0;}
  const days = state.mode === 'month' ? monthDays(state.date) : weekDays(state.date);
  $('#calendar').className = state.mode;
  $('#calendar').innerHTML = `<div class="weekday-row">${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map(day=>`<span><span class="weekday-full">${day}</span><span class="weekday-short">${day.slice(0,1)}</span></span>`).join('')}</div><div class="calendar-grid">${days.map(day => {
    const tasks = data.tasks.filter(task => task.due === day).sort((a,b)=>Number(a.completed)-Number(b.completed) || (a.startTime || '').localeCompare(b.startTime || ''));
    const limit = state.mode === 'week' ? tasks.length : 3;
    return `<div class="calendar-day ${day === state.date ? 'selected-day' : ''} ${day.slice(0,7) === state.date.slice(0,7) ? '' : 'outside-month'}" data-calendar-day="${day}"><div class="day-heading"><button class="day-number ${day === today() ? 'is-today' : ''}" data-day="${day}" aria-label="Select ${escape(fullDate(day))}">${parseDay(day).getDate()}</button><button class="day-add" data-add-day="${day}" aria-label="Add task on ${escape(fullDate(day))}">+</button></div>${tasks.slice(0,limit).map(task=>`<button class="calendar-task ${task.completed ? 'is-complete' : ''} ${task.priority === 'high' ? 'high' : ''}" draggable="true" data-task="${escape(task.id)}" title="${escape(task.title)}"><span class="event-dot"></span>${escape(task.title || 'Untitled task')}</button>`).join('')}${tasks.length > limit ? `<button class="more-tasks" data-day="${day}">${tasks.length-limit} more</button>` : ''}</div>`;
  }).join('')}</div>`;
}
function renderList() {
  const found = matching(data,state.query,state.tag), searching = !!state.query.trim();
  const rank = {high:0,medium:1,low:2,none:3}, sort = $('#task-sort').value;
  const tasks = found.tasks.filter(task => searching || state.tag || (state.view === 'completed' ? task.completed : !task.completed)).sort((a,b)=>sort === 'title' ? a.title.localeCompare(b.title) : sort === 'priority' ? rank[a.priority]-rank[b.priority] || a.title.localeCompare(b.title) : (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title));
  const notes = searching || state.tag ? found.notes : [];
  $('#list').innerHTML = tasks.map(taskRow).join('') + notes.map(note=>`<button class="note-result" data-note="${escape(note.id)}"><span>Note</span><strong>${escape(note.title || 'Untitled note')}</strong><p>${escape(note.body.slice(0,160))}</p></button>`).join('') || `<div class="empty"><h2>${searching ? 'No matches' : state.view === 'completed' ? 'No completed tasks yet' : 'No tasks here yet'}</h2><p>${searching ? 'Try another title, tag, or phrase from a note.' : 'Add a task when you’re ready.'}</p></div>`;
}
function renderRight() {
  const task = taskById(state.taskId);
  $('#summary').hidden = !!task; $('#editor').hidden = !task;
  if (task) { if ($('#editor').dataset.taskId !== task.id) renderTaskEditor(); return; }
  $('#editor').dataset.taskId = '';
  const open = data.tasks.filter(task=>!task.completed);
  if (state.view === 'notes' && noteById(state.noteId)) {
    const note = noteById(state.noteId), linked = data.tasks.filter(task=>task.noteIds.includes(note.id));
    $('#summary').innerHTML = `<div class="summary-heading"><p>Connected to this note</p><h2>Tasks</h2></div>${taskGroup('Linked tasks',linked,'Create a task from a passage, or connect an existing task below.')}<label class="connect-label">Connect an existing task<select id="connect-task"><option value="">Choose a task…</option>${data.tasks.filter(task=>!task.noteIds.includes(note.id)).map(task=>`<option value="${escape(task.id)}">${escape(task.title)}</option>`).join('')}</select></label>`;
  } else {
    const onDate = data.tasks.filter(task=>task.due === state.date), done = onDate.filter(task=>task.completed).length;
    $('#summary').innerHTML = `<div class="summary-heading"><p>${escape(parseDay(state.date).toLocaleDateString(undefined,{weekday:'long'}))}</p><h2>${escape(parseDay(state.date).toLocaleDateString(undefined,{month:'long',day:'numeric'}))}</h2><span>${onDate.length-done} open${done ? ` · ${done} completed` : ''}</span></div>${taskGroup('On this day',onDate,'Nothing scheduled.')}<button class="agenda-add" data-add-day="${state.date}">+ Add task for this day</button>${taskGroup('Overdue',open.filter(task=>task.due && task.due < today() && task.due !== state.date),'You’re up to date.')}${taskGroup('No date',open.filter(task=>!task.due),'All open tasks have a date.')}`;
  }
}
function renderTaskEditor() {
  const task = taskById(state.taskId); if (!task) { renderRight(); return; }
  $('#editor').dataset.taskId = task.id;
  $('#summary').hidden = true; $('#editor').hidden = false;
  const source = task.source, sourceNote = source && noteById(source.noteId);
  $('#editor').innerHTML = `<div class="pane-heading"><span>Task details</span><button data-close-task class="icon-button" aria-label="Close details">×</button></div><label class="task-completion"><input type="checkbox" class="task-check" data-complete="${escape(task.id)}" ${task.completed ? 'checked' : ''}>Completed</label><label class="sr-only" for="edit-task-title">Task title</label><textarea id="edit-task-title" data-task-field="title" class="task-title" maxlength="500" rows="3">${escape(task.title)}</textarea><div class="task-properties"><label>Due date<input type="date" data-task-field="due" value="${escape(task.due)}"></label><label>Priority<select data-task-field="priority">${['none','low','medium','high'].map(priority=>`<option value="${priority}" ${task.priority === priority ? 'selected' : ''}>${priority[0].toUpperCase()+priority.slice(1)}</option>`).join('')}</select></label><label>Tags<input data-task-field="tags" value="${escape(task.tags.join(', '))}" placeholder="Separate with commas"></label></div>${sourceNote ? `<section class="source-section"><h3>From a passage</h3><button class="source-link" data-passage="${escape(task.id)}">${escape(sourceNote.title || 'Untitled note')} <span aria-hidden="true">↗</span></button><blockquote class="source-quote">${escape(source.quote)}</blockquote><p class="quiet">${source.missing ? 'This passage was removed. The original reference is kept here.' : 'Opens the exact passage in your note.'}</p></section>` : ''}<section class="task-notes"><h3>Linked notes</h3>${task.noteIds.map(noteById).filter(Boolean).map(note=>`<div class="linked-note-row"><button data-note="${escape(note.id)}">${escape(note.title || 'Untitled note')}</button><button data-unlink="${escape(note.id)}" class="icon-button" aria-label="Unlink ${escape(note.title)}">×</button></div>`).join('')}<select id="connect-note" aria-label="Link an existing note"><option value="">Link an existing note…</option>${data.notes.filter(note=>!task.noteIds.includes(note.id)).map(note=>`<option value="${escape(note.id)}">${escape(note.title || 'Untitled note')}</option>`).join('')}</select><button class="text-button" id="task-to-note">+ Create linked note</button></section><button class="delete-button" id="delete-task">Delete task</button>`;
  $('.task-properties').insertAdjacentHTML('beforeend',`<label class="all-day-setting">All day<input id="task-all-day" type="checkbox" ${task.startTime ? '' : 'checked'}></label><div id="time-properties" ${task.startTime ? '' : 'hidden'}><label>Start<input type="time" data-task-field="startTime" value="${escape(task.startTime || '')}"></label><label>End<input type="time" data-task-field="endTime" value="${escape(task.endTime || '')}"></label><label>Reminder<select data-task-field="reminderMinutes" aria-label="Task reminder">${reminderOptions(task.reminderMinutes===null ? null : task.reminderMinutes ?? 0)}</select></label></div>`);
  $('#delete-task').insertAdjacentHTML('beforebegin',attachmentGallery(task));
}
function renderNotes() {
  if (!noteById(state.noteId)) state.noteId = data.notes[0]?.id || null;
  $('#note-list').innerHTML = `<div class="note-list-heading"><span>${data.notes.length} ${data.notes.length === 1 ? 'note' : 'notes'}</span><button data-new-note class="icon-button" aria-label="Create note">+</button></div>${data.notes.map(note=>`<button class="note-list-item ${note.id === state.noteId ? 'selected' : ''}" data-note="${escape(note.id)}"><strong>${escape(note.title || 'Untitled note')}</strong><span>${escape(note.body.split('\n').find(line=>line.trim()) || (note.attachments?.length ? `${note.attachments.length} screenshot${note.attachments.length === 1 ? '' : 's'}` : 'Empty note'))}</span></button>`).join('')}`;
  const note = noteById(state.noteId), doc = $('#note-document');
  if (!note) { doc.dataset.noteId = ''; doc.innerHTML = '<div class="empty"><h2>Room to think</h2><p>Keep your notes here and turn a passage into a task.</p><button data-new-note>Write a note</button></div>'; return; }
  if (doc.dataset.noteId === note.id) {syncNoteImages(note);return;}
  doc.dataset.noteId = note.id;
  doc.innerHTML = `<div class="document-toolbar"><button id="note-to-task" class="text-button">Create task</button><button id="toggle-preview" class="text-button" aria-pressed="${state.notePreview}">${state.notePreview ? 'Edit' : 'Preview'}</button><span></span><button id="delete-note" class="icon-button" aria-label="Delete note"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12M8 3h4M6 5l1 12h6l1-12M9 8v6m2-6v6"/></svg></button></div><label class="sr-only" for="note-title">Note title</label><input id="note-title" class="note-title" data-note-field="title" value="${escape(note.title)}" placeholder="Untitled note" maxlength="500"><label class="note-tags">Tags<input data-note-field="tags" value="${escape(note.tags.join(', '))}" placeholder="Separate with commas"></label><label class="sr-only" for="note-body">Note</label><textarea id="note-body" data-note-field="body" placeholder="Start writing…" spellcheck="true" ${state.notePreview ? 'hidden' : ''}>${escape(note.body)}</textarea><div id="note-preview" aria-label="Formatted note" ${state.notePreview ? '' : 'hidden'}>${renderNote(note.body,note.attachments)}</div>`;
  if (desktop) {const button = document.createElement('button');button.id = 'float-note';button.className = 'text-button';button.textContent = 'Float as sticky';button.onclick = ()=>desktop.action('float-note',{noteId:note.id});$('.document-toolbar').insertBefore(button,$('.document-toolbar>span'));}
  doc.insertAdjacentHTML('beforeend','<div id="note-images"></div>');syncNoteImages(note);
}
function syncNoteImages(note) {const host = $('#note-images');if (!host) return;const ids = JSON.stringify((note.attachments || []).map(image=>[image.id,image.annotatedDataUrl || image.dataUrl]));if (host.dataset.images === ids) return;host.dataset.images = ids;host.innerHTML = attachmentGallery(note);}
function newNote(taskId) {
  checkpoint(); const task = taskById(taskId);
  const note = {id:crypto.randomUUID(),title:task?.title || 'Untitled note',body:'',tags:task ? [...task.tags] : []};
  data.notes.unshift(note); if (task) task.noteIds.push(note.id);
  state.notePreview = false; save(); openNote(note.id); $('#note-title').focus(); $('#note-title').select();
}
function createTask(title,due = '',noteId = null,source = null,schedule = {},screenshots = null) {
  const next = structuredClone(data),note = noteById(noteId);
  const task = {id:crypto.randomUUID(),title:title.trim().replace(/\s+/g,' ').slice(0,500) || 'Untitled task',due,...schedule,priority:'none',completed:false,tags:note ? [...note.tags] : [],noteIds:note ? [note.id] : []};
  if (source) task.source = source;
  attachScreenshots(next,task,screenshots);next.tasks.push(task);validateData(next);checkpoint();data = next;state.taskId = task.id;save();render();renderTaskEditor();notify(source ? 'Task created from passage' : 'Task created',true);
  return task;
}
function showCapture(day = state.view === 'calendar' ? state.date : '',time = '') {
  if (state.view === 'notes' || state.view === 'completed' || state.query) navigate('calendar');
  delete $('#task-start').dataset.clockDefault;delete $('#task-end').dataset.clockDefault;$('#task-end').dataset.autoEnd='true';$('#task-date').value = day; $('#task-start').value = time; $('#task-end').value = time ? defaultEnd(time) : ''; $('#capture').hidden = false; $('#task-title').focus();
}
function hideSelection() { $('#selection-menu').hidden = true; selectedPassage = null; }
function inspectSelection(event) {
  const input = $('#note-body'), note = noteById(state.noteId);
  if (suppressSelection || !input || !note || document.activeElement !== input) return;
  const {selectionStart:start,selectionEnd:end} = input;
  if (end <= start || !note.body.slice(start,end).trim()) { hideSelection(); return; }
  selectedPassage = {noteId:note.id,start,end,body:note.body};
  $('#selection-excerpt').textContent = note.body.slice(start,end).trim();
  const bounds = input.getBoundingClientRect();
  const x = Number.isFinite(event?.clientX) && event.clientX > 0 ? event.clientX : bounds.left+30;
  const y = Number.isFinite(event?.clientY) && event.clientY > 0 ? event.clientY : bounds.top+25;
  $('#selection-menu').style.left = `${Math.max(10,Math.min(innerWidth-286,x))}px`;
  $('#selection-menu').style.top = `${Math.max(58,Math.min(innerHeight-110,y+15))}px`;
  $('#selection-menu').hidden = false;
}
function taskFromSelection() {
  const selection = selectedPassage, note = selection && noteById(selection.noteId);
  if (!note || selection.body !== note.body) { hideSelection(); return; }
  const source = textAnchor(note.id,note.body,selection.start,selection.end);
  const title = selection.visibleText || source.quote;
  hideSelection(); createTask(title,'',note.id,source);
}
function openPassage(taskId) {
  const task = taskById(taskId), source = task?.source, note = source && noteById(source.noteId);
  if (!note) return;
  state.view = 'notes'; state.noteId = note.id; state.taskId = task.id; state.query = ''; state.tag = ''; state.notePreview = false; $('#search').value = '';
  if ($('#note-body')?.hidden) $('#note-document').dataset.noteId = '';
  render(); hideSelection(); suppressSelection = true;
  const input = $('#note-body'); input.focus(); input.setSelectionRange(source.start,source.end);
  const before = note.body.slice(0,source.start), lineHeight = parseFloat(getComputedStyle(input).lineHeight) || 28;
  const lineCount = before.split('\n').reduce((sum,line)=>sum+Math.max(1,Math.ceil(line.length/Math.max(20,Math.floor(input.clientWidth/8)))),0);
  input.scrollTop = Math.max(0,(lineCount-3)*lineHeight);
  setTimeout(()=>{suppressSelection = false;},100);
  if (source.missing) notify('The source passage was removed. Its original text is kept in the task.');
}
function removeTask(id) { if (!taskById(id)) return; checkpoint(); data.tasks = data.tasks.filter(task=>task.id !== id); if (state.taskId === id) state.taskId = null; commit('Task deleted'); }
function removeNote(id) {
  if (!noteById(id)) return; checkpoint(); data.notes = data.notes.filter(note=>note.id !== id);
  data.tasks.forEach(task=>{task.noteIds = task.noteIds.filter(noteId=>noteId !== id); if (task.source?.noteId === id) delete task.source;});
  state.noteId = null; $('#note-document').dataset.noteId = ''; hideSelection(); commit('Note deleted'); renderTaskEditorIfOpen();
}
function renderTaskEditorIfOpen() { if (taskById(state.taskId)) renderTaskEditor(); }

document.addEventListener('click',event=>{
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) navigate(button.dataset.view);
  if (button.dataset.task) openTask(button.dataset.task);
  if (button.dataset.note) openNote(button.dataset.note);
  if (button.dataset.passage) openPassage(button.dataset.passage);
  if (button.dataset.day) { state.date = button.dataset.day; state.taskId = null; if (state.view !== 'calendar') state.view = 'calendar'; state.query = ''; state.tag = ''; $('#search').value = ''; render(); }
  if (button.dataset.addDay) { state.date = button.dataset.addDay; const time = button.dataset.addTime || ''; render(); showCapture(button.dataset.addDay,time); }
  if (button.dataset.period) { state.date = shiftMonth(state.date,Number(button.dataset.period)); render(); }
  if (button.hasAttribute('data-new-note')) newNote();
  if (button.hasAttribute('data-close-task')) { state.taskId = null; renderRight(); }
  if (button.hasAttribute('data-tag')) { state.tag = button.dataset.tag; state.view = 'tasks'; state.taskId = null; state.query = ''; $('#search').value = ''; render(); }
  if (button.dataset.unlink) { const task = taskById(state.taskId); checkpoint(); task.noteIds = task.noteIds.filter(id=>id !== button.dataset.unlink); if (task.source?.noteId === button.dataset.unlink) delete task.source; commit(); renderTaskEditor(); }
  if (button.id === 'task-to-note') newNote(state.taskId);
  if (button.id === 'note-to-task') { const note = noteById(state.noteId); createTask(note.title,'',note.id,note.body.trim() ? textAnchor(note.id,note.body,0,note.body.length) : null); }
  if (button.id === 'delete-task') removeTask(state.taskId);
  if (button.id === 'delete-note') removeNote(state.noteId);
  if (button.id === 'toggle-preview') {state.notePreview = !state.notePreview; hideSelection(); $('#note-document').dataset.noteId = ''; renderNotes();}
  if (button.dataset.deleteImage) {
    checkpoint();for (const item of [...data.tasks,...data.notes]) if (item.attachments?.some(image=>image.id === button.dataset.deleteImage)) item.attachments = item.attachments.filter(image=>image.id !== button.dataset.deleteImage);
    commit('Screenshot removed');renderTaskEditorIfOpen();
  }
});
document.addEventListener('change',event=>{
  const input = event.target;
  if (input.id === 'task-all-day') {
    checkpoint(); const task = taskById(state.taskId);
    if (input.checked) {task.startTime = ''; task.endTime = '';}
    else {const start=currentTime();if(defaultEnd(start)<=start){input.checked=true;notify('Choose a later date or keep this task all day at the end of the day.');return;}task.due ||= state.date; task.startTime = start; task.endTime = defaultEnd(start);}
    commit(); renderTaskEditor();
  }
  if (input.dataset.complete) { const task = taskById(input.dataset.complete); checkpoint(); task.completed = input.checked; commit(task.completed ? 'Task completed' : 'Task reopened'); renderTaskEditorIfOpen(); }
  if (input.id === 'connect-note' && input.value) { checkpoint(); taskById(state.taskId).noteIds.push(input.value); commit(); renderTaskEditor(); }
  if (input.id === 'connect-task' && input.value) { checkpoint(); taskById(input.value).noteIds.push(state.noteId); commit(); }
  if (input.hasAttribute('data-preview-check')) {
    const note = noteById(state.noteId), offset = Number(input.dataset.previewCheck); checkpoint();
    const body = note.body.slice(0,offset)+(input.checked ? 'x' : ' ')+note.body.slice(offset+1);
    data.tasks.forEach(task=>{if (task.source?.noteId === note.id) task.source = moveAnchor(task.source,note.body,body);});
    note.body = body; $('#note-body').value = body; save(); render(); renderTaskEditorIfOpen();
  }
});
document.addEventListener('focusin',event=>{ if (event.target.dataset.taskField || event.target.dataset.noteField) checkpoint(); });
document.addEventListener('input',event=>{
  const input = event.target, taskField = input.dataset.taskField, noteField = input.dataset.noteField;
  if (taskField) {
    const task = taskById(state.taskId), candidate = {...task}; input.setCustomValidity('');
    candidate[taskField] = taskField === 'reminderMinutes' ? reminderValue(input.value) : taskField === 'tags' ? [...new Set(input.value.split(',').map(tag=>tag.trim()).filter(Boolean))] : input.value;
    if (taskField === 'due' && !input.value) {candidate.startTime = ''; candidate.endTime = '';}
    if (taskField === 'startTime' && input.value) {candidate.due ||= state.date; if (!candidate.endTime || candidate.endTime <= input.value) candidate.endTime = defaultEnd(input.value);}
    if (!validSchedule(candidate)) {input.setCustomValidity('Choose an end time later than the start time, on the same day.'); input.reportValidity(); return;}
    Object.assign(task,candidate); save(); render();
    if (taskField === 'startTime') $('[data-task-field=endTime]').value = task.endTime;
    if (taskField === 'due' && !task.due) renderTaskEditor();
  }
  if (noteField) {
    const note = noteById(state.noteId);
    if (noteField === 'body') { data.tasks.forEach(task=>{if (task.source?.noteId === note.id) task.source = moveAnchor(task.source,note.body,input.value);}); hideSelection(); }
    note[noteField] = noteField === 'tags' ? [...new Set(input.value.split(',').map(tag=>tag.trim()).filter(Boolean))] : input.value;
    if (noteField === 'body') $('#note-preview').innerHTML = renderNote(note.body,note.attachments);
    save(); render(); renderTaskEditorIfOpen();
  }
});
['mouseup','keyup','select'].forEach(type=>document.addEventListener(type,event=>{if (event.target.id === 'note-body') inspectSelection(event);}));
function inspectPreviewSelection(event) {
  const selection = window.getSelection(), preview = $('#note-preview'), note = noteById(state.noteId);
  if (!preview || !note) return;
  if (selection.isCollapsed || !selection.rangeCount) {hideSelection(); return;}
  const range = selection.getRangeAt(0);
  if (!preview.contains(range.startContainer) || !preview.contains(range.endContainer)) return;
  function sourceOffset(node,offset) {
    const element = (node.nodeType === Node.TEXT_NODE ? node.parentElement : node).closest('[data-text-start]');
    if (!element) return null;
    const prefix = document.createRange(); prefix.selectNodeContents(element); prefix.setEnd(node,offset);
    return Number(element.dataset.textStart)+prefix.toString().length;
  }
  const start = sourceOffset(range.startContainer,range.startOffset), end = sourceOffset(range.endContainer,range.endOffset);
  if (start == null || end == null || end <= start) return;
  selectedPassage = {noteId:note.id,start,end,body:note.body,visibleText:selection.toString()};
  const rect = range.getBoundingClientRect();
  $('#selection-excerpt').textContent = selection.toString();
  $('#selection-menu').style.left = `${Math.max(10,Math.min(innerWidth-286,event?.clientX || rect.left))}px`;
  $('#selection-menu').style.top = `${Math.max(58,Math.min(innerHeight-110,(event?.clientY || rect.bottom)+12))}px`;
  $('#selection-menu').hidden = false;
}
['mouseup','keyup'].forEach(type=>document.addEventListener(type,event=>{if (event.target.closest('#note-preview')) inspectPreviewSelection(event);}));
$('#selection-to-task').addEventListener('pointerdown',event=>event.preventDefault());
$('#selection-to-task').onclick = taskFromSelection;
document.addEventListener('pointerdown',event=>{
  if (!event.target.closest('#selection-menu') && event.target.id !== 'note-body') hideSelection();
  if (!event.target.closest('#settings') && !event.target.closest('#settings-toggle')) closeSettings();
});
$('#calendar').addEventListener('dblclick',event=>{if (!event.target.closest('[data-task]')) { const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay; if (day) showCapture(day,event.target.closest('[data-add-time]')?.dataset.addTime || ''); }});
$('#calendar').addEventListener('click',event=>{
  if (event.target.closest('button')) return;
  const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay; if (!day) return;
  const sameMonth = day.slice(0,7) === state.date.slice(0,7); state.date = day; state.taskId = null;
  if (!sameMonth) {render(); return;}
  document.querySelectorAll('[data-calendar-day]').forEach(cell=>cell.classList.toggle('selected-day',cell.dataset.calendarDay === day));
  renderMiniCalendar(); renderRight();
});
$('#calendar').addEventListener('dragstart',event=>{ const id = event.target.closest('[data-task]')?.dataset.task; if (id) { event.dataTransfer.setData('text/plain',id); event.dataTransfer.effectAllowed = 'move'; }});
$('#calendar').addEventListener('dragover',event=>{ if (event.target.closest('[data-calendar-day]')) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }});
$('#calendar').addEventListener('drop',event=>{
  const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay, task = taskById(event.dataTransfer.getData('text/plain'));
  if (!day || !task) return; event.preventDefault();const candidate = {...task,due:day};
  const timeline = event.target.closest('.timeline-day');
  if (timeline) {
    const value = event.target.closest('[data-add-time]')?.dataset.addTime || (()=>{const value = Math.max(0,Math.min(1410,Math.floor((event.clientY-timeline.getBoundingClientRect().top)/32)*30));return `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;})();
    try {Object.assign(candidate,movedSchedule(task,value));} catch(error) {notify(error.message);return;}
  } else if (event.target.closest('[data-all-day]')) {candidate.startTime = '';candidate.endTime = '';}
  checkpoint();Object.assign(task,candidate);state.date = day;commit('Task rescheduled');renderTaskEditorIfOpen();
});
$('#capture').onsubmit = event=>{
  event.preventDefault(); const title = $('#task-title').value.trim(); if (!title) return;
  refreshClockDefaults($('#capture'));
  const startTime = $('#task-start').value, endTime = $('#task-end').value || (startTime ? defaultEnd(startTime) : ''), due = $('#task-date').value;
  $('#task-end').setCustomValidity('');
  if (!validSchedule({due,startTime,endTime})) {$('#task-end').setCustomValidity('Choose a date, start time, and a later end time.');$('#task-end').reportValidity();return;}
  try {createTask(title,due,null,null,{startTime,endTime,reminderMinutes:reminderValue($('#task-reminder').value)},captureScreenshots.value());} catch(error) {notify(error.message);return;}
  captureScreenshots.clear();$('#task-title').value = '';$('#capture').hidden = true;
};
$('#task-start').oninput = ()=>{if($('#task-start').value)$('#task-date').value ||= today();updateDefaultEnd($('#task-start'),$('#task-end'));$('#task-end').setCustomValidity('');};
$('#task-end').oninput = ()=>$('#task-end').setCustomValidity('');
$('#capture-close').onclick = ()=>{$('#capture').hidden = true;};
$('#new-task').onclick = ()=>showCapture(); $('#new-note').onclick = ()=>newNote();
$('#search').oninput = event=>{state.query = event.target.value; $('#capture').hidden = true; hideSelection(); render();};
$('#previous').onclick = ()=>{state.date = state.mode === 'month' ? shiftMonth(state.date,-1) : addDays(state.date,-7); render();};
$('#next').onclick = ()=>{state.date = state.mode === 'month' ? shiftMonth(state.date,1) : addDays(state.date,7); render();};
$('#today').onclick = ()=>{state.date = today(); state.taskId = null; render();};
$('#calendar-mode').onchange = event=>{state.mode = event.target.value;try {localStorage.setItem('crumbs.calendarMode',state.mode);} catch {}render();};
$('#task-sort').onchange = renderList;
$('#sidebar-toggle').onclick = ()=>document.body.classList.toggle('sidebar-collapsed');
function closeSettings() { $('#settings').hidden = true; $('#settings-toggle').setAttribute('aria-expanded','false'); }
$('#settings-toggle').onclick = ()=>{const open = $('#settings').hidden; $('#settings').hidden = !open; $('#settings-toggle').setAttribute('aria-expanded',String(open));};
$('#theme').onclick = ()=>{theme = theme === 'dark' ? 'light' : 'dark'; try {localStorage.setItem('crumbs.theme',theme);} catch {} setTheme(); closeSettings();};
$('#data-folder').hidden = !desktop; $('#data-folder').onclick = ()=>{desktop?.showDataFolder(); closeSettings();};
for (const id of ['open-widget','new-sticky','open-quick','quick-access-settings','notification-settings','quit-app']) $('#'+id).hidden = !desktop;
if (desktop) {
  const applySettings = settings=>{
    $('#main-pin').hidden = false;$('#main-pin').setAttribute('aria-pressed',String(!!settings.mainPinned));$('#main-pin').title = settings.mainPinned ? 'Turn off Always on top' : 'Always on top';
    $('#notifications-enabled').checked = settings.notificationsEnabled!==false;
    const error=settings.notificationStatus?.error || '';$('#notification-status').textContent=error;$('#notification-status').hidden=!error;
    $('#shortcut').value = settings.shortcut;$('#widget-autostart').checked = settings.widgetAutoOpen;
    $('#shortcut-status').textContent = settings.shortcutError || `${settings.shortcut} opens quick access.`;
    theme = settings.theme;document.documentElement.dataset.theme = theme;$('#theme').textContent = theme === 'dark' ? 'Use light mode' : 'Use dark mode';
    try {localStorage.setItem('crumbs.theme',theme);} catch {}
  };
  applySettings(desktop.bootstrap().settings);
  $('#main-pin').onclick = async()=>{const result = await desktop.configure({mainPinned:$('#main-pin').getAttribute('aria-pressed') !== 'true'});if (result.error) notify(result.error);else applySettings(result.settings);};
  const command = async(name,payload)=>{closeSettings();const result = await desktop.action(name,payload);if (result.error) notify(result.error);};
  $('#open-widget').onclick = ()=>command('widget');$('#new-sticky').onclick = ()=>command('new-sticky');$('#open-quick').onclick = ()=>command('quick');$('#quit-app').onclick = ()=>command('quit');
  $('#save-shortcut').onclick = async()=>{const result = await desktop.configure({shortcut:$('#shortcut').value.trim()});if (result.error) $('#shortcut-status').textContent = result.error;else applySettings(result.settings);};
  $('#widget-autostart').onchange = async event=>{const result = await desktop.configure({widgetAutoOpen:event.target.checked});if (result.error) notify(result.error);};
  $('#notifications-enabled').onchange=async event=>{const result=await desktop.configure({notificationsEnabled:event.target.checked});if(result.error)notify(result.error);};
  desktop.onSettingsChanged(applySettings);
  desktop.onCommand(command=>{if (command.noteId) openNote(command.noteId);if (command.taskId) {if(command.fromNotification)openNotificationTask(command.taskId);else openTask(command.taskId);}});
  desktop.onWorkspaceChanged(next=>{
    if (syncConflict || storageError) return;
    const before = data,active = document.activeElement,field = active.dataset?.noteField || active.dataset?.taskField;
    const activeId = active.id,taskField = active.dataset?.taskField,start = active.selectionStart,end = active.selectionEnd,scroll = active.scrollTop;
    try {
      data = validateData(next);savedBase = structuredClone(data);
      captureScreenshots.refreshNotes();
      undoStack = undoStack.map(snapshot=>{try {return validateData(mergeWorkspace(before,data,snapshot));} catch {return null;}}).filter(Boolean);
      const note = noteById(state.noteId),oldNote = before.notes.find(note=>note.id === state.noteId);
      if (JSON.stringify(note) !== JSON.stringify(oldNote)) $('#note-document').dataset.noteId = '';
      const task = taskById(state.taskId),oldTask = before.tasks.find(task=>task.id === state.taskId);
      if (JSON.stringify(task) !== JSON.stringify(oldTask)) $('#editor').dataset.taskId = '';
      render();
      const target = activeId ? document.getElementById(activeId) : taskField ? $(`[data-task-field="${taskField}"]`) : field ? $(`[data-note-field="${field}"]`) : null;
      if (target) {suppressSelection = true;target.focus();if (start != null && typeof target.setSelectionRange === 'function') {try {target.setSelectionRange(start,end);} catch {}}target.scrollTop = scroll;setTimeout(()=>{suppressSelection=false;},100);}
    } catch(error) {notify(error.message);}
  });
}
$('#dismiss').onclick = dismissNotice;
function undo() { if (!undoStack.length) return; data = undoStack.pop(); $('#note-document').dataset.noteId = ''; $('#editor').dataset.taskId = ''; hideSelection(); save(); render(); dismissNotice(); }
$('#undo').onclick = undo;
document.addEventListener('keydown',event=>{
  if (document.querySelector('dialog[open]')) return;
  const editable = event.target.matches('input,textarea,select,[contenteditable=true]');
  if (event.key === 'Escape') { hideSelection(); closeSettings(); if (!$('#capture').hidden) $('#capture').hidden = true; else {state.taskId = null; renderRight();} }
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() === 'n') {event.preventDefault(); event.shiftKey ? newNote() : showCapture();}
    if (event.key.toLowerCase() === 'f') {event.preventDefault(); $('#search').focus();}
    if (event.key.toLowerCase() === 'z' && !editable) {event.preventDefault(); undo();}
  }
  const row = event.target.closest('.task-open,.calendar-task,.note-list-item');
  if (row && ['ArrowDown','ArrowUp'].includes(event.key)) {event.preventDefault(); const rows = [...row.parentElement.parentElement.querySelectorAll('.task-open,.calendar-task,.note-list-item')]; rows[Math.max(0,Math.min(rows.length-1,rows.indexOf(row)+(event.key === 'ArrowDown' ? 1 : -1)))]?.focus();}
  if (row && event.key === 'Delete') { event.preventDefault(); row.dataset.task ? removeTask(row.dataset.task) : removeNote(row.dataset.note); }
});
document.addEventListener('contextmenu',async event=>{
  if (!desktop) return;
  if ((event.target.id === 'note-body' && event.target.selectionEnd > event.target.selectionStart) || event.target.closest('#note-preview')) {
    event.target.id === 'note-body' ? inspectSelection(event) : inspectPreviewSelection(event); if (!selectedPassage) return; event.preventDefault();
    const action = await desktop.contextMenu({type:'selection'}); if (action === 'create-task') taskFromSelection(); return;
  }
  const element = event.target.closest('[data-task],.task-row,.note-list-item'); if (!element) return;
  const target = element.matches('.task-row') ? element.querySelector('[data-task]') : element;
  const type = target.dataset.task ? 'tasks' : 'notes', id = target.dataset.task || target.dataset.note, item = type === 'tasks' ? taskById(id) : noteById(id);
  if (!item) return; event.preventDefault(); const action = await desktop.contextMenu({type,completed:!!item.completed});
  if (action === 'open') type === 'tasks' ? openTask(id) : openNote(id);
  if (action === 'complete' && taskById(id)) {checkpoint(); item.completed = !item.completed; commit(item.completed ? 'Task completed' : 'Task reopened'); renderTaskEditorIfOpen();}
  if (action === 'delete') type === 'tasks' ? removeTask(id) : removeNote(id);
});
async function exportData(format) {
  closeSettings(); const contents = format === 'json' ? JSON.stringify(data,null,2) : markdownExport(data);
  try {
    if (desktop) { const result = await desktop.exportFile(format,contents); if (result.error) notify(result.error); else if (result.ok) notify('Export saved.'); return; }
    const url = URL.createObjectURL(new Blob([contents],{type:format === 'json' ? 'application/json' : 'text/markdown'}));
    const link = document.createElement('a'); link.href = url; link.download = `crumbs-${today()}.${format}`; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  } catch { notify('Export could not be saved. Choose another folder.'); }
}
$('#export').onclick = ()=>exportData('json'); $('#markdown-export').onclick = ()=>exportData('md');
function confirmRestore(value) {pendingRestore = validateData(value); $('#restore-dialog').showModal();}
$('#restore').onclick = async ()=>{
  closeSettings(); if (!desktop) {$('#restore-file').click(); return;}
  try { const result = await desktop.importFile(); if (result.error) notify(result.error); else if (result.data) confirmRestore(result.data); } catch {notify('Choose a valid Crumbs JSON export.');}
};
$('#restore-file').onchange = async event=>{const file = event.target.files[0];if (!file) return;try {if (file.size>MAX_TRANSFER_BYTES) throw Error('This JSON export is too large to restore.');confirmRestore(JSON.parse(await file.text()));} catch(error) {notify(error.message);}event.target.value = '';};
$('#restore-dialog').addEventListener('close',()=>{ if ($('#restore-dialog').returnValue === 'restore' && pendingRestore) {checkpoint(); data = pendingRestore; state.taskId = null; state.noteId = null; $('#note-document').dataset.noteId = ''; storageError = ''; commit('Workspace restored');} pendingRestore = null; });
window.addEventListener('storage',event=>{ if (event.key === 'crumbs.v1') { storageError = 'Another window changed the workspace. Export edits here, then reload before continuing.'; showSaveState(); } });
render();

installTimePicker();

const annotateImage = installImageMarkup({
  getImage:id=>data.notes.flatMap(note=>note.attachments || []).find(image=>image.id===id),
  onSave:(id,patch,baseline)=>{
    const image=data.notes.flatMap(note=>note.attachments || []).find(image=>image.id===id);
    if(!image || JSON.stringify(image)!==baseline)throw Error('This screenshot changed in another window. Reopen the annotation editor before saving.');
    const candidate={...image,...patch};validateData({...data,notes:data.notes.map(note=>({...note,attachments:note.attachments?.map(item=>item.id===id ? candidate : item)}))});
    checkpoint();Object.assign(image,patch);$('#note-images').dataset.images='';save();render();notify('Annotations saved',true);
  },onError:message=>notify(message)
});
installNoteDocument({
  getNote:()=>noteById(state.noteId),
  updateBody:(body,{typing=false}={})=>{
    const note=noteById(state.noteId);if(!note || note.body===body)return;if(!typing)checkpoint();
    data.tasks.forEach(task=>{if(task.source?.noteId===note.id)task.source=moveAnchor(task.source,note.body,body);});
    note.body=body;$('#note-body').value=body;$('#note-preview').innerHTML=renderNote(body,note.attachments);hideSelection();save();render();renderTaskEditorIfOpen();
  },annotate:annotateImage,onError:message=>notify(message),
  onSelection:(input,offset,event)=>{
    if(input.selectionEnd<=input.selectionStart){hideSelection();return;}
    const note=noteById(state.noteId);selectedPassage={noteId:note.id,start:offset+input.selectionStart,end:offset+input.selectionEnd,body:note.body};
    $('#selection-excerpt').textContent=input.value.slice(input.selectionStart,input.selectionEnd).trim();
    const rect=input.getBoundingClientRect();$('#selection-menu').style.left=`${Math.max(10,Math.min(innerWidth-286,event.clientX || rect.left+20))}px`;$('#selection-menu').style.top=`${Math.max(58,Math.min(innerHeight-110,(event.clientY || rect.top+20)+15))}px`;$('#selection-menu').hidden=false;
  }
});
document.addEventListener('focusin',event=>{if(event.target.matches('.document-text'))checkpoint();});

installMediaControls({host:$('#main-media'),desktop,onError:message=>notify(message)});

installNotificationInbox({desktop,button:$('#notification-bell'),panel:$('#notification-panel'),onOpenTask:openNotificationTask,onError:message=>notify(message)});
