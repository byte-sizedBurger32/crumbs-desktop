import {standaloneItems} from './standalone-reminders.js';
import {installNotificationInbox} from './notification-inbox.js';
import {installAllDayReminder} from './all-day-reminder.js';
import {availableTags,parseTags,installTagInputs} from './tag-input.js';
import {filteredItems,installCalendarFilters} from './calendar-filters.js';
import {imagePlacement,noteParts,NOTE_IMAGE_DRAG_TYPE} from './note-images.js';
import {installMediaControls} from './media-controls.js';
import {reminderOptions,reminderValue,taskFollowUp} from './reminders.js';
import {validRoutine,scheduleOccurrences} from './schedules.js';
import {routineRows,timetableHTML,routineEditorHTML,routineFormHTML} from './schedule-ui.js';
import {installDatePicker} from './date-picker.js';
import {installTimePicker} from './time-picker.js';
import {previewSelection,textRectangles} from './note-selection.js';
import {installRichNoteEditor} from './rich-note-editor.js';
import {installNoteFormatting} from './note-formatting.js';
import {installNoteDocument} from './note-document.js';
import {installImageMarkup} from './image-markup.js';
import {isSensitive,inheritedPrivacy,linkedNotePrivacy} from './pan-privacy.js';
import {briefItems} from './pan-brief.js';
import {BRIEF_LIST,BREAK_DOWN_HINT,briefHeading} from './pan-templates.js';
import {DOTS,createSensitiveFields} from './sensitive-field.js';
import {emptyData, today, validateData, matching, markdownExport, newestFirst} from './model.js';
import {dateKey, parseDay, addDays, monthDays, weekDays, shiftMonth,daysBetween} from './calendar.js';
import {textAnchor,moveItemPassages,removeItemPassages,itemPassages,unlinkPassage} from './anchors.js';
import {captureUrl} from './capture-source.js';
import {renderNote,hasInlineFormatting,stripStyleTags} from './notes.js';
import {defaultEnd,validSchedule,validTime,timeRange,movedSchedule,currentTime,refreshClockDefaults,updateDefaultEnd,firstDay,isRange,onDay,taskDates,movedDates,rangeClass} from './schedule.js';
import {colorAttribute,colorPickerHTML,pickedColor,clearColor} from './task-color.js';
import {weekHTML,positionWeekEvents,updateNowLine} from './week-view.js';
import {mergeWorkspace} from './sync.js';
import {seasonFor,isNewYearsDay,isNewYearCelebration} from './season.js';
import {newYearResolutionId,newYearResolutionEditingYear,isNewYearResolutionId,NEW_YEAR_RESOLUTION_TITLE} from './new-year-resolution.js';
import {attachScreenshots,MAX_TRANSFER_BYTES} from './attachments.js';
import {ScreenshotDraft,attachmentGallery,installImageViewer,linkedTaskImages,linkedImageGallery,imageFiles,pastedImage} from './screenshot-ui.js';

const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const desktop = window.crumbsDesktop;
// The holiday look is all in christmas.css and newyear.css; the page only says which one applies today.
function applySeason() {
  const root=document.documentElement,now=Date.now(),season=seasonFor(now),newYearsDay=isNewYearsDay(now);
  if(root.dataset.season!==(season || undefined)){if(season)root.dataset.season=season;else delete root.dataset.season;}
  root.toggleAttribute('data-new-year-celebration',isNewYearCelebration(now));
  if(newYearsDay===('newyearsday' in root.dataset))return;
  if(newYearsDay)[...String(new Date(now).getFullYear())].forEach((digit,place)=>{const glyph=$('#new-year').children[place];glyph.style.setProperty('--digit',digit);glyph.style.setProperty('--place',place);});
  root.toggleAttribute('data-newyearsday',newYearsDay);
}
applySeason();
const state = {view:'calendar',date:today(),mode:'month',taskId:null,scheduleId:null,noteId:null,notePreview:false,tag:'',query:'',showTasks:true,showSchedules:true};
state.scheduleRange='week';
let documentEditor,richEditor;
const sensitive=createSensitiveFields();
let data = emptyData(), storageError = '', undoStack = [], redoStack = [], selectedPassage = null, suppressSelection = false, pendingRestore;
$('#page-title').insertAdjacentHTML('afterend','<button id="new-schedule" hidden>+ Add routine</button>');
$('#page-title').insertAdjacentHTML('afterend','<button id="new-reminder" hidden>+ New reminder</button>');
$('#page-title').insertAdjacentHTML('afterend',`<button id="open-new-year-resolution" type="button" hidden>${NEW_YEAR_RESOLUTION_TITLE}</button>`);
const taskSortControls = $('#task-controls');
$('#task-sort').prepend(new Option('Recently updated','updated',true,true));
const listControls = document.createElement('div');
listControls.id = 'list-controls';
taskSortControls.before(listControls);
listControls.append(taskSortControls);
listControls.insertAdjacentHTML('beforeend','<label id="list-tag-filter" hidden>Tag <select id="list-tag" aria-label="Filter by tag"></select></label>');
const listTagByView = new Map();
const listTag = $('#list-tag');
function matchesListTag(item) {
  const filter = listTagByView.get(state.view);
  return !filter || (filter==='none' ? !item.tags.length : item.tags.includes(filter.slice(4)));
}
listTag.onchange = ()=>{
  listTagByView.set(state.view,listTag.value);
  render();
};
$('#calendar').insertAdjacentHTML('beforebegin','<div id="calendar-layers" class="calendar-layers"><label><input id="show-tasks" type="checkbox" checked>Tasks</label><label><input id="show-schedules" type="checkbox" checked>Schedule</label></div>');
$('#calendar-layers').insertAdjacentHTML('beforeend','<details class="calendar-filter-details"><summary>Filters</summary><div id="calendar-filter-options" class="calendar-filter-options"></div></details>');
$('#calendar-mode').insertAdjacentHTML('beforebegin','<select id="schedule-range" aria-label="Schedule range" hidden><option value="week">Week</option><option value="month">Month</option></select>');
$('#right-pane').insertAdjacentHTML('beforeend','<div id="schedule-editor" hidden></div>');
$('#selection-menu').insertAdjacentHTML('beforeend','<button id="selection-to-schedule">Create schedule from selection</button><button id="selection-to-existing">Add passage to existing task…</button>');
try {const layers=JSON.parse(localStorage.getItem('crumbs.calendarLayers'));if(layers){state.showTasks=layers.tasks!==false;state.showSchedules=layers.schedules!==false;}}catch{}
document.body.classList.toggle('native-desktop',!!desktop);
try {
  if (desktop) { const result = desktop.loadWorkspace(); if (result.error) storageError = result.error; else data = validateData(result.data); }
  else { const saved = localStorage.getItem('crumbs.v1'); if (saved) data = validateData(JSON.parse(saved)); }
} catch { storageError = 'Saved data could not be read. Existing data has not been overwritten. Restore a JSON backup to continue.'; }
let savedBase = structuredClone(data), syncConflict = false;
const captureScreenshots = new ScreenshotDraft({zone:$('#capture'),container:$('#capture-media'),getNotes:()=>data.notes,onError:message=>notify(message)});
installImageViewer(()=>data,{onCreateTask:createTaskFromImage,onAnnotate:id=>annotateImage(id)});
installTagInputs({getTags:()=>availableTags(data)});
const calendarFilters=installCalendarFilters({host:$('#calendar-filter-options'),getData:()=>data,onChange:()=>{if(state.view==='calendar')renderCalendar();}});
$('#capture [type=submit]').insertAdjacentHTML('beforebegin',colorPickerHTML('task-color'));
$('#task-reminder').innerHTML=reminderOptions(0);
const captureAllDayReminder=installAllDayReminder({form:$('#capture'),start:$('#task-start'),date:$('#task-date'),reminder:$('#task-reminder'),id:'task-all-day-reminder',label:'New all-day task reminder time'});
try {state.mode = localStorage.getItem('crumbs.calendarMode') === 'week' ? 'week' : 'month';$('#calendar-mode').value = state.mode;} catch {}
let theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
try { theme = localStorage.getItem('crumbs.theme') || theme; } catch {}
function setTheme() {
  document.documentElement.dataset.theme = theme;
  $('#theme').textContent = theme === 'dark' ? 'Use light mode' : 'Use dark mode';
  desktop?.setTheme(theme);
}
setTheme();
function save(options) {
  if (storageError.startsWith('Saved data') || storageError.startsWith('Another window')) { showSaveState(); return; }
  try {
    if (desktop) { const result = desktop.saveWorkspace(data,savedBase,options); if (result.error) {syncConflict = !!result.conflict; throw Error(result.error);} data = result.data || data; savedBase = structuredClone(data); }
    else localStorage.setItem('crumbs.v1',JSON.stringify(data));
    storageError = ''; syncConflict = false;
  } catch(error) { storageError = error.message || 'Changes could not be saved. Export your workspace before closing Crumbs.'; }
  showSaveState();
}
function showSaveState() { $('#save-state').textContent = storageError; $('#storage-status').textContent = storageError ? 'Save needs attention' : 'On this device'; }
function checkpoint() { redoStack=[];undoStack.push(structuredClone(data)); if (undoStack.length > 40) undoStack.shift(); }
let noticeTimer;
function dismissNotice() { clearTimeout(noticeTimer); $('#notice').hidden = true; }
function notify(message, undo = false) {
  clearTimeout(noticeTimer);
  $('#notice span').textContent = message; $('#undo').hidden = !undo; $('#notice').hidden = false;
  noticeTimer = setTimeout(dismissNotice,undo ? 8000 : 5000);
}
function commit(message) { save(); render(); if (message) notify(message,true); }
function taskById(id) { return data.tasks.find(task => task.id === id); }
// Archived tasks stay in the workspace but out of calendars, lists, and counts.
function activeTasks() { return data.tasks.filter(task => !task.archived); }
function noteById(id) { return data.notes.find(note => note.id === id); }
function routineById(id) {return data.schedules?.find(item=>item.id===id);}
function linkedItems() {return [...data.tasks,...(data.schedules || [])];}
function openRoutine(id,day) {if(!routineById(id))return;state.occurrenceDay=day || '';state.scheduleId=id;state.taskId=null;if(day)state.date=day;renderRight();}
function calendarItems(days) {return filteredItems([...standaloneItems(data).filter(item=>days.includes(item.due)),...(state.showTasks?activeTasks():[]),...(state.showSchedules?scheduleOccurrences(data.schedules,days):[])],calendarFilters.get());}
function shortDate(value) { return value ? parseDay(value).toLocaleDateString(undefined,{month:'short',day:'numeric'}) : 'No date'; }
function taskDateLabel(task) {return isRange(task) ? `${shortDate(task.startDate)} – ${shortDate(task.due)}` : shortDate(task.due);}
function fullDate(value) { return parseDay(value).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}); }
function taskRow(task) {
  if (task.standalone) {
    return `<div class="task-row"><button class="task-open" data-open-reminder="${escape(task.id)}"><span>${escape(task.title)}</span><small>Reminder · ${escape(task.allDayReminderTime)}</small></button></div>`;
  }
  return `<div class="task-row ${task.completed ? 'is-complete' : ''}"${colorAttribute(task)}><input class="task-check" type="checkbox" data-complete="${escape(task.id)}" aria-label="Complete ${escape(task.title)}" ${task.completed ? 'checked' : ''}><button class="task-open" data-task="${escape(task.id)}"><span>${escape(task.title || 'Untitled task')}</span><small>${escape([task.archived ? 'Archived' : '',task.due ? taskDateLabel(task) : '',task.startTime ? timeRange(task) : '',...task.tags,task.noteIds.length ? 'Linked note' : ''].filter(Boolean).join(' · '))}</small></button>${task.priority === 'high' ? '<span class="priority-dot" title="High priority" aria-label="High priority"></span>' : ''}</div>`;
}
function taskGroup(title,tasks,empty = '') {
  return `<section class="agenda-group"><h3>${escape(title)}<span>${tasks.length}</span></h3>${tasks.map(taskRow).join('') || `<p class="quiet">${escape(empty)}</p>`}</section>`;
}
function openTask(id) { if (!taskById(id)) return; state.scheduleId=null;state.taskId = id; renderRight(); }
function openReminder(id) {
  const item = (data.reminders || []).find(item=>item.id===id);
  if (!item) return false;
  if (item.deliveredAt) {
    const dialog = $('#delivered-reminder-dialog');
    dialog.querySelector('.delivered-reminder-content').innerHTML=reminderCard(item);
    if (!dialog.open) dialog.showModal();
  } else {
    navigate('reminders');
    document.getElementById('reminder-'+id)?.focus();
  }
  return true;
}
function openNotificationTask(id,details={}) {
  if (openReminder(id)) return;
  const task = taskById(id) || routineById(id); if (!task) return;
  calendarFilters.clear();
  $('#editor').dataset.taskId='';
  state.view = 'calendar'; state.date = firstDay(task) || today(); state.query = ''; state.tag = '';
  if(routineById(id)){state.date=details.date || today();state.showSchedules=true;}else state.showTasks=true;
  $('#search').value = ''; $('#capture').hidden = true; hideSelection(); closeSettings();
  render(); if(routineById(id)){openRoutine(id,state.date);$('#schedule-editor [data-edit-schedule]').focus();}else {openTask(id);$('#edit-task-title').focus();}
}
function openNote(id) {
  if (!noteById(id)) return;
  const view = noteById(id).quick ? 'quick-notes' : 'notes';
  const filter = listTagByView.get(view);
  const tags = noteById(id).tags;
  if (filter && (filter==='none' ? tags.length : !tags.includes(filter.slice(4)))) listTagByView.delete(view);
  state.view = noteById(id).quick ? 'quick-notes' : 'notes'; state.noteId = id; state.taskId = null; state.scheduleId=null;state.query = ''; state.tag = ''; $('#search').value = ''; hideSelection(); render();
}
function navigate(view) {
  state.view = view; state.taskId = null;state.scheduleId=null;state.tag = ''; state.query = ''; $('#search').value = ''; $('#capture').hidden = true; hideSelection(); render();
}
function updateResolutionButton() {
  $('#open-new-year-resolution').hidden = !desktop || state.view !== 'quick-notes' || !!state.query.trim() || !!state.tag || newYearResolutionEditingYear() === null;
}
function render() {
  calendarFilters.render();
  if(state.scheduleId && !routineById(state.scheduleId))state.scheduleId=null;
  if (state.taskId && !taskById(state.taskId)) state.taskId = null;
  const searching = !!state.query.trim();
  document.body.dataset.view = searching ? 'search' : state.view;
  $('#location').textContent = searching ? 'Search' : ({calendar:'Calendar',schedule:'Schedule',notes:'Notes','quick-notes':'Sticky Notes',reminders:'Reminders',tasks:'All tasks',completed:'Completed',brief:BRIEF_LIST.title}[state.view]);
  document.querySelectorAll('[data-view]').forEach(button => { if (button.dataset.view === state.view && !searching && !state.tag) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current'); });
  const isCalendar = state.view === 'calendar' && !searching && !state.tag;
  const isNotes = ['notes','quick-notes'].includes(state.view) && !searching && !state.tag;
  const isReminders = state.view==='reminders' && !searching && !state.tag;
  $('#new-reminder').hidden = !isReminders || !desktop;
  updateResolutionButton();
  const isTaskList = ['tasks','completed'].includes(state.view) && !searching && !state.tag;
  $('#list-tag-filter').hidden = !(isNotes || isTaskList);
  if (!$('#list-tag-filter').hidden) {
    const items = isNotes ? data.notes.filter(note=>!!note.quick===(state.view==='quick-notes')) :
      data.tasks.filter(task=>state.view==='completed' ? task.completed || task.archived : !task.completed && !task.archived);
    const options = [...new Set(items.flatMap(item=>item.tags))].sort((a,b)=>a.localeCompare(b));
    const selected = listTagByView.get(state.view) || '';
    listTag.innerHTML = '<option value="">All tags</option><option value="none">No tag</option>' +
      options.map(tag=>`<option value="tag:${escape(tag)}">${escape(tag)}</option>`).join('');
    listTag.value = selected;
    if(listTag.selectedIndex<0){listTagByView.delete(state.view);listTag.value='';}
  }
  const isSchedule=state.view==='schedule' && !searching && !state.tag;
  const isBrief=state.view==='brief' && !searching && !state.tag;
  $('#schedule-view').hidden=!isSchedule;$('#new-schedule').hidden=!isSchedule;$('#calendar-layers').hidden=!isCalendar;
  $('#calendar-mode').hidden=isSchedule;$('#show-tasks').checked=state.showTasks;$('#show-schedules').checked=state.showSchedules;
  $('#schedule-range').hidden=!isSchedule;
  $('#calendar').hidden = !isCalendar; $('#calendar-controls').hidden = !isCalendar&&!isSchedule;
  taskSortControls.hidden = isCalendar || isNotes || isSchedule || isBrief || isReminders;
  listControls.hidden = taskSortControls.hidden && $('#list-tag-filter').hidden;
  $('#note-workspace').hidden = !isNotes; $('#list').hidden = isCalendar || isNotes || isSchedule;
  $('#page-title').textContent = isCalendar ? (state.mode === 'month' ? parseDay(state.date).toLocaleDateString(undefined,{month:'long',year:'numeric'}) : `${shortDate(weekDays(state.date)[0])} – ${shortDate(weekDays(state.date)[6])}`) : searching ? 'Search results' : state.tag || ({notes:'Notes','quick-notes':'Sticky Notes',reminders:'Reminders',tasks:'All tasks',completed:'Completed',brief:BRIEF_LIST.title}[state.view]);
  if(isSchedule) $('#page-title').textContent=state.scheduleRange==='month'?parseDay(state.date).toLocaleDateString(undefined,{month:'long',year:'numeric'}):`${shortDate(weekDays(state.date)[0])} – ${shortDate(weekDays(state.date)[6])}`;
  const tags = [...new Set([...linkedItems(),...data.notes].flatMap(item => item.tags))].sort();
  $('#tags').innerHTML = tags.map(tag => `<button data-tag="${escape(tag)}" class="${state.tag === tag ? 'active' : ''}"><span aria-hidden="true">#</span>${escape(tag)}</button>`).join('') || '<p class="quiet">No tags yet</p>';
  $('#item-count').textContent = `${activeTasks().filter(task => !task.completed).length} open tasks`;
  renderMiniCalendar();
  if (isCalendar) renderCalendar();
  else if(isSchedule)$('#schedule-view').innerHTML=timetableHTML(data,state.date,state.scheduleRange);
  else if (isNotes) renderNotes();
  else if (isBrief) renderBrief();
  else if (isReminders) renderReminders();
  else renderList();
  renderRight(); showSaveState();
}
function reminderCard(item) {
    const linkedNote = noteById(item.itemId),linkedTask = taskById(item.itemId);
    const [day,time]=item.when.split('T');
    return `<article class="reminder-entry" tabindex="-1" id="reminder-${escape(item.id)}">
      <h2>${escape(item.title || "Reminder")}</h2><time datetime="${escape(item.when)}">${escape(fullDate(day))} · ${escape(time)}</time>
      ${item.body ? `<p>${escape(item.body)}</p>` : ''}
      ${linkedNote ? `<button data-note="${escape(linkedNote.id)}">Open note · ${escape(linkedNote.title)}</button>` : ''}
      ${linkedTask ? `<button data-linked-reminder-task="${escape(linkedTask.id)}">Open task · ${escape(linkedTask.title)}</button>` : ''}
      ${item.deliveredAt ? '<p class="quiet">Delivered</p>' : ''}
      ${captureUrl(item.sourceUrl) ? captureSourceHTML(item) : ''}
      <button data-delete-reminder="${escape(item.id)}">Delete reminder</button></article>`;
}
function renderReminders() {
  const items = (data.reminders || []).filter(item=>!item.deliveredAt).sort((a,b)=>newestFirst(a,b) || a.when.localeCompare(b.when));
  $('#list').innerHTML = items.map(reminderCard).join('') || '<div class="empty"><h2>No pending reminders</h2></div>';
}
function renderMiniCalendar() {
  const month = state.date.slice(0,7);
  $('#mini-calendar').innerHTML = `<div class="mini-heading"><span>${escape(parseDay(state.date).toLocaleDateString(undefined,{month:'long',year:'numeric'}))}</span><button data-period="-1" aria-label="Previous month">‹</button><button data-period="1" aria-label="Next month">›</button></div><div class="mini-grid">${['M','T','W','T','F','S','S'].map((day,index)=>`<span class="${index === 6 ? 'sunday' : ''}">${day}</span>`).join('')}${monthDays(state.date).map(day=>`<button data-day="${day}" aria-label="${escape(fullDate(day))}" class="${parseDay(day).getDay() === 0 ? 'sunday' : ''} ${day === state.date ? 'selected' : ''} ${day === today() ? 'today' : ''} ${day.startsWith(month) ? '' : 'outside'}">${parseDay(day).getDate()}</button>`).join('')}</div>`;
}
function renderCalendar() {
  if (state.mode === 'week') {
    const scroll = innerWidth <= 700 && $('#calendar').classList.contains('hourly-week') ? $('#calendar').scrollTop : $('#week-scroll')?.scrollTop ?? 8*64-12;
    const horizontal = $('#calendar').classList.contains('hourly-week') ? $('#calendar').scrollLeft : null;
    $('#calendar').className = 'week hourly-week'; $('#calendar').innerHTML = weekHTML(state.date,calendarItems(weekDays(state.date)),today());
    positionWeekEvents($('#calendar'));updateNowLine($('#calendar'),today(),currentTime());
    if (innerWidth <= 700) {$('#calendar').scrollTop = scroll;$('#calendar').scrollLeft = horizontal ?? 4*95;}else $('#week-scroll').scrollTop = scroll;
    return;
  }
  if ($('#calendar').classList.contains('hourly-week')) {$('#calendar').scrollTop = 0;$('#calendar').scrollLeft = 0;}
  const days = monthDays(state.date,{fixedWeeks:false});
  $('#calendar').className = state.mode;
  $('#calendar').innerHTML = `<div class="weekday-row">${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].map((day,index)=>`<span class="${index >= 5 ? day.toLowerCase() : ''}"><span class="weekday-full">${day}</span><span class="weekday-short">${day.slice(0,1)}</span></span>`).join('')}</div><div class="calendar-grid">${days.map(day => {
    const date = parseDay(day), weekday = date.getDay();
    const weekend = weekday === 0 ? 'sunday' : weekday === 6 ? 'saturday' : '';
    const tasks = calendarItems([day]).filter(task => onDay(task,day)).sort((a,b)=>Number(a.completed)-Number(b.completed) || Number(isRange(b))-Number(isRange(a)) || (isRange(a) ? a.startDate.localeCompare(b.startDate) : 0) || (a.startTime || '').localeCompare(b.startTime || ''));
    const limit = 3;
    return `<div class="calendar-day ${weekend} ${day === state.date ? 'selected-day' : ''} ${day.slice(0,7) === state.date.slice(0,7) ? '' : 'outside-month'}" data-calendar-day="${day}"><div class="day-heading"><button class="day-number ${day === today() ? 'is-today' : ''}" data-day="${day}" aria-label="Select ${escape(fullDate(day))}">${date.getDate()}</button><button class="day-add" data-add-day="${day}" aria-label="Add task on ${escape(fullDate(day))}">+</button></div>${tasks.slice(0,limit).map(task=>task.standalone ? `<button class="calendar-task calendar-reminder" data-open-reminder="${escape(task.id)}"><time>${escape(task.allDayReminderTime)}</time><span class="calendar-item-title">Reminder · ${escape(task.title)}</span></button>` : `<button class="calendar-task ${rangeClass(task,day)} ${task.scheduleId ? 'routine-event' : ''} ${task.completed ? 'is-complete' : ''} ${task.priority === 'high' ? 'high' : ''}"${colorAttribute(task)} draggable="${!task.scheduleId}" ${task.scheduleId ? `data-schedule="${escape(task.scheduleId)}" data-occurrence="${day}"` : `data-task="${escape(task.id)}"`} title="${escape(task.title)}${isRange(task) ? ` · ${escape(taskDateLabel(task))}` : ''}"><span class="event-dot"></span>${task.startTime?`<time>${escape(task.startTime)}–${escape(task.endTime)}</time>`:''}<span class="calendar-item-title">${escape(task.title || 'Untitled task')}</span></button>`).join('')}${tasks.length > limit ? `<button class="more-tasks" data-day="${day}">${tasks.length-limit} more</button>` : ''}</div>`;
  }).join('')}</div>`;
}
let shownDay = today();
setInterval(()=>{
  applySeason();
  updateResolutionButton();
  if (document.hidden || state.mode !== 'week' || $('#calendar').hidden) return;
  // After midnight, redraw once so the highlighted date moves with the line.
  if (shownDay !== today()) {shownDay = today();renderCalendar();}else updateNowLine($('#calendar'),today(),currentTime());
},10000);
// "See all" from PAN's brief: the same items in the same order, each with its actions.
function renderBrief() {
  const groups=briefItems(data,Date.now()),count=groups.overdue.length+groups.today.length+groups.left.length;
  const button=attribute=>`<button class="text-button brief-reschedule" ${attribute}>${BRIEF_LIST.reschedule}</button>`;
  const row=item=>item.scheduleId
    ?`<div class="brief-row"><div class="task-row"><button class="task-open" data-schedule="${escape(item.scheduleId)}" data-occurrence="${groups.day}"><span>${escape(item.title)}</span><small>${escape(timeRange(item))}</small></button></div>${button(`data-brief-occurrence="${escape(item.scheduleId)}" aria-label="${escape(`${BRIEF_LIST.reschedule} ${item.title}`)}"`)}</div>`
    :`<div class="brief-row">${taskRow(item)}${button(`data-reschedule="${escape(item.id)}" aria-label="${escape(`${BRIEF_LIST.reschedule} ${item.title}`)}"`)}</div>`;
  $('#list').innerHTML=count?`<p class="brief-heading">${escape(briefHeading({overdue:groups.overdue.length,today:groups.today.length,left:groups.left.length}))}</p>`+['overdue','today','left'].filter(key=>groups[key].length).map(key=>`<section class="agenda-group"><h3>${BRIEF_LIST[key]}<span>${groups[key].length}</span></h3>${groups[key].map(row).join('')}</section>`).join(''):`<div class="empty"><h2>${BRIEF_LIST.empty}</h2><p>${BRIEF_LIST.emptyHint}</p></div>`;
}
function renderList() {
  const found = matching(data,state.query,state.tag), searching = !!state.query.trim();
  const rank = {high:0,medium:1,low:2,none:3}, sort = $('#task-sort').value;
  const tasks = found.tasks.filter(task => searching || state.tag || (!task.archived && matchesListTag(task) && (state.view === 'completed' ? task.completed : !task.completed))).sort((a,b)=>{
    if (sort==='updated') return newestFirst(a,b);
    if (sort==='title') return a.title.localeCompare(b.title);
    if (sort==='priority') return rank[a.priority]-rank[b.priority] || a.title.localeCompare(b.title);
    return (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title);
  });
  const notes = searching || state.tag ? found.notes.sort(newestFirst) : [];
  $('#list').innerHTML = tasks.map(taskRow).join('') + notes.map(note=>`<button class="note-result" data-note="${escape(note.id)}"><span>Note</span><strong>${escape(note.title || 'Untitled note')}</strong><p>${escape(noteExcerpt(note).slice(0,160))}</p><span class="note-tag-summary">${noteTagsHTML(note,true)}</span></button>`).join('') || `<div class="empty"><h2>${searching ? 'No matches' : state.view === 'completed' ? 'No completed tasks yet' : 'No tasks here yet'}</h2><p>${searching ? 'Try another title, tag, or phrase from a note.' : 'Add a task when you’re ready.'}</p></div>`;
  const archived=data.tasks.filter(task=>task.archived && matchesListTag(task)).sort(newestFirst);
  if(state.view==='completed'&&!searching&&!state.tag&&archived.length){
    if(!tasks.length)$('#list').innerHTML='';
    $('#list').insertAdjacentHTML('beforeend',`<section id="archived-tasks" class="agenda-group"><h3>Archived<span>${archived.length}</span></h3>${archived.map(task=>`<div class="brief-row">${taskRow(task)}<button class="text-button brief-reschedule" data-restore-task="${escape(task.id)}" aria-label="Restore ${escape(task.title)}">Restore</button></div>`).join('')}</section>`);
  }
  if((searching || state.tag) && found.schedules.length){if(!tasks.length&&!notes.length)$('#list').innerHTML='';$('#list').insertAdjacentHTML('beforeend',routineRows(found.schedules.sort(newestFirst)));}
}
function renderRight() {
  const routine=routineById(state.scheduleId);$('#schedule-editor').hidden=!routine;
  if(routine){$('#summary').hidden=true;$('#editor').hidden=true;$('#schedule-editor').innerHTML=routineEditorHTML(routine,data.notes,state.occurrenceDay);const details=$('#schedule-editor .schedule-details-body');if(details)sensitive.cover(routine,'details',{anchor:details,label:'schedule details'});return;}
  const task = taskById(state.taskId);
  $('#summary').hidden = !!task; $('#editor').hidden = !task;
  if (task) { if ($('#editor').dataset.taskId !== task.id) renderTaskEditor(); return; }
  $('#editor').dataset.taskId = '';
  const open = activeTasks().filter(task=>!task.completed);
  if (['notes','quick-notes'].includes(state.view) && noteById(state.noteId)) {
    const note = noteById(state.noteId), linked = activeTasks().filter(task=>!task.completed&&task.noteIds.includes(note.id));
    $('#summary').innerHTML = `<div class="summary-heading"><p>Connected to this note</p><h2>Tasks</h2></div>${taskGroup('Linked tasks',linked,'No active linked tasks. Completed tasks stay linked and are available in Completed.')}<label class="connect-label">Connect an existing task<select id="connect-task"><option value="">Choose a task…</option>${activeTasks().filter(task=>!task.completed&&!task.noteIds.includes(note.id)).map(task=>`<option value="${escape(task.id)}">${escape(task.title)}</option>`).join('')}</select></label>`;
    const reminders = (data.reminders || []).filter(item=>item.itemId===note.id).sort((a,b)=>a.when.localeCompare(b.when));
    $('#summary').insertAdjacentHTML('beforeend',`<section class="agenda-group"><h3>Reminders</h3>
      ${reminders.map(item=>`<button class="text-button" data-open-reminder="${escape(item.id)}">${escape(fullDate(item.when.slice(0,10)))} · ${escape(item.when.slice(11))}</button>`).join('')}
      ${desktop ? '<button class="text-button" id="add-note-reminder">+ Add a reminder</button>' : ''}
      </section>`);
    $('#summary').insertAdjacentHTML('beforeend',`<section class="agenda-group"><h3>Linked schedules</h3>${routineRows((data.schedules || []).filter(item=>item.noteIds.includes(note.id)))}<label class="connect-label">Connect a routine<select id="connect-note-schedule"><option value="">Choose a routine…</option>${(data.schedules || []).filter(item=>!item.noteIds.includes(note.id)).map(item=>`<option value="${escape(item.id)}">${escape(item.title)}</option>`).join('')}</select></label></section>`);
  } else {
    if(state.view==='schedule'){
      const routines=scheduleOccurrences(data.schedules,[state.date]).map(item=>({...item,id:item.scheduleId})),notes=[...new Set(routines.flatMap(item=>item.noteIds))].map(noteById).filter(Boolean);
      $('#summary').innerHTML=`<div class="summary-heading"><h2>${escape(fullDate(state.date))}</h2></div>${routineRows(routines) || '<p class="quiet">No routines on this day.</p>'}${notes.length?`<section class="task-notes"><h3>Linked notes</h3>${notes.map(note=>`<div class="linked-note-row"><button data-note="${escape(note.id)}">${escape(note.title)}</button></div>`).join('')}</section>`:''}`;return;
    }
    const onDate = activeTasks().filter(task=>onDay(task,state.date)&&!task.completed), done = activeTasks().filter(task=>onDay(task,state.date)&&task.completed).length;
    const reminders = standaloneItems(data).filter(item=>item.due===state.date).sort((a,b)=>a.allDayReminderTime.localeCompare(b.allDayReminderTime));
    const reminderCount = reminders.length ? ` · ${reminders.length} reminder${reminders.length===1 ? '' : 's'}` : '';
    $('#summary').innerHTML = `<div class="summary-heading"><p>${escape(parseDay(state.date).toLocaleDateString(undefined,{weekday:'long'}))}</p><h2>${escape(parseDay(state.date).toLocaleDateString(undefined,{month:'long',day:'numeric'}))}</h2><span>${onDate.length} open${done ? ` · ${done} completed` : ''}${reminderCount}</span></div>${taskGroup('On this day',[...onDate,...reminders],'No open tasks or reminders scheduled.')}<button class="agenda-add" data-add-day="${state.date}">+ Add task for this day</button>${taskGroup('Overdue',open.filter(task=>task.due && task.due < today() && !onDay(task,state.date)),'You’re up to date.')}${taskGroup('No date',open.filter(task=>!task.due),'All open tasks have a date.')}`;
    const occurrences=scheduleOccurrences(data.schedules,[state.date]);if(occurrences.length)$('#summary').insertAdjacentHTML('beforeend',`<section class="agenda-group"><h3>Schedule</h3>${routineRows(occurrences.map(item=>({...item,id:item.scheduleId})))}</section>`);
  }
}
function passageHTML(source){const note=noteById(source.noteId);if(isSensitive(note,'body'))return DOTS;if(note?.plainText)return escape(source.quote);return noteParts(source.quote).some(part=>part.kind==='image')||hasInlineFormatting(source.quote)?renderNote(source.quote,noteById(source.noteId)?.attachments || []):escape(source.quote);}
function renderTaskEditor() {
  const task = taskById(state.taskId); if (!task) { renderRight(); return; }
  $('#editor').dataset.taskId = task.id;
  $('#summary').hidden = true; $('#editor').hidden = false;
  const source = task.source, sourceNote = source && noteById(source.noteId);
  $('#editor').innerHTML = `<div class="pane-heading"><span>Task details</span><button data-close-task class="icon-button" aria-label="Close details">×</button></div><label class="task-completion"><input type="checkbox" class="task-check" data-complete="${escape(task.id)}" ${task.completed ? 'checked' : ''}>Completed</label><label class="sr-only" for="edit-task-title">Task title</label><textarea id="edit-task-title" data-task-field="title" class="task-title" maxlength="500" rows="3">${escape(task.title)}</textarea><div class="task-properties"><label>Date<input type="date" data-task-field="due" aria-label="Task date" value="${escape(firstDay(task))}"></label><label>Until<input type="date" data-task-field="lastDay" aria-label="Task end date (optional)" value="${isRange(task) ? escape(task.due) : ''}"></label>${colorPickerHTML('edit-task-color',task.color,'data-task-field="color"')}<label>Priority<select data-task-field="priority">${['none','low','medium','high'].map(priority=>`<option value="${priority}" ${task.priority === priority ? 'selected' : ''}>${priority[0].toUpperCase()+priority.slice(1)}</option>`).join('')}</select></label><label>Tags<input data-task-field="tags" value="${escape(task.tags.join(', '))}" placeholder="Separate with commas"></label></div><label class="task-details">Details<textarea data-task-field="details" rows="4" maxlength="20000" placeholder="Steps, links, or anything to remember" spellcheck="true">${escape(task.details)}</textarea></label>${sourceNote ? `<section class="source-section"><h3>From a passage</h3><button class="source-link" data-passage="${escape(task.id)}">${escape(sourceNote.title || 'Untitled note')} <span aria-hidden="true">↗</span></button><blockquote class="source-quote">${passageHTML(source)}</blockquote><p class="quiet">${source.missing ? 'This passage was removed. The original reference is kept here.' : 'Opens the exact passage in your note.'}</p><button class="text-button" data-unlink-passage="0">Unlink passage</button></section>` : ''}<section class="task-notes"><h3>Linked notes</h3>${task.noteIds.map(noteById).filter(Boolean).map(note=>`<div class="linked-note-row"><button data-note="${escape(note.id)}">${escape(note.title || 'Untitled note')}</button><button data-unlink="${escape(note.id)}" class="icon-button" aria-label="Unlink ${escape(note.title)}">×</button></div>`).join('')}<select id="connect-note" aria-label="Link an existing note"><option value="">Link an existing note…</option>${data.notes.filter(note=>!task.noteIds.includes(note.id)).map(note=>`<option value="${escape(note.id)}">${escape(note.title || 'Untitled note')}</option>`).join('')}</select><button class="text-button" id="task-to-note">+ Create linked note</button></section><button class="delete-button" id="delete-task">Delete task</button>`;
  if (captureUrl(task.sourceUrl)) $('.task-details').insertAdjacentHTML('afterend',captureSourceHTML(task));
  $('.task-properties').insertAdjacentHTML('beforeend',`<label class="all-day-setting">All day<input id="task-all-day" type="checkbox" ${task.startTime ? '' : 'checked'}></label><div id="time-properties" ${task.startTime ? '' : 'hidden'}><label>Start<input type="time" data-task-field="startTime" value="${escape(task.startTime || '')}"></label><label>End<input type="time" data-task-field="endTime" value="${escape(task.endTime || '')}"></label><label>Reminder<select data-task-field="reminderMinutes" aria-label="Task reminder">${reminderOptions(task.reminderMinutes===null ? null : task.reminderMinutes ?? 0)}</select></label></div>`);
  if(!task.startTime){$('#time-properties').insertAdjacentHTML('afterend',`<div class="all-day-reminder-properties"><label>Reminder<select data-task-field="reminderMinutes" aria-label="All-day task reminder">${reminderOptions(task.reminderMinutes===null?null:task.reminderMinutes ?? 0)}</select></label><label>Remind at<input type="time" data-task-field="allDayReminderTime" data-default-time="09:00" aria-label="All-day task reminder time" value="${escape(task.allDayReminderTime || '09:00')}" ${task.reminderMinutes===null?'disabled':''}></label><p class="quiet">Advance options count back from Remind at. If unfinished, follow-up at 9 AM the morning after the last day.</p></div>`);}
  if(task.passages?.length)$('#delete-task').insertAdjacentHTML('beforebegin',task.passages.map((source,index)=>{const note=noteById(source.noteId);return `<section class="source-section"><h3>Linked passage</h3><button class="source-link" data-passage="${escape(task.id)}" data-passage-index="${index+(task.source?1:0)}">${escape(note?.title)}</button><blockquote class="source-quote">${passageHTML(source)}</blockquote>${source.missing?'<p class="quiet">This passage was removed.</p>':''}<button class="text-button" data-unlink-passage="${index+(task.source?1:0)}">Unlink passage</button></section>`;}).join(''));
  $('#delete-task').insertAdjacentHTML('beforebegin',attachmentGallery(task));
  if(task.sourceImage){const note=noteById(task.sourceImage.noteId),image=note?.attachments?.find(image=>image.id===task.sourceImage.imageId);$('#delete-task').insertAdjacentHTML('beforebegin',`<section class="source-section"><h3>From a screenshot</h3>${image?`<button class="source-screenshot" data-view-image="${escape(image.id)}"><img src="${escape(image.annotatedDataUrl || image.dataUrl)}" alt="Open source screenshot"></button>`:'<p class="quiet">The source screenshot was removed.</p>'}${note?`<button class="source-link" data-note="${escape(note.id)}">${escape(note.title)}</button>`:''}</section>`);}
  $('.task-details').insertAdjacentHTML('afterend',privacyOptionsHTML(task,'details','Hide details behind dots'));coverTaskDetails(task);
  if(task.archived)$('#edit-task-title').insertAdjacentHTML('beforebegin',`<section class="overdue-review"><p>Archived. Calendars, lists, and reminders leave this task out.</p><div><button data-restore-task="${escape(task.id)}">Restore task</button></div></section>`);
  if(taskFollowUp(task)?.at<=Date.now())$('#edit-task-title').insertAdjacentHTML('beforebegin',`<section class="overdue-review"><p>Is this done, or does it need a new time?</p><div><button id="overdue-done">Mark done</button><button id="overdue-reschedule">Reschedule</button></div></section>`);
}
function privacyOptionsHTML(item,field,label){return `<section class="privacy-options"><label><input type="checkbox" data-privacy="private" ${item.private?'checked':''}> Private (PAN says “Private item”)</label><label><input type="checkbox" data-privacy="${field}" ${isSensitive(item,field)?'checked':''}> ${label}</label></section>`;}
function coverTaskDetails(task){const input=$('[data-task-field=details]');sensitive.cover(task,'details',{anchor:input,label:'task details',focus:()=>input.focus()});}
function coverNote(note){const doc=$('#note-document');sensitive.cover(note,'body',{anchor:$('#note-body'),targets:[doc],label:'note text'});}
// Turning a setting off removes the field, so items that never used privacy are stored exactly as before.
function setPrivacy(item,field,on){
  checkpoint();
  if(field==='private'){if(on)item.private=true;else delete item.private;}
  else{const fields=(item.sensitive || []).filter(name=>name!==field);if(on)fields.push(field);if(fields.length)item.sensitive=fields;else delete item.sensitive;}
  save();render();renderTaskEditorIfOpen();
}
function noteTagsHTML(note,compact=false) {
  const visible = compact ? note.tags.slice(0,1) : note.tags;
  const hidden = compact ? note.tags.slice(1) : [];
  return `<span class="note-tag-label">Tags:</span> ${visible.length ? visible.map(tag=>`<span class="note-tag" title="${escape(tag)}">#${escape(tag)}</span>`).join(' ') : '<span class="quiet">None</span>'}${hidden.length ? ` <span class="note-tag-overflow" title="${escape(hidden.join(', '))}" aria-label="${hidden.length} more ${hidden.length === 1 ? 'tag' : 'tags'}">+${hidden.length}</span>` : ''}`;
}
function refreshNoteTyping(note){
  const row=[...document.querySelectorAll('#note-list [data-note]')].find(row=>row.dataset.note===note.id);
  if(row){
    row.querySelector('strong').textContent=note.title||'Untitled note';
    row.querySelector('span').textContent=noteExcerpt(note);
    row.querySelector('.note-tag-summary').innerHTML=noteTagsHTML(note,true);
    const saved=noteById(note.id);
    const first=row.parentElement.querySelector('[data-note]');
    if(first!==row && newestFirst(saved,noteById(first.dataset.note))<0)first.before(row);
  }
  if($('#note-tag-summary')&&$('#note-tag-summary').innerHTML!==noteTagsHTML(note))$('#note-tag-summary').innerHTML=noteTagsHTML(note);
  if(state.taskId)renderTaskEditorIfOpen();
}
function captureSourceHTML(item) {
  const sources = [item,...(item.captureSources || [])];
  return sources.map((source,index)=>captureUrl(source.sourceUrl) ? `<section class="source-section"><h3>Source page</h3><p class="capture-url">${escape(source.sourceUrl)}</p>${desktop ? `<button class="source-link" data-open-capture="${escape(item.id)}"${index ? ` data-capture-index="${index-1}"` : ''}>Open source page</button>` : ''}</section>` : '').join('');
}
function notePreviewHTML(note) {
  return note.plainText ? `<div class="capture-text">${escape(note.body)}</div>` : renderNote(note.body,note.attachments);
}
function noteExcerpt(note) {
  if(isSensitive(note,'body'))return DOTS;
  if (note.plainText) return note.body.split('\n').find(line=>line.trim()) || 'Empty note';
  const text=noteParts(note.body).filter(part=>part.kind==='text').map(part=>part.text).join('\n');
  const line=stripStyleTags(text).split('\n').find(line=>line.trim());return line?line.replace(/\*{1,3}([^*\n]+)\*{1,3}/g,'$1').replace(/^#{1,3} /,'').replace(/^- \[([ x])\] /,(_,state)=>state==='x'?'☑ ':'☐ ').replace(/^\- /,'• ').replace(/`([^`]+)`/g,'$1'):(note.attachments?.length?`${note.attachments.length} screenshot${note.attachments.length===1?'':'s'}`:'Empty note');
}
function renderNotes() {
  const quick = state.view==='quick-notes';
  const notes = data.notes.filter(note=>!!note.quick===quick && matchesListTag(note)).sort(newestFirst);
  if (!notes.some(note=>note.id===state.noteId)) state.noteId = notes[0]?.id || null;
  $('#note-list').innerHTML = `<div class="note-list-heading"><span>${notes.length} ${notes.length === 1 ? 'note' : 'notes'}</span><button data-new-note class="icon-button" aria-label="Create note">+</button></div>${notes.map(note=>`<button class="note-list-item ${note.id === state.noteId ? 'selected' : ''}" data-note="${escape(note.id)}"><strong>${escape(note.title || 'Untitled note')}</strong><span>${escape(noteExcerpt(note))}</span><span class="note-tag-summary">${noteTagsHTML(note,true)}</span></button>`).join('')}`;
  const note = noteById(state.noteId), doc = $('#note-document');
  if (!note) { doc.dataset.noteId = ''; doc.innerHTML = '<div class="empty"><h2>Room to think</h2><p>Keep your notes here and turn a passage into a task.</p><button data-new-note>Write a note</button></div>'; return; }
  if (doc.dataset.noteId === note.id) {$('#note-tag-summary').innerHTML = noteTagsHTML(note);syncNoteImages(note);syncNotePrivacy(note);return;}
  doc.dataset.noteId = note.id;
  doc.innerHTML = `<div class="document-toolbar"><button id="note-to-task" class="text-button">Create task</button><button id="toggle-preview" class="text-button" aria-pressed="${state.notePreview}">${state.notePreview ? 'Edit' : 'Preview'}</button><span></span><button id="delete-note" class="icon-button" aria-label="Delete note"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12M8 3h4M6 5l1 12h6l1-12M9 8v6m2-6v6"/></svg></button></div><label class="sr-only" for="note-title">Note title</label><input id="note-title" class="note-title" data-note-field="title" value="${escape(note.title)}" placeholder="Untitled note" maxlength="500"><div id="note-tag-summary" class="note-tag-summary">${noteTagsHTML(note)}</div><label class="note-tags">Edit tags<input data-note-field="tags" value="${escape(note.tags.join(', '))}" placeholder="Separate with commas"></label>${privacyOptionsHTML(note,'body','Hide note text behind dots')}<label class="sr-only" for="note-body">Note</label><textarea id="note-body" data-note-field="body" placeholder="Start writing…" spellcheck="true" ${state.notePreview ? 'hidden' : ''}>${escape(note.body)}</textarea><div id="note-preview" aria-label="Formatted note" ${state.notePreview ? '' : 'hidden'}>${notePreviewHTML(note)}</div>`;
  if (note.quick && desktop) $('.document-toolbar').insertAdjacentHTML('afterbegin','<button id="open-desktop-sticky" class="text-button">Open on desktop</button>');
  if (note.plainText) $('#note-body').value = note.body;
  if (note.sourceUrl || note.captureSources?.length) $('#note-preview').insertAdjacentHTML('afterend',captureSourceHTML(note));
  $('#note-to-task').insertAdjacentHTML('afterend','<button id="note-to-schedule" class="text-button">Create schedule</button>');
  $('#note-to-task').insertAdjacentHTML('beforebegin','<button id="insert-note-image" class="text-button">Insert screenshot</button><input id="note-image-file" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden>');
  $('#note-image-file').onchange=event=>{insertNoteImages([...event.target.files]);event.target.value='';};
  if (isNewYearResolutionId(note.id)) {
    const year = note.id.slice(-4);
    $('#note-title').insertAdjacentHTML('afterend',`<p class="quiet">PAN checks in on Sundays in January ${year} and on the last day of each remaining month that year.</p>`);
  } else if (note.quick) {
    $('.document-toolbar').insertAdjacentHTML('afterbegin','<button id="promote-quick-note" class="text-button">Move to Notes</button>');
  }
  if (desktop) {const button = document.createElement('button');button.id = 'float-note';button.className = 'text-button';button.textContent = 'Float as sticky';button.onclick = ()=>desktop.action('float-note',{noteId:note.id});$('.document-toolbar').insertBefore(button,$('.document-toolbar>span'));}
  doc.insertAdjacentHTML('beforeend','<section id="note-screenshots" aria-label="Stored screenshots" hidden><button type="button" id="toggle-screenshots"></button><div id="note-screenshots-body"><div id="note-images"></div><div id="linked-images"></div></div></section>');syncNoteImages(note);coverNote(note);
}
function syncNotePrivacy(note){const boxes=$('#note-document').querySelectorAll('[data-privacy]');boxes[0].checked=!!note.private;if(boxes[1].checked!==isSensitive(note,'body')||!!$('#note-document > [data-sensitive-cover]')!==isSensitive(note,'body')){boxes[1].checked=isSensitive(note,'body');coverNote(note);}}
function syncNoteImages(note) {
  const strip = $('#linked-images'),linked = linkedTaskImages(data,note),stamp = JSON.stringify(linked.map(({image,task})=>[image.id,task.title]));
  if (strip && strip.dataset.images !== stamp) {strip.dataset.images = stamp;strip.innerHTML = linkedImageGallery(linked);}
  syncScreenshotPanel((note.attachments || []).length+linked.length);
  const host = $('#note-images');if (!host) return;const ids = JSON.stringify((note.attachments || []).map(image=>[image.id,image.annotatedDataUrl || image.dataUrl]));if (host.dataset.images === ids) return;host.dataset.images = ids;host.innerHTML = attachmentGallery(note);}
let screenshotsOpen=true;try{screenshotsOpen=localStorage.getItem('crumbs.screenshotsPanel')!=='closed';}catch{}
// Stored screenshots stay docked below the writing instead of scrolling away with it.
function syncScreenshotPanel(count) {
  const panel=$('#note-screenshots'),toggle=$('#toggle-screenshots');if(!panel)return;panel.hidden=!count;
  toggle.textContent=`${screenshotsOpen?'▾':'▸'} Screenshots (${count})`;toggle.setAttribute('aria-expanded',String(screenshotsOpen));$('#note-screenshots-body').hidden=!screenshotsOpen;
}
function newNote(taskId) {
  listTagByView.delete(state.view);
  checkpoint(); const task = taskById(taskId) || routineById(taskId);
  const note = {id:crypto.randomUUID(),title:task?.title || 'Untitled note',body:'',tags:task ? [...task.tags] : [],...linkedNotePrivacy(task),...(!task && state.view==='quick-notes'?{quick:true}:{})};
  data.notes.unshift(note); if (task) task.noteIds.push(note.id);
  state.notePreview = false; save(); openNote(note.id); $('#note-title').focus(); $('#note-title').select();
}
function openNewYearResolution() {
  const year = newYearResolutionEditingYear();
  if (year === null) return;
  const id = newYearResolutionId(new Date(year,0,1));
  if (noteById(id)) {
    openNote(id);
    return;
  }
  const form=$('#resolution-form');
  form.reset();
  form.dataset.year=String(year);
  form.elements.body.setCustomValidity('');
  $('#resolution-heading').textContent=`${NEW_YEAR_RESOLUTION_TITLE} ${year}`;
  $('#resolution-dialog').showModal();
}
function createTaskFromImage(id){
  const note=data.notes.find(note=>note.attachments?.some(image=>image.id===id));if(!note)return;
  createTask(`Review ${note.title || 'screenshot'}`,'',note.id,null,{sourceImage:{noteId:note.id,imageId:id}});
}
async function insertNoteImages(files,position){
  const id=state.noteId,note=noteById(id);if(!note)return;const originalBody=note.body;
  try{
    const images=await Promise.all(files.map(pastedImage)),current=noteById(id);
    placeNoteImages(id,images,current?.body===originalBody ? position : undefined);
  }catch(error){notify(error.message);}
}
function copyTaskImage(id) {
  const image=data.tasks.flatMap(task=>task.attachments || []).find(image=>image.id===id);
  return image && {...structuredClone(image),id:crypto.randomUUID(),copiedFrom:id};
}
function adoptImage(id) {
  const image=copyTaskImage(id);if(!image)return null;const noteId=state.noteId,attach=value=>{const note=value.notes.find(note=>note.id===noteId);note.attachments=[...(note.attachments || []),image];};
  const next=structuredClone(data);attach(next);validateData(next);checkpoint();attach(data);syncNoteImages(noteById(noteId));return image;
}
function placeNoteImages(id,images,position) {
    const current=noteById(id);if(!current)throw Error('This note was removed before the screenshot finished loading.');
    const next=structuredClone(data),target=next.notes.find(note=>note.id===id),at=Math.min(position ?? current.body.length,current.body.length);
    const lineStart=current.body.lastIndexOf('\n',Math.max(0,at-1))+1,lineEnd=current.body.indexOf('\n',at),line=current.body.slice(lineStart,lineEnd<0?undefined:lineEnd),inCell=/^\s*\|.*\|\s*$/.test(line);
    const placements=images.map(image=>imagePlacement(image)).join(inCell?'<br>':'\n'),body=current.body.slice(0,at)+(inCell?'':at&&current.body[at-1]!=='\n'?'\n':'')+placements+(inCell?'':'\n')+current.body.slice(at);
    target.attachments=[...(target.attachments || []),...images];for(const item of [...next.tasks,...(next.schedules || [])])moveItemPassages(item,id,current.body,body);target.body=body;validateData(next);checkpoint();data=next;save();
    if(state.noteId===id){$('#note-document').dataset.noteId='';render();}notify('Screenshot inserted',true);
}
function noteInsertionPosition(target){const rich=richEditor?.sourceSelection();if(rich)return rich.start;if(target?.matches('#note-body,.document-text'))return Number(target.dataset.start || 0)+target.selectionStart;return noteById(state.noteId)?.body.length || 0;}
$('#note-document').addEventListener('paste',event=>{const files=imageFiles(event);if(!files.length || !event.target.closest('#note-body,#note-canvas,#note-preview,#note-rich-editor'))return;event.preventDefault();event.stopPropagation();insertNoteImages(files,noteInsertionPosition(event.target));});
$('#note-document').addEventListener('dragover',event=>{if(event.dataTransfer?.types.includes('Files'))event.preventDefault();});
$('#note-document').addEventListener('drop',event=>{
  // Chromium can include a PNG file in an internal image drag. Let the
  // placement handler reuse its attachment instead of importing that file.
  if(event.dataTransfer?.types.includes(NOTE_IMAGE_DRAG_TYPE))return;
  const files=[...(event.dataTransfer?.files || [])].filter(file=>file.type.startsWith('image/'));if(files.length){event.preventDefault();event.stopPropagation();insertNoteImages(files,noteInsertionPosition(event.target));}
});
function createTask(title,due = '',noteId = null,source = null,schedule = {},screenshots = null) {
  const next = structuredClone(data),note = noteById(noteId);
  const task = {id:crypto.randomUUID(),title:title.trim().replace(/\s+/g,' ').slice(0,500) || 'Untitled task',due,...schedule,priority:'none',completed:false,tags:note ? [...note.tags] : [],noteIds:note ? [note.id] : [],...inheritedPrivacy(note)};
  if (source) task.source = source;
  attachScreenshots(next,task,screenshots);next.tasks.push(task);validateData(next);checkpoint();data = next;state.scheduleId=null;state.taskId = task.id;save();render();renderTaskEditor();notify(source ? 'Task created from passage' : 'Task created',true);
  return task;
}
let routineDraft,rescheduleId;
function showRoutineForm(item,context={}) {
  const start=currentTime(),end=defaultEnd(start),from=state.date || today();
  routineDraft=item ? structuredClone(item) : {title:(context.title || '').trim().replace(/\s+/g,' ').slice(0,500),from,until:'',weekdays:[parseDay(from).getDay()],startTime:end>start?start:'09:00',endTime:end>start?end:'10:00',reminderMinutes:0,tags:context.noteId?[...noteById(context.noteId).tags]:[],noteIds:context.noteId?[context.noteId]:[],...inheritedPrivacy(noteById(context.noteId)),...(context.source?{source:context.source}:{})};
  const occurrenceDay=context.day,baseDraft=structuredClone(routineDraft);if(occurrenceDay)routineDraft={...routineDraft,...routineDraft.exceptions?.[occurrenceDay]};
  $('#schedule-dialog').innerHTML=routineFormHTML(routineDraft);
  if(routineDraft.id){const input=$('#schedule-form [name=details]');sensitive.cover(routineDraft,'details',{anchor:input,label:'schedule details',focus:()=>input.focus()});}
  if(occurrenceDay){$('#schedule-form h2').textContent='Edit '+occurrenceDay+' only';$('#schedule-form [name=frequency]').closest('label').hidden=true;$('#schedule-form [data-weekday-fields]').hidden=true;$('#schedule-form [name=from]').closest('.routine-form-pair').hidden=true;}$('#schedule-dialog').showModal();$('#schedule-form [name=title]').focus();
  $('#cancel-schedule').onclick=()=>$('#schedule-dialog').close();
  $('#schedule-form').onsubmit=event=>{
    event.preventDefault();const form=new FormData(event.target),next={...routineDraft,title:String(form.get('title')).trim(),details:String(form.get('details') || ''),from:form.get('from'),until:form.get('until'),startTime:form.get('startTime'),endTime:form.get('endTime'),frequency:form.get('frequency'),weekdays:form.get('frequency')==='weekly'?form.getAll('weekday').map(Number):[],tags:parseTags(form.get('tags')),reminderMinutes:reminderValue(form.get('reminderMinutes'))};
    if(!next.title || !validRoutine(next)){$('#schedule-error').textContent='Choose a title, at least one weekday, valid dates, and an end later than the start.';return;}
    const current=routineById(next.id);if(next.id && JSON.stringify(current)!==JSON.stringify(baseDraft)){$('#schedule-error').textContent='This routine changed in another window. Close and reopen it before saving.';return;}
    if(occurrenceDay){const patch=Object.fromEntries(['title','details','startTime','endTime','tags','reminderMinutes'].map(key=>[key,next[key]]));checkpoint();(current.exceptions ||= {})[occurrenceDay]=patch;save();render();$('#schedule-dialog').close();renderRight();notify('Updated '+occurrenceDay+' only',true);return;}
    checkpoint();if(current)Object.assign(current,next);else{next.id=crypto.randomUUID();(data.schedules ||= []).push(next);}
    state.occurrenceDay='';state.scheduleId=next.id;state.taskId=null;state.view='schedule';state.scheduleRange=next.frequency==='weekly'?'week':'month';$('#schedule-range').value=state.scheduleRange;if(!current)state.date=next.frequency==='once'||next.from>today()?next.from:today();state.query='';state.tag='';$('#search').value='';save();render();$('#schedule-dialog').close();notify(current?'Routine updated':'Routine added',true);
  };
  $('#schedule-form [name=startTime]').oninput=event=>updateDefaultEnd(event.target,$('#schedule-form [name=endTime]'));
  $('#schedule-form [name=frequency]').onchange=event=>{$('#schedule-form [data-weekday-fields]').hidden=event.target.value!=='weekly';};
}
function routineFromSelection() {
  const selection=selectedPassage,note=selection&&noteById(selection.noteId);if(!note || note.body!==selection.body){hideSelection();return;}
  const source=textAnchor(note.id,note.body,selection.start,selection.end);hideSelection();showRoutineForm(null,{title:selection.visibleText || source.quote,noteId:note.id,source});
}
function focusSteps() {
  const details=$('#editor [data-task-field=details]');if(!details)return;
  // Covered details stay covered until they are clicked.
  const target=details.offsetParent?details:$('#editor [data-sensitive-cover]');target?.focus();target?.scrollIntoView({block:'center'});notify(BREAK_DOWN_HINT);
}
function showReschedule() {
  const task=taskById(state.taskId);if(!task)return;rescheduleId=task.id;
  const first=firstDay(task)>=today()?firstDay(task):today();$('#reschedule-date').value=first;$('#reschedule-until').value=isRange(task)?movedDates(task,first).due:'';$('#reschedule-start').value=task.startTime || '';$('#reschedule-end').value=task.endTime || '';$('#reschedule-error').textContent='';$('#reschedule-dialog').showModal();
}
function showCapture(day = state.view === 'calendar' ? state.date : '',time = '') {
  if (['notes','quick-notes','reminders'].includes(state.view) || state.view === 'completed' || state.view === 'schedule' || state.query) navigate('calendar');
  delete $('#task-start').dataset.clockDefault;delete $('#task-end').dataset.clockDefault;$('#task-end').dataset.autoEnd='true';$('#task-date').value = day; $('#task-until').value = ''; $('#task-start').value = time; $('#task-end').value = time ? defaultEnd(time) : ''; $('#capture').hidden = false; $('#task-title').focus();
  captureAllDayReminder.refresh();
}
// New task (button or Ctrl N) starts at the present: today and the current time, kept live until edited.
function showPresentCapture() {
  const now=currentTime();showCapture(today(),now);$('#task-start').dataset.clockDefault='true';
}
function hideSelection() { $('#selection-menu').hidden = true; selectedPassage = null;documentEditor?.selection.clear(false); }
function showSelectionMenu(text,x,y,selectionRects) {
  const menu=$('#selection-menu');$('#selection-excerpt').textContent=text;$('#selection-font').value=richEditor?.currentFont() || noteById(state.noteId)?.fontFamily || 'system';if($('#selection-size'))$('#selection-size').value=richEditor?.currentSize() || 'normal';menu.hidden=false;menu.style.maxHeight='';
  const dom=window.getSelection(),rects=(selectionRects || (dom?.rangeCount&&!dom.isCollapsed?[...dom.getRangeAt(0).getClientRects()]:[])).filter(rect=>rect.bottom>58&&rect.top<innerHeight-10);
  if (selectionRects && !rects.length) {hideSelection();return;}
  if(rects.length)x=rects[0].left;
  const top=rects.length?Math.min(...rects.map(r=>r.top)):y-15,bottom=rects.length?Math.max(...rects.map(r=>r.bottom)):y-15;
  const height=menu.offsetHeight,width=menu.offsetWidth;
  let left=Math.max(10,Math.min(innerWidth-width-10,x)),at=bottom+12;
  if(at+height>innerHeight-10){if(top-height-12>=58)at=top-height-12;else{const right=rects.length?Math.max(...rects.map(r=>r.right)):x;if(right+12+width<innerWidth-10)left=right+12;else{const edge=rects.length?Math.min(...rects.map(r=>r.left)):x;if(edge-width-12>=10)left=edge-width-12;else{const below=innerHeight-bottom-22,above=top-70;if(Math.max(below,above)>=64){menu.style.maxHeight=`${Math.max(below,above)}px`;at=below>=above?bottom+12:58;}else at=innerHeight-height-10;}}}}
  menu.style.left=`${left}px`;menu.style.top=`${Math.max(58,Math.min(innerHeight-menu.offsetHeight-10,at))}px`;

}
function inspectSelection(event) {
  if(event?.type==='keyup'&&!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const input = $('#note-body'), note = noteById(state.noteId);
  if (suppressSelection || !input || !note || document.activeElement !== input) return;
  const {selectionStart:start,selectionEnd:end} = input;
  if (end <= start || !note.body.slice(start,end).trim()) { hideSelection(); return; }
  selectedPassage = {noteId:note.id,start,end,body:note.body};
  const bounds = input.getBoundingClientRect();
  showSelectionMenu(note.body.slice(start,end).trim(),bounds.left,bounds.top,textRectangles(input,start,end));
}
function taskFromSelection() {
  const selection = selectedPassage, note = selection && noteById(selection.noteId);
  if (!note || selection.body !== note.body) { hideSelection(); return; }
  const source = textAnchor(note.id,note.body,selection.start,selection.end);
  const title = selection.visibleText || source.quote;
  hideSelection(); createTask(title,'',note.id,source);
}
function openPassage(taskId,index) {
  const task = taskById(taskId) || routineById(taskId), source = index===undefined?task?.source:itemPassages(task)[Number(index)], note = source && noteById(source.noteId);
  if (!note) return;
  state.view = 'notes'; state.noteId = note.id; state.taskId = routineById(taskId)?null:task.id;state.scheduleId=routineById(taskId)?task.id:null;state.query = ''; state.tag = ''; state.notePreview = false; $('#search').value = '';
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
  linkedItems().forEach(task=>{task.noteIds = task.noteIds.filter(noteId=>noteId !== id); removeItemPassages(task,id);});
  state.noteId = null; $('#note-document').dataset.noteId = ''; hideSelection(); commit('Note deleted'); renderTaskEditorIfOpen();
}
function renderTaskEditorIfOpen() { if (taskById(state.taskId)) renderTaskEditor(); }

const noteReminderDialog = $('#note-reminder-dialog'), noteReminderForm = $('#note-reminder-form');
function showReminderDialog(note) {
  noteReminderForm.reset();
  noteReminderForm.dataset.noteId = note?.id || '';
  $('#note-reminder-title').textContent = note ? note.title || 'Untitled note' : '';
  $('#note-reminder-error').textContent = '';
  noteReminderDialog.showModal();
  noteReminderForm.elements.when.focus();
}
$('#new-reminder').onclick = ()=>showReminderDialog();
$('#open-new-year-resolution').onclick = openNewYearResolution;
$('#resolution-cancel').onclick = () => $('#resolution-dialog').close();
$('#resolution-form').elements.body.oninput = event => event.target.setCustomValidity('');
$('#resolution-form').onsubmit = event => {
  event.preventDefault();
  const form=event.currentTarget,year=newYearResolutionEditingYear(),body=form.elements.body.value.trim();
  if (year === null || String(year) !== form.dataset.year) {
    $('#resolution-dialog').close();
    updateResolutionButton();
    notify('The resolution entry window has changed.');
    return;
  }
  if (!body) {
    form.elements.body.setCustomValidity('Enter a resolution or choose Cancel.');
    form.reportValidity();
    return;
  }
  const id=newYearResolutionId(new Date(year,0,1));
  if (!noteById(id)) {
    checkpoint();
    data.notes.unshift({id,title:`${NEW_YEAR_RESOLUTION_TITLE} ${year}`,body,tags:[],quick:true});
    state.notePreview=false;
    save();
  }
  $('#resolution-dialog').close();
  openNote(id);
};
$('#note-reminder-cancel').onclick = ()=>noteReminderDialog.close();
noteReminderForm.onsubmit = async event=>{
  event.preventDefault();
  const submit = noteReminderForm.querySelector('[type=submit]');
  if (submit.disabled) return;
  submit.disabled = true;
  const error = $('#note-reminder-error');
  error.textContent = '';
  try {
    const itemId = noteReminderForm.dataset.noteId;
    const result = await desktop.action(itemId ? 'capture-note-reminder' : 'capture-reminder',{itemId,
      when:noteReminderForm.elements.when.value,body:noteReminderForm.elements.body.value});
    if (result.error) {error.textContent = result.error;return;}
    if (!result.ok) {error.textContent = 'Crumbs could not confirm the save.';return;}
    noteReminderDialog.close();
    notify('Reminder scheduled',true);
  } catch {error.textContent = 'Crumbs could not confirm the save.';}
  finally {submit.disabled = false;}
};

document.addEventListener('click',event=>{
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) navigate(button.dataset.view);
  if (button.dataset.task) openTask(button.dataset.task);
  if (button.dataset.openCapture) desktop?.openCaptureSource(button.dataset.openCapture,
    button.dataset.captureIndex===undefined ? undefined : Number(button.dataset.captureIndex)).catch(()=>notify('The source page could not be opened.'));
  if(button.id==='toggle-screenshots'){screenshotsOpen=!screenshotsOpen;try{localStorage.setItem('crumbs.screenshotsPanel',screenshotsOpen?'open':'closed');}catch{}syncNoteImages(noteById(state.noteId));}
  if(button.id==='insert-note-image')$('#note-image-file').click();
  if(button.dataset.useImage){const image=copyTaskImage(button.dataset.useImage);if(image)try{placeNoteImages(state.noteId,[image]);}catch(error){notify(error.message);}}
  if(button.dataset.createImageTask)createTaskFromImage(button.dataset.createImageTask);
  if(button.dataset.schedule)openRoutine(button.dataset.schedule,button.dataset.occurrence);
  if(button.hasAttribute('data-close-schedule')){state.scheduleId=null;renderRight();}
  if(button.hasAttribute('data-new-schedule') || button.id==='new-schedule')showRoutineForm();
  if(button.dataset.editOccurrence)showRoutineForm(routineById(state.scheduleId),{day:button.dataset.editOccurrence});
  if(button.dataset.deleteOccurrence||button.dataset.resetOccurrence){const item=routineById(state.scheduleId),day=button.dataset.deleteOccurrence||button.dataset.resetOccurrence;checkpoint();if(button.dataset.resetOccurrence)delete item.exceptions[day];else (item.exceptions ||= {})[day]={cancelled:true};state.scheduleId=null;commit(button.dataset.resetOccurrence?'Date restored':'Deleted '+day+' only');}
  if(button.dataset.editSchedule)showRoutineForm(routineById(button.dataset.editSchedule));
  if(button.dataset.deleteSchedule){checkpoint();data.schedules=data.schedules.filter(item=>item.id!==button.dataset.deleteSchedule);state.scheduleId=null;commit('Routine deleted');}
  if(button.id==='schedule-to-note')newNote(state.scheduleId);
  if(button.dataset.unlinkScheduleNote){const item=routineById(state.scheduleId);checkpoint();item.noteIds=item.noteIds.filter(id=>id!==button.dataset.unlinkScheduleNote);if(item.source?.noteId===button.dataset.unlinkScheduleNote)delete item.source;commit();}
  if(button.id==='note-to-schedule'){const note=noteById(state.noteId);showRoutineForm(null,{title:note.title,noteId:note.id});}
  if(button.id==='overdue-done'){checkpoint();taskById(state.taskId).completed=true;commit('Task completed');renderTaskEditor();}
  if(button.id==='overdue-reschedule')showReschedule();
  if(button.dataset.restoreTask&&taskById(button.dataset.restoreTask)){checkpoint();delete taskById(button.dataset.restoreTask).archived;commit('Task restored');renderTaskEditorIfOpen();}
  if(button.dataset.reschedule){openTask(button.dataset.reschedule);showReschedule();}
  if(button.dataset.briefOccurrence){const item=routineById(button.dataset.briefOccurrence);if(item){openRoutine(item.id,today());showRoutineForm(item,{day:today()});}}
  if (button.id==='open-desktop-sticky') desktop?.action('open-sticky',{id:state.noteId}).then(result=>{if(result.error)notify(result.error);});
  if (button.dataset.note) {
    button.closest('#delivered-reminder-dialog')?.close();
    openNote(button.dataset.note);
  }
  if (button.dataset.passage) openPassage(button.dataset.passage,button.dataset.passageIndex);
  if (button.dataset.day) { state.date = button.dataset.day; state.taskId = null;state.scheduleId=null; if (state.view !== 'calendar') state.view = 'calendar'; state.query = ''; state.tag = ''; $('#search').value = ''; render(); }
  if (button.dataset.addDay) { state.date = button.dataset.addDay; const time = button.dataset.addTime || ''; render(); showCapture(button.dataset.addDay,time); }
  if (button.dataset.period) { state.date = shiftMonth(state.date,Number(button.dataset.period)); render(); }
  if (button.hasAttribute('data-new-note')) newNote();
  if (button.hasAttribute('data-close-task')) { state.taskId = null; renderRight(); }
  if (button.hasAttribute('data-tag')) { state.tag = button.dataset.tag; state.view = 'tasks'; state.taskId = null; state.query = ''; $('#search').value = ''; render(); }
  if (button.dataset.unlink) { const task = taskById(state.taskId); checkpoint(); task.noteIds = task.noteIds.filter(id=>id !== button.dataset.unlink); removeItemPassages(task,button.dataset.unlink); commit(); renderTaskEditor(); }
  if (button.dataset.unlinkPassage) {const item=taskById(state.taskId) || routineById(state.scheduleId),index=Number(button.dataset.unlinkPassage);if(item&&itemPassages(item)[index]){checkpoint();unlinkPassage(item,index);commit('Passage unlinked. The note is still linked.');renderTaskEditorIfOpen();}}
  if (button.id === 'task-to-note') newNote(state.taskId);
  if (button.id === 'note-to-task') { const note = noteById(state.noteId); createTask(note.title,'',note.id,note.body.trim() ? textAnchor(note.id,note.body,0,note.body.length) : null); }
  if (button.id === 'delete-task') removeTask(state.taskId);
  if (button.id === 'delete-note') removeNote(state.noteId);
  if (button.id==='add-note-reminder') {
    const note=noteById(state.noteId);
    if (!note || !desktop) return;
    showReminderDialog(note);
    return;
  }
  if (button.dataset.openReminder) {openReminder(button.dataset.openReminder);return;}
  if (button.dataset.linkedReminderTask) {
    button.closest('#delivered-reminder-dialog')?.close();
    openNotificationTask(button.dataset.linkedReminderTask);
    return;
  }
  if (button.dataset.deleteReminder) {
    button.closest('#delivered-reminder-dialog')?.close();
    checkpoint();
    data.reminders = data.reminders.filter(item=>item.id!==button.dataset.deleteReminder);
    commit('Reminder deleted');
    return;
  }
  if (button.id==='promote-quick-note') {
    const note=noteById(state.noteId);
    if (note?.quick && !isNewYearResolutionId(note.id)) {checkpoint();delete note.quick;$('#note-document').dataset.noteId='';save();openNote(note.id);notify('Moved to Notes',true);}
    return;
  }
  if (button.id === 'toggle-preview') {state.notePreview = !state.notePreview; hideSelection(); $('#note-document').dataset.noteId = ''; renderNotes();}
  if (button.dataset.deleteImage) {
    checkpoint();for (const item of [...data.tasks,...data.notes]) if (item.attachments?.some(image=>image.id === button.dataset.deleteImage)) item.attachments = item.attachments.filter(image=>image.id !== button.dataset.deleteImage);
    commit('Screenshot removed');renderTaskEditorIfOpen();
  }
});
document.addEventListener('change',event=>{
  const input = event.target;
  if(input.id==='show-tasks' || input.id==='show-schedules'){state.showTasks=$('#show-tasks').checked;state.showSchedules=$('#show-schedules').checked;try{localStorage.setItem('crumbs.calendarLayers',JSON.stringify({tasks:state.showTasks,schedules:state.showSchedules}));}catch{}renderCalendar();}
  if(input.dataset.privacy){const item=input.closest('#editor')?taskById(state.taskId):noteById(state.noteId);if(item)setPrivacy(item,input.dataset.privacy,input.checked);}
  if(input.dataset.schedulePrivacy){const item=routineById(state.scheduleId);if(item)setPrivacy(item,input.dataset.schedulePrivacy,input.checked);}
  if(input.id==='connect-schedule-note' && input.value){checkpoint();routineById(state.scheduleId).noteIds.push(input.value);commit();}
  if(input.id==='connect-note-schedule' && input.value){checkpoint();routineById(input.value).noteIds.push(state.noteId);commit();}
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
    linkedItems().forEach(task=>{moveItemPassages(task,note.id,note.body,body);});
    note.body = body; $('#note-body').value = body; save(); render(); renderTaskEditorIfOpen();
  }
});
document.addEventListener('focusin',event=>{ if (event.target.dataset.taskField || event.target.dataset.noteField) checkpoint(); });
document.addEventListener('input',event=>{
  const input = event.target, taskField = input.dataset.taskField, noteField = input.dataset.noteField;
  if (taskField) {
    const task = taskById(state.taskId), candidate = {...task}; input.setCustomValidity('');
    if (taskField === 'lastDay') {
      if (input.value && task.due && input.value < firstDay(task)) {input.setCustomValidity('Choose an end date on or after the first date.');if (input.value >= '1000') input.reportValidity();return;}
      Object.assign(candidate,taskDates(firstDay(task),input.value));
    } else if (taskField === 'due') Object.assign(candidate,movedDates(task,input.value));
    else candidate[taskField] = taskField === 'reminderMinutes' ? reminderValue(input.value) : taskField === 'tags' ? [...new Set(input.value.split(',').map(tag=>tag.trim()).filter(Boolean))] : input.value;
    if (taskField === 'due' && !input.value) {candidate.startTime = ''; candidate.endTime = '';candidate.allDayReminderTime='';}
    if(taskField==='allDayReminderTime'&&input.value)candidate.due ||= state.date;
    if(taskField==='allDayReminderTime'&&input.value&&!validTime(input.value)){input.setCustomValidity('Choose a valid reminder time.');input.reportValidity();return;}
    if (taskField === 'startTime' && input.value) {candidate.due ||= state.date; if (!candidate.endTime || candidate.endTime <= input.value) candidate.endTime = defaultEnd(input.value);}
    if (!validSchedule(candidate)) {input.setCustomValidity('Choose an end time later than the start time, on the same day.'); input.reportValidity(); return;}
    Object.assign(task,candidate); save(); render();
    if (taskField === 'startTime') $('[data-task-field=endTime]').value = task.endTime;
    if (taskField === 'due' && task.due) {const until = $('[data-task-field=lastDay]');until.value = isRange(task) ? task.due : '';until.setCustomValidity('');}
    if (taskField === 'lastDay') $('[data-task-field=due]').value = firstDay(task);
    if (taskField === 'due' && !task.due) renderTaskEditor();
    if(taskField==='reminderMinutes'&&!task.startTime)renderTaskEditor();
  }
  if (noteField) {
    const note = noteById(state.noteId);
    if (noteField === 'body') { linkedItems().forEach(task=>{moveItemPassages(task,note.id,note.body,input.value);}); hideSelection(); }
    note[noteField] = noteField === 'tags' ? [...new Set(input.value.split(',').map(tag=>tag.trim()).filter(Boolean))] : input.value;
    if (noteField === 'body'&&!$('#note-preview').hidden) $('#note-preview').innerHTML = notePreviewHTML(note);
    save();if(noteField==='tags')render();else refreshNoteTyping(note);
  }
});
['mouseup','keyup','select'].forEach(type=>document.addEventListener(type,event=>{if (event.target.id === 'note-body') inspectSelection(event);}));
function inspectPreviewSelection(event) {
  if(event?.type==='keyup'&&!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
  const preview=$('#note-preview'),note=noteById(state.noteId),selection=previewSelection(preview);if(!note)return;
  if(!selection){hideSelection();return;}
  const {start,end,rect}=selection;
  selectedPassage={noteId:note.id,start,end,body:note.body,visibleText:selection.visibleText};
  showSelectionMenu(selection.visibleText,rect.left,rect.bottom);
}
['mouseup','keyup'].forEach(type=>document.addEventListener(type,event=>{if (event.target.closest('#note-preview')) inspectPreviewSelection(event);}));
document.addEventListener('selectionchange',()=>{const preview=$('#note-preview'),selection=previewSelection(preview);for(const figure of document.querySelectorAll('#note-preview [data-source-start]'))figure.classList.toggle('is-range-selected',!!selection&&selection.start<Number(figure.dataset.sourceEnd)&&selection.end>Number(figure.dataset.sourceStart));});
$('#selection-to-task').addEventListener('pointerdown',event=>event.preventDefault());
$('#selection-to-task').onclick = taskFromSelection;
$('#selection-to-existing').addEventListener('pointerdown',event=>event.preventDefault());
$('#selection-to-existing').onclick=()=>{
  const selection=selectedPassage,note=selection&&noteById(selection.noteId);if(!note||note.body!==selection.body)return;
  const source=textAnchor(note.id,note.body,selection.start,selection.end);hideSelection();
  let dialog=$('#passage-task-dialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='passage-task-dialog';dialog.setAttribute('aria-label','Add passage to task');document.body.append(dialog);}
  const choices=activeTasks().filter(task=>!task.completed);
  dialog.innerHTML=`<form><h2>Add passage to task</h2><blockquote class="source-quote">${passageHTML(source)}</blockquote><label>Existing task<select name="task" required><option value="">Choose a task…</option>${choices.map(task=>`<option value="${escape(task.id)}">${escape(task.title)}${task.due?' · '+escape(task.due):''}</option>`).join('')}</select></label>${choices.length?'':'<p>No open tasks. Create or reopen one first.</p>'}<p role="alert"></p><div class="dialog-actions"><button type="button" data-cancel-passage>Cancel</button><button type="submit" class="primary" ${choices.length?'':'disabled'}>Add passage</button></div></form>`;
  dialog.querySelector('[data-cancel-passage]').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=event=>{event.preventDefault();if(noteById(note.id)?.body!==selection.body){dialog.querySelector('[role=alert]').textContent='This note changed. Select the passage again.';return;}const task=taskById(new FormData(event.target).get('task'));if(!task)return;
    if(itemPassages(task).some(item=>item.noteId===source.noteId&&item.start===source.start&&item.end===source.end)){dialog.close();notify('This passage is already linked');return;}
    checkpoint();if(!task.noteIds.includes(note.id))task.noteIds.push(note.id);if(!task.source)task.source=source;else (task.passages ||= []).push(source);dialog.close();state.taskId=task.id;commit('Passage added to task');renderTaskEditor();
  };dialog.showModal();dialog.querySelector('select').focus();
};

$('#selection-to-schedule').addEventListener('pointerdown',event=>event.preventDefault());
$('#selection-to-schedule').onclick=routineFromSelection;
document.addEventListener('pointerdown',event=>{
  if (!event.target.closest('#selection-menu,#note-canvas,#note-rich-editor,.note-formatting,#rich-table-tools') && event.target.id !== 'note-body') hideSelection();
  if (!event.target.closest('#settings') && !event.target.closest('#settings-toggle')) closeSettings();
});
$('#calendar').addEventListener('dblclick',event=>{if (!event.target.closest('[data-task],[data-open-reminder]')) { const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay; if (day) showCapture(day,event.target.closest('[data-add-time]')?.dataset.addTime || ''); }});
$('#calendar').addEventListener('click',event=>{
  if (event.target.closest('button')) return;
  const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay; if (!day) return;
  const sameMonth = day.slice(0,7) === state.date.slice(0,7); state.date = day; state.taskId = null;state.scheduleId=null;
  if (!sameMonth) {render(); return;}
  document.querySelectorAll('[data-calendar-day]').forEach(cell=>cell.classList.toggle('selected-day',cell.dataset.calendarDay === day));
  renderMiniCalendar(); renderRight();
});
let draggedDay;
$('#calendar').addEventListener('dragstart',event=>{ const id = event.target.closest('[data-task]')?.dataset.task; if (id) { draggedDay = event.target.closest('[data-calendar-day]')?.dataset.calendarDay; event.dataTransfer.setData('text/plain',id); event.dataTransfer.effectAllowed = 'move'; }});
$('#calendar').addEventListener('dragover',event=>{ if (event.target.closest('[data-calendar-day]')) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; }});
$('#calendar').addEventListener('drop',event=>{
  const day = event.target.closest('[data-calendar-day]')?.dataset.calendarDay, task = taskById(event.dataTransfer.getData('text/plain'));
  if (!day || !task) return; event.preventDefault();// Dragging any day of a range moves the whole range by the same distance.
  const candidate = {...task,...movedDates(task,isRange(task) && draggedDay ? addDays(task.startDate,daysBetween(draggedDay,day)) : day)};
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
  const startTime = $('#task-start').value, endTime = $('#task-end').value || (startTime ? defaultEnd(startTime) : '');
  let dates;try {dates = taskDates($('#task-date').value,$('#task-until').value);} catch(error) {notify(error.message);return;}
  const {due,startDate} = dates,color = pickedColor($('#capture'),'task-color');
  $('#task-end').setCustomValidity('');
  if (!validSchedule({due,startTime,endTime})) {$('#task-end').setCustomValidity('Choose a date, start time, and a later end time.');$('#task-end').reportValidity();return;}
  try {createTask(title,due,null,null,{...(startDate ? {startDate} : {}),...(color ? {color} : {}),startTime,endTime,allDayReminderTime:startTime||!due?'':captureAllDayReminder.input.value || '09:00',reminderMinutes:reminderValue($('#task-reminder').value)},captureScreenshots.value());} catch(error) {notify(error.message);return;}
  captureScreenshots.clear();clearColor($('#capture'),'task-color');$('#task-title').value = '';captureAllDayReminder.input.value='09:00';delete captureAllDayReminder.input.dataset.clockDefault;$('#capture').hidden = true;
};
$('#task-start').oninput = ()=>{if($('#task-start').value)$('#task-date').value ||= today();updateDefaultEnd($('#task-start'),$('#task-end'));$('#task-end').setCustomValidity('');};
$('#reschedule-cancel').onclick=()=>$('#reschedule-dialog').close();
$('#reschedule-start').oninput=()=>updateDefaultEnd($('#reschedule-start'),$('#reschedule-end'));
$('#reschedule-form').onsubmit=event=>{
  event.preventDefault();const task=taskById(rescheduleId),startTime=$('#reschedule-start').value,endTime=$('#reschedule-end').value;
  if(!task){$('#reschedule-dialog').close();return;}
  let dates;try{dates=taskDates($('#reschedule-date').value,$('#reschedule-until').value);}catch(error){$('#reschedule-error').textContent=error.message;return;}
  const {due}=dates,candidate={...task,...dates,startTime,endTime};
  if(!due || !validSchedule(candidate) || taskFollowUp(candidate)?.at<=Date.now()){$('#reschedule-error').textContent='Choose a future date or end time, with an end later than the start.';return;}
  checkpoint();Object.assign(task,candidate);state.date=firstDay(candidate);$('#reschedule-dialog').close();commit('Task rescheduled');renderTaskEditor();
};
$('#task-end').oninput = ()=>$('#task-end').setCustomValidity('');
$('#capture-close').onclick = ()=>{$('#capture').hidden = true;};
$('#new-task').onclick = ()=>showPresentCapture(); $('#new-note').onclick = ()=>newNote();
$('#search').oninput = event=>{state.query = event.target.value; $('#capture').hidden = true; hideSelection(); render();};
$('#previous').onclick = ()=>{state.date = (state.view==='schedule'?state.scheduleRange==='month':state.mode==='month') ? shiftMonth(state.date,-1) : addDays(state.date,-7); render();};
$('#next').onclick = ()=>{state.date = (state.view==='schedule'?state.scheduleRange==='month':state.mode==='month') ? shiftMonth(state.date,1) : addDays(state.date,7); render();};
$('#today').onclick = ()=>{state.date = today(); state.taskId = null;state.scheduleId=null; render();};
$('#calendar-mode').onchange = event=>{state.mode = event.target.value;try {localStorage.setItem('crumbs.calendarMode',state.mode);} catch {}render();};
$('#schedule-range').onchange=event=>{state.scheduleRange=event.target.value;render();};
$('#task-sort').onchange = renderList;
$('#sidebar-toggle').onclick = ()=>document.body.classList.toggle('sidebar-collapsed');
function closeSettings() { $('#settings').hidden = true; $('#settings-toggle').setAttribute('aria-expanded','false'); }
$('#settings-toggle').onclick = ()=>{const open = $('#settings').hidden; $('#settings').hidden = !open; $('#settings-toggle').setAttribute('aria-expanded',String(open));};
$('#theme').onclick = ()=>{theme = theme === 'dark' ? 'light' : 'dark'; try {localStorage.setItem('crumbs.theme',theme);} catch {} setTheme(); closeSettings();};
const setupChrome = $('#setup-chrome'), chromeSetupStatus = $('#chrome-setup-status');
$('#chrome-setup').hidden = !desktop?.setupChrome;
setupChrome.onclick = async ()=>{
  setupChrome.disabled = true;
  chromeSetupStatus.hidden = true;
  try {
    const result = await desktop.setupChrome();
    if (result.canceled) return;
    chromeSetupStatus.textContent = result.ok
      ? 'Helper registered. Open Crumbs Companion in Chrome to try a capture.'
      : result.error;
    chromeSetupStatus.hidden = false;
  } catch {
    chromeSetupStatus.textContent = 'Chrome capture setup could not finish. Try again.';
    chromeSetupStatus.hidden = false;
  } finally {
    setupChrome.disabled = false;
  }
};
$('#data-folder').hidden = !desktop; $('#data-folder').onclick = ()=>{desktop?.showDataFolder(); closeSettings();};
for (const id of ['open-widget','new-sticky','open-quick','quick-access-settings','notification-settings','passphrase-settings','pan-settings','pan-activity-settings','quit-app']) $('#'+id).hidden = !desktop;
if (desktop) {
  const applySettings = settings=>{
    $('#app-version').textContent=settings.appVersion ? `v${settings.appVersion}` : '';$('#app-version').hidden=!settings.appVersion;
    $('#main-pin').hidden = false;$('#main-pin').setAttribute('aria-pressed',String(!!settings.mainPinned));$('#main-pin').title = settings.mainPinned ? 'Turn off Always on top' : 'Always on top';
    // PAN is silent until a voice is chosen, and the menu always shows what will actually be heard.
    const pan=settings.notificationStyle==='pan',voice=settings.notificationVoice || 'female';$('#notification-voice option[value=windows]').hidden=pan;
    $('#notification-voice').value=pan&&(settings.panSound!==true||voice==='windows')?'off':voice;$('#preview-reminder-voice').disabled=!['female','male'].includes($('#notification-voice').value);
    $('#notification-style').value = settings.notificationStyle;
    $('#pan-settings').hidden = settings.notificationStyle!=='pan';$('#pan-visible').checked=settings.panVisible!==false;$('#pan-brief').checked=settings.panBrief!==false;
    $('#quiet-hours').checked=settings.quietHoursEnabled===true;$('#quiet-hours-times').hidden=!settings.quietHoursEnabled;
    for(const [id,key] of [['quiet-start','quietHoursStart'],['quiet-end','quietHoursEnd'],['nudge-limit','panNudgeLimit']])if(document.activeElement!==$('#'+id))$('#'+id).value=settings[key];
    if(document.activeElement!==$('#pan-activity-retention'))$('#pan-activity-retention').value=settings.panActivityRetentionDays??90;
    const activityError=settings.panActivityStatus?.error||'';$('#pan-activity-status').textContent=activityError;$('#pan-activity-status').hidden=!activityError;
    $('#pan-activity-warning').textContent=activityError;$('#pan-activity-warning').hidden=!activityError;
    const error=settings.notificationStatus?.error || '';$('#notification-status').textContent=error;$('#notification-status').hidden=!error;
    $('#start-with-windows').checked = settings.startWithWindows;$('#start-with-windows').disabled = !settings.startupAvailable;$('#startup-help').textContent = settings.startupError || (settings.startupAvailable ? 'Shows the widget after Windows sign-in. A locked workspace asks for your passphrase first.' : 'Windows startup is available in the packaged app.');
    $('#shortcut').value = settings.shortcut;$('#widget-autostart').checked = settings.widgetAutoOpen;
    $('#shortcut-status').textContent = settings.shortcutError || `${settings.shortcut} opens quick access.`;
    theme = settings.theme;document.documentElement.dataset.theme = theme;$('#theme').textContent = theme === 'dark' ? 'Use light mode' : 'Use dark mode';
    try {localStorage.setItem('crumbs.theme',theme);} catch {}
  };
  applySettings(desktop.bootstrap().settings);
  $('#main-pin').onclick = async()=>{const result = await desktop.configure({mainPinned:$('#main-pin').getAttribute('aria-pressed') !== 'true'});if (result.error) notify(result.error);else applySettings(result.settings);};
  const command = async(name,payload)=>{closeSettings();const result = await desktop.action(name,payload);if (result.error) notify(result.error);};
  $('#open-widget').onclick = ()=>command('widget');$('#new-sticky').onclick = ()=>command('new-sticky');$('#open-quick').onclick = ()=>command('quick');$('#quit-app').onclick = ()=>command('quit');$('#show-brief').onclick = ()=>command('show-brief');
  $('#save-shortcut').onclick = async()=>{const result = await desktop.configure({shortcut:$('#shortcut').value.trim()});if (result.error) $('#shortcut-status').textContent = result.error;else applySettings(result.settings);};
  $('#start-with-windows').onchange = async event=>{const result = await desktop.configure({startWithWindows:event.target.checked});if (result.error) {notify(result.error);applySettings(result.settings);} };
  $('#widget-autostart').onchange = async event=>{const result = await desktop.configure({widgetAutoOpen:event.target.checked});if (result.error) notify(result.error);};
  $('#preview-reminder-voice').onclick=async()=>{const result=await desktop.action('preview-reminder-voice');if(result.error)notify(result.error);else notify(`Voice: ${result.voice}${result.requestedGenderAvailable===false?' (Windows default; requested voice is not installed)':''}`);};
  const configure=async patch=>{const result=await desktop.configure(patch);if(result.error)notify(result.error);if(result.settings)applySettings(result.settings);};
  $('#notification-voice').onchange=event=>{const {value}=event.target;configure($('#notification-style').value!=='pan'?{notificationVoice:value}:value==='off'?{panSound:false}:{panSound:true,notificationVoice:value});};
  $('#notification-style').onchange=event=>configure({notificationStyle:event.target.value});
  for(const [id,key] of [['pan-visible','panVisible'],['pan-brief','panBrief'],['quiet-hours','quietHoursEnabled']])$('#'+id).onchange=event=>configure({[key]:event.target.checked});
  for(const [id,key] of [['quiet-start','quietHoursStart'],['quiet-end','quietHoursEnd']])$('#'+id).onchange=event=>configure({[key]:event.target.value});
  $('#nudge-limit').onchange=event=>configure({panNudgeLimit:event.target.valueAsNumber});$('#pan-reset-position').onclick=()=>configure({panPosition:null,panVisible:true});
  $('#pan-activity-retention').onchange=async event=>{const result=await desktop.configure({panActivityRetentionDays:event.target.valueAsNumber});if(result.error)notify(result.error);if(result.settings){event.target.value=result.settings.panActivityRetentionDays;applySettings(result.settings);}};
  let lockEnabled = desktop.lockEnabled();
  const showLock = ()=>{
    $('#passphrase-intro').textContent = lockEnabled ? 'Crumbs asks for your passphrase when it starts. Use Quit Crumbs to lock it. Exported files are not encrypted.' : 'Encrypt your tasks, notes, and screenshots, and ask for a passphrase when Crumbs starts. A forgotten passphrase cannot be recovered. Reminders wait until you unlock Crumbs.';
    $('#passphrase-current-field').hidden = $('#passphrase-off').hidden = !lockEnabled;$('#passphrase-save').textContent = lockEnabled ? 'Change passphrase' : 'Turn on';
  };
  const changeLock = async(action,done)=>{
    const status = $('#passphrase-status'),buttons = [$('#passphrase-save'),$('#passphrase-off')];buttons.forEach(button=>{button.disabled = true;});status.textContent = 'Working…';
    try {
      const result = await desktop.changeLock({action,current:$('#passphrase-current').value,passphrase:$('#passphrase-new').value});
      if (typeof result.enabled === 'boolean') lockEnabled = result.enabled;
      if (!result.error) $('#passphrase-form').reset();
      showLock();status.textContent = result.error || result.warning || done;
    } catch {status.textContent = 'The passphrase could not be changed.';} finally {buttons.forEach(button=>{button.disabled = false;});}
  };
  $('#passphrase-form').onsubmit = event=>{
    event.preventDefault();
    if ($('#passphrase-new').value.length < 8) {$('#passphrase-status').textContent = 'Use a passphrase of at least 8 characters.';return;}
    if ($('#passphrase-new').value !== $('#passphrase-repeat').value) {$('#passphrase-status').textContent = 'The new passphrases do not match.';return;}
    changeLock(lockEnabled ? 'change' : 'enable',lockEnabled ? 'Passphrase changed.' : 'Passphrase lock is on.');
  };
  $('#passphrase-off').onclick = ()=>changeLock('disable','Passphrase lock is off.');
  showLock();
  desktop.onSettingsChanged(applySettings);
  desktop.onCommand(command=>{if(command.showBrief){closeSettings();navigate('brief');}if (command.noteId) openNote(command.noteId);if(command.reminderId)openReminder(command.reminderId);if(command.scheduleId)openNotificationTask(command.scheduleId,command);if (command.taskId) {if(command.fromNotification)openNotificationTask(command.taskId,command);else openTask(command.taskId);if(command.panAction==='reschedule')showReschedule();if(command.panAction==='break')focusSteps();}});
  desktop.onWorkspaceChanged(next=>{
    if (syncConflict || storageError) return;
    const before = data,active = document.activeElement,field = active.dataset?.noteField || active.dataset?.taskField;
    const activeId = active.id,taskField = active.dataset?.taskField,start = active.selectionStart,end = active.selectionEnd,scroll = active.scrollTop;
    try {
      redoStack=[];data = validateData(next);savedBase = structuredClone(data);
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
function redo(){if(!redoStack.length)return;undoStack.push(structuredClone(data));restoreHistory(redoStack.pop());}
function restoreHistory(next){data=next;$('#note-document').dataset.noteId='';$('#editor').dataset.taskId='';hideSelection();save();render();dismissNotice();richEditor?.refresh();}
function undo() { if (!undoStack.length) return;redoStack.push(structuredClone(data));data = undoStack.pop(); $('#note-document').dataset.noteId = ''; $('#editor').dataset.taskId = ''; hideSelection(); save(); render(); dismissNotice(); }
$('#undo').onclick = undo;
document.addEventListener('keydown',event=>{
  if (document.querySelector('dialog[open]')) return;
  const editable = event.target.matches('input,textarea,select,[contenteditable=true]');
  if (event.key === 'Escape') { hideSelection(); closeSettings(); if (!$('#capture').hidden) $('#capture').hidden = true; else {state.taskId = null;state.scheduleId=null;renderRight();} }
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() === 'n') {event.preventDefault(); event.shiftKey ? newNote() : showPresentCapture();}
    if (event.key.toLowerCase() === 'f') {event.preventDefault(); $('#search').focus();}
    if (event.key.toLowerCase() === 'z' && !editable) {event.preventDefault();event.shiftKey?redo():undo();}
  }
  const row = event.target.closest('.task-open,.calendar-task,.note-list-item');
  if (row && ['ArrowDown','ArrowUp'].includes(event.key)) {event.preventDefault(); const rows = [...row.parentElement.parentElement.querySelectorAll('.task-open,.calendar-task,.note-list-item')]; rows[Math.max(0,Math.min(rows.length-1,rows.indexOf(row)+(event.key === 'ArrowDown' ? 1 : -1)))]?.focus();}
  if (row && event.key === 'Delete' && !row.dataset.schedule) { event.preventDefault(); row.dataset.task ? removeTask(row.dataset.task) : removeNote(row.dataset.note); }
});
document.addEventListener('contextmenu',async event=>{
  if (!desktop) return;
  if(event.target.closest('input,textarea,[contenteditable=true]'))return;
  if ((event.target.id === 'note-body' && event.target.selectionEnd > event.target.selectionStart) || event.target.closest('#note-preview')) {
    event.target.id === 'note-body' ? inspectSelection(event) : inspectPreviewSelection(event); if (!selectedPassage) return; event.preventDefault();
    const action = await desktop.contextMenu({type:'selection'}); if (action === 'create-task') taskFromSelection();if(action==='create-schedule')routineFromSelection();return;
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
    if (desktop) { const result = await desktop.exportFile(format,contents); if (result.error) notify(result.error); else if (result.ok) notify(result.missing ? `Export saved without ${result.missing} screenshot file${result.missing === 1 ? '' : 's'} that could not be read.` : 'Export saved.'); return; }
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
$('#restore-dialog').addEventListener('close',()=>{ if ($('#restore-dialog').returnValue === 'restore' && pendingRestore) {checkpoint(); data = pendingRestore; state.taskId = null; state.noteId = null; $('#note-document').dataset.noteId = ''; storageError = ''; save({restoring:true}); render(); if(!storageError)notify('Workspace restored',true);} pendingRestore = null; });
window.addEventListener('storage',event=>{ if (event.key === 'crumbs.v1') { storageError = 'Another window changed the workspace. Export edits here, then reload before continuing.'; showSaveState(); } });
render();

installTimePicker();installDatePicker();

const annotateImage = installImageMarkup({
  getImage:id=>data.notes.flatMap(note=>note.attachments || []).find(image=>image.id===id),
  onSave:(id,patch,baseline)=>{
    const image=data.notes.flatMap(note=>note.attachments || []).find(image=>image.id===id);
    if(!image || JSON.stringify(image)!==baseline)throw Error('This screenshot changed in another window. Reopen the annotation editor before saving.');
    const candidate={...image,...patch};validateData({...data,notes:data.notes.map(note=>({...note,attachments:note.attachments?.map(item=>item.id===id ? candidate : item)}))});
    checkpoint();Object.assign(image,patch);$('#note-images').dataset.images='';save();if(storageError)throw Error(storageError);render();notify('Annotations saved',true);
  },onError:message=>notify(message)
});
function pasteNoteFragment(fragment,start,end){
  if(!fragment||fragment.version!==1||typeof fragment.body!=='string'||!Array.isArray(fragment.images)||fragment.images.some(image=>!image||typeof image.id!=='string')||new Set(fragment.images.map(image=>image.id)).size!==fragment.images.length)throw Error('This copied note selection is invalid.');
  const original=noteById(state.noteId);if(!original)throw Error('Open a note before pasting.');
  const next=structuredClone(data),note=next.notes.find(note=>note.id===original.id),images=new Map(fragment.images.map(image=>[image.id,image]));
  note.attachments ||= [];
  let body=noteParts(fragment.body).map(part=>{
    if(part.kind==='text')return part.text;
    const image=images.get(part.id);if(!image)throw Error('A copied screenshot is no longer available.');
    let own=note.attachments.find(item=>item.id===image.id||(item.copiedFrom===image.id&&item.dataUrl===image.dataUrl&&item.annotatedDataUrl===image.annotatedDataUrl));
    if(!own){own={...structuredClone(image),id:crypto.randomUUID(),copiedFrom:image.id};note.attachments.push(own);}
    return imagePlacement(own,part.width);
  }).join('');
  start=Math.max(0,Math.min(original.body.length,start));end=Math.max(start,Math.min(original.body.length,end));
  // A table only works on lines of its own, so a pasted table never joins the text around it.
  let placed=body;const tableLine=/^\s*\|.*\|\s*$/;
  const lineStart=original.body.lastIndexOf('\n',Math.max(0,start-1))+1,lineEnd=original.body.indexOf('\n',end),inCell=tableLine.test(original.body.slice(lineStart,lineEnd<0?undefined:lineEnd))&&!original.body.slice(start,end).includes('\n');
  if(inCell)placed=placed.replace(/\r?\n/g,'<br>').replace(/(?<!\\)\|/g,'\\|');
  if(!inCell&&tableLine.test(placed.split('\n')[0])&&start>0&&original.body[start-1]!=='\n')placed='\n'+placed;
  if(!inCell&&tableLine.test(placed.split('\n').at(-1))&&end<original.body.length&&original.body[end]!=='\n')placed+='\n';
  body=placed;
  note.body=original.body.slice(0,start)+body+original.body.slice(end);for(const item of [...next.tasks,...(next.schedules||[])])moveItemPassages(item,note.id,original.body,note.body);
  validateData(next);checkpoint();data=next;save();$('#note-document').dataset.noteId='';render();documentEditor(true);richEditor?.refresh();return start+body.length;
}
documentEditor=installNoteDocument({
  getNote:()=>noteById(state.noteId),
  updateBody:(body,{typing=false}={})=>{
    const note=noteById(state.noteId);if(!note || note.body===body)return;if(!typing)checkpoint();
    linkedItems().forEach(task=>{moveItemPassages(task,note.id,note.body,body);});
    note.body=body;$('#note-body').value=body;if(!$('#note-preview').hidden)$('#note-preview').innerHTML=notePreviewHTML(note);hideSelection();save();if(typing)refreshNoteTyping(note);else {render();renderTaskEditorIfOpen();}
  },adoptImage,annotate:annotateImage,onError:message=>notify(message),
  getRichSelection:()=>richEditor?.sourceSelection(),focusRich:offset=>richEditor?.selectSource(offset),replaceRich:text=>richEditor?.replace(text),
  onClearSelection:hideSelection,onUndo:undo,onPasteFragment:pasteNoteFragment,
  onRange:(selection,event={})=>{
    selectedPassage=selection;const bounds=$('#note-canvas').getBoundingClientRect();
    const rects=[...document.querySelectorAll('.note-selection-layer span,.document-image.is-range-selected')].map(item=>item.getBoundingClientRect());
    showSelectionMenu(selection.visibleText,bounds.left,bounds.top,rects);
  },
  onSelection:(input,offset,event)=>{
    if(input.selectionEnd<=input.selectionStart){hideSelection();return;}
    const note=noteById(state.noteId);selectedPassage={noteId:note.id,start:offset+input.selectionStart,end:offset+input.selectionEnd,body:note.body};
    const rect=input.getBoundingClientRect();showSelectionMenu(input.value.slice(input.selectionStart,input.selectionEnd).trim(),rect.left,rect.top,textRectangles(input,input.selectionStart,input.selectionEnd));
  }
});
document.addEventListener('focusin',event=>{if(event.target.matches('.document-text')&&!event.target.dataset.restoringSelection)checkpoint();});

richEditor=installRichNoteEditor({getNote:()=>noteById(state.noteId),beforeChange:checkpoint,onUndo:undo,onRedo:redo,getDocumentSelection:()=>documentEditor.selection.current(),clearSelection:hideSelection,onRange:(selection,event={})=>{selectedPassage=selection;const bounds=$('#note-rich-editor').getBoundingClientRect();showSelectionMenu(selection.visibleText,event.clientX||bounds.left+20,(event.clientY||bounds.top+20)+15);},refreshDocument:()=>documentEditor(true),adoptImage,onError:message=>notify(message),updateBody:(body,options)=>documentEditor.updateBody(body,options)});

installNoteFormatting({selectionMenu:$('#selection-menu'),afterSelectionFormat:()=>{const menu=$('#selection-menu');richEditor.announceSelection({clientX:parseFloat(menu.style.left),clientY:parseFloat(menu.style.top)-15});},updateColor:color=>richEditor.color(color),getSelectionColor:()=>richEditor.currentColor(),formatRich:kind=>richEditor.format(kind),getSelectionFont:()=>richEditor.currentFont(),getNote:()=>noteById(state.noteId),getDocumentSelection:()=>documentEditor.selection.current(),replaceDocumentSelection:text=>documentEditor.selection.replace(text),beforeChange:checkpoint,updateFont:font=>richEditor.font(font),updateSize:size=>richEditor.size(size),getSelectionSize:()=>richEditor.currentSize()});

installMediaControls({host:$('#main-media'),desktop,onError:message=>notify(message)});

installNotificationInbox({desktop,button:$('#notification-bell'),panel:$('#notification-panel'),onOpenTask:openNotificationTask,onError:message=>notify(message)});
