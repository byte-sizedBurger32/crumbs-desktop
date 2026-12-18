import {installMediaControls} from './media-controls.js';
import {scheduleOccurrences} from './schedules.js';
import {reminderOptions,reminderValue} from './reminders.js';
import {installTimePicker} from './time-picker.js';
import {monthDays,parseDay,shiftMonth} from './calendar.js';
import {today} from './model.js';
import {timeRange,defaultEnd,validSchedule,refreshClockDefaults,updateDefaultEnd} from './schedule.js';
import {ScreenshotDraft} from './screenshot-ui.js';
const desktop = window.crumbsDesktop, $ = selector=>document.querySelector(selector);
const escape = value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const initial = desktop.bootstrap();
let settings = initial.settings,meta = initial.window,data = desktop.loadWorkspace().data || {tasks:[],notes:[]},selected = today(),blocked = false,widgetCreating = false,widgetScreenshots,quickScreenshots;
document.body.dataset.kind = meta.kind;document.title = meta.kind === 'widget' ? 'Crumbs Calendar' : meta.kind === 'sticky' ? 'Crumbs Sticky' : 'Crumbs Quick task';
function applySettings(next) {settings = next;document.documentElement.dataset.theme = settings.theme;if ($('#widget-opacity')) $('#widget-opacity').value = settings.widgetOpacity;if ($('#widget-notifications')) $('#widget-notifications').classList.toggle('has-unread',(settings.notificationStatus?.items || []).some(item=>item.deliveredAt>(settings.notificationsSeenAt||0)));if ($('#pin')) $('#pin').setAttribute('aria-pressed',String(meta.kind === 'widget' ? settings.widgetPinned : !!meta.pinned));}
function message(text) {$('#message').textContent = text;}
async function action(name,payload) {const result = await desktop.action(name,payload);if (result.error) message(result.error);if (result.data) {data = result.data;renderContent();}return result;}
const header = `<header class="companion-header"><strong>${meta.kind === 'sticky' ? 'Note' : 'Crumbs.'}</strong>${meta.kind === 'widget' ? '<button id="widget-notifications" class="notification-bell" aria-label="Notifications" title="Notifications"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8a5 5 0 0 1 10 0v4l2 2H3l2-2V8Zm3 9h4"/></svg></button>' : ''}${meta.kind !== 'quick' ? `<button id="pin" aria-label="Always on top" aria-pressed="${!!meta.pinned}" title="Always on top"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 0-1 5 3 3H4l3-3V3Zm3 8v6"/></svg></button>` : ''}<button id="close" aria-label="Close window">×</button></header>`;
if (meta.kind === 'widget') {
  $('#companion').innerHTML = `${header}<section id="widget-create" hidden><div class="inline-task-heading"><button id="widget-back" aria-label="Back to calendar">‹</button><h1>New task</h1></div><form id="widget-form" class="widget-form"><label>Task<input id="widget-title" aria-label="Widget task title" placeholder="What needs doing?" maxlength="500" required></label><label>Date<input id="widget-date" type="date" aria-label="Widget task due date"></label><div class="widget-times"><label>Start<input id="widget-start" type="time" aria-label="Widget task start time"></label><label>End<input id="widget-end" type="time" aria-label="Widget task end time"></label></div><div id="widget-media" class="capture-media"></div><label>Reminder<select id="widget-reminder" aria-label="Widget task reminder">${reminderOptions(0)}</select></label><button type="submit" class="widget-submit">Add task</button></form></section><div class="widget-heading"><h1 id="month"></h1><button id="previous" aria-label="Previous month">‹</button><button id="next" aria-label="Next month">›</button><button id="today" aria-label="Today">Today</button></div><div id="widget-grid" class="widget-grid"></div><section id="widget-agenda" class="widget-agenda"></section><p id="message" class="message" role="status"></p><section id="widget-media-controls" class="media-controls" aria-label="Media controls" hidden></section><footer class="widget-footer"><label>Opacity<input id="widget-opacity" type="range" min="0.4" max="1" step="0.01" aria-label="Widget opacity"></label><button id="widget-task">+ Task</button><button id="open-main">Open Crumbs ↗</button></footer>`;
  $('#previous').onclick = ()=>{selected = shiftMonth(selected,-1);renderContent();};$('#next').onclick = ()=>{selected = shiftMonth(selected,1);renderContent();};$('#today').onclick = ()=>{selected = today();renderContent();};
  $('#widget-opacity').oninput = async event=>{const result = await desktop.configure({widgetOpacity:Number(event.target.value)});if (result.error) message(result.error);};
  widgetScreenshots = new ScreenshotDraft({zone:$('#widget-form'),container:$('#widget-media'),getNotes:()=>data.notes,onError:message});
  function backToCalendar() {widgetCreating = false;$('#widget-create').hidden = true;document.body.classList.remove('creating-task');message('');}
  $('#widget-task').onclick = ()=>{
    if (!$('#widget-title').value && !widgetScreenshots.images.length) $('#widget-date').value = selected;
    refreshClockDefaults($('#widget-form'));widgetCreating = true;$('#widget-create').hidden = false;document.body.classList.add('creating-task');message('');$('#widget-title').focus();
  };
  $('#widget-back').onclick = backToCalendar;
  $('#widget-start').oninput = ()=>{updateDefaultEnd($('#widget-start'),$('#widget-end'));};
  $('#widget-form').onsubmit = async event=>{
    event.preventDefault();refreshClockDefaults($('#widget-form'));const title = $('#widget-title').value.trim(),due = $('#widget-date').value,startTime = $('#widget-start').value,endTime = $('#widget-end').value || (startTime ? defaultEnd(startTime) : '');
    if (!title) return;if (!validSchedule({due,startTime,endTime})) {message('Choose a date and an end later than the start.');return;}
    let screenshots;try {screenshots = widgetScreenshots.value();} catch(error) {message(error.message);return;}
    const submit = $('#widget-form button[type=submit]');submit.disabled = true;
    try {const result = await action('create-task',{title,due,startTime,endTime,reminderMinutes:reminderValue($(meta.kind==='widget' ? '#widget-reminder' : '#quick-reminder').value),screenshots});if (result.ok) {if (due) selected = due;$('#widget-form').reset();widgetScreenshots.clear();backToCalendar();renderContent();}} finally {submit.disabled = false;}
  };
  $('#open-main').onclick = ()=>action('show-main');
} else if (meta.kind === 'sticky') {
  $('#companion').innerHTML = `${header}<label for="sticky-title" hidden>Sticky note title</label><input id="sticky-title" class="sticky-title" maxlength="500" aria-label="Sticky note title"><label for="sticky-body" hidden>Sticky note</label><textarea id="sticky-body" class="sticky-body" placeholder="Leave yourself a note…" aria-label="Sticky note"></textarea><p id="message" class="message" role="status"></p><footer class="sticky-footer"><button id="sticky-task" disabled>Create task from selection</button><button id="open-note">Open in Crumbs ↗</button><button id="reload-note" hidden>Reload</button></footer>`;
  function edit(field,event) {
    if (blocked) return;
    const note = data.notes.find(note=>note.id === meta.noteId), result = desktop.editNote({noteId:meta.noteId,field,value:event.target.value,expected:note[field]});
    if (result.error) {blocked = true;message(result.error);$('#reload-note').hidden = false;return;}data = result.data;
  }
  $('#sticky-title').oninput = event=>edit('title',event);$('#sticky-body').oninput = event=>edit('body',event);
  ['select','keyup','mouseup'].forEach(type=>$('#sticky-body').addEventListener(type,()=>{$('#sticky-task').disabled = $('#sticky-body').selectionEnd <= $('#sticky-body').selectionStart;}));
  $('#sticky-task').onpointerdown = event=>event.preventDefault();
  $('#sticky-task').onclick = ()=>action('selection-task',{start:$('#sticky-body').selectionStart,end:$('#sticky-body').selectionEnd,expected:data.notes.find(note=>note.id === meta.noteId).body});
  $('#open-note').onclick = ()=>action('show-main',{noteId:meta.noteId});
  $('#reload-note').onclick = ()=>{data = desktop.loadWorkspace().data;blocked = false;message('');$('#reload-note').hidden = true;renderContent();};
} else {
  $('#companion').innerHTML = `${header}<form id="quick-form" class="quick-form"><input id="quick-title" type="text" aria-label="Quick task title" placeholder="What needs doing?" maxlength="500" required autofocus><input id="quick-date" type="date" aria-label="Quick task due date"><label class="quick-time">Start<input id="quick-start" type="time" aria-label="Quick task start time"></label><label class="quick-time">End<input id="quick-end" type="time" aria-label="Quick task end time"></label><label class="quick-reminder">Reminder<select id="quick-reminder" aria-label="Quick task reminder">${reminderOptions(0)}</select></label><button type="submit">Add task</button><div id="quick-media" class="capture-media"></div></form><p id="message" class="message" role="status"></p><div class="quick-actions"><button id="quick-main">Open Crumbs</button><button id="quick-sticky">New sticky note</button><span>Esc to dismiss</span></div>`;
  quickScreenshots = new ScreenshotDraft({zone:$('#quick-form'),container:$('#quick-media'),getNotes:()=>data.notes,onError:message,onChange:(count,pending)=>desktop.action('capture-size',{expanded:!!count || pending})});
  $('#quick-form').onsubmit = async event=>{
    event.preventDefault();refreshClockDefaults($('#quick-form'));const title = $('#quick-title').value.trim(),due = $('#quick-date').value,startTime = $('#quick-start').value,endTime = $('#quick-end').value || (startTime ? defaultEnd(startTime) : '');
    if (!title) return;if (!validSchedule({due,startTime,endTime})) {message('Choose a date and an end later than the start.');return;}
    let screenshots;try {screenshots = quickScreenshots.value();} catch(error) {message(error.message);return;}
    const submit = $('#quick-form button[type=submit]');submit.disabled = true;
    try {const result = await action('create-task',{title,due,startTime,endTime,reminderMinutes:reminderValue($(meta.kind==='widget' ? '#widget-reminder' : '#quick-reminder').value),screenshots});if (result.ok) {$('#quick-form').reset();quickScreenshots.clear();message('');}} finally {submit.disabled = false;}
  };
  $('#quick-start').oninput = ()=>{if($('#quick-start').value)$('#quick-date').value ||= today();updateDefaultEnd($('#quick-start'),$('#quick-end'));};
  $('#quick-main').onclick = ()=>{action('show-main');action('hide');};$('#quick-sticky').onclick = ()=>{action('new-sticky');action('hide');};
  desktop.onFocus(payload=>{refreshClockDefaults($('#quick-form'));if (payload?.due && !$('#quick-title').value) $('#quick-date').value = payload.due;$('#quick-title').focus();});
}
function renderContent() {
  if (meta.kind === 'widget') {
    $('#month').textContent = parseDay(selected).toLocaleDateString(undefined,{month:'long',year:'numeric'});
    $('#widget-grid').innerHTML = ['M','T','W','T','F','S','S'].map(day=>`<span>${day}</span>`).join('')+monthDays(selected).map(day=>`<button class="widget-day ${day === selected ? 'selected' : ''} ${day === today() ? 'today' : ''} ${day.slice(0,7) === selected.slice(0,7) ? '' : 'outside'}" data-day="${day}" aria-label="${day}">${parseDay(day).getDate()}<i class="${(data.tasks.some(task=>task.due === day && !task.completed) || scheduleOccurrences(data.schedules,[day]).length>0) ? '' : 'empty'}"></i></button>`).join('');
    const tasks = [...data.tasks.filter(task=>task.due === selected),...scheduleOccurrences(data.schedules,[selected])].sort((a,b)=>(a.startTime || '').localeCompare(b.startTime || ''));
    $('#widget-agenda').innerHTML = `<h2>${parseDay(selected).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</h2>${tasks.map(task=>`<div class="widget-task ${task.completed ? 'done' : ''}">${task.scheduleId ? '<span class="widget-routine-edge" aria-hidden="true"></span>' : `<input type="checkbox" data-complete="${escape(task.id)}" aria-label="Complete ${escape(task.title)}" ${task.completed ? 'checked' : ''}>`}<button ${task.scheduleId ? `data-schedule="${escape(task.scheduleId)}" data-occurrence="${selected}"` : `data-task="${escape(task.id)}"`}><span>${escape(task.title)}</span><small>${escape(timeRange(task))}</small></button></div>`).join('') || '<p class="quiet">Nothing scheduled.</p>'}`;
  }
  if (meta.kind === 'sticky' && !blocked) {
    const note = data.notes.find(note=>note.id === meta.noteId);if (!note) return;
    for (const [id,field] of [['sticky-title','title'],['sticky-body','body']]) {
      const input = $('#'+id);if (input.value === note[field]) continue;
      const start = input.selectionStart,end = input.selectionEnd,scroll = input.scrollTop;input.value = note[field];
      if (document.activeElement === input) {input.setSelectionRange(Math.min(start,input.value.length),Math.min(end,input.value.length));input.scrollTop = scroll;}
    }
  }
}
document.addEventListener('click',event=>{const button = event.target.closest('button');if (button?.dataset.day) {selected = button.dataset.day;renderContent();}if (button?.dataset.task) action('show-main',{taskId:button.dataset.task});if(button?.dataset.schedule)action('show-main',{scheduleId:button.dataset.schedule,date:button.dataset.occurrence});});
document.addEventListener('change',event=>{if (event.target.dataset.complete) action('toggle-task',{id:event.target.dataset.complete});});
$('#close').onclick = ()=>action(meta.kind === 'quick' ? 'hide' : 'close');
if ($('#pin')) $('#pin').onclick = async()=>{const result = await action('pin');if (result.ok) {meta.pinned = result.pinned;$('#pin').setAttribute('aria-pressed',String(result.pinned));}};
document.addEventListener('keydown',event=>{
  if (event.key !== 'Escape') return;
  if (meta.kind === 'widget' && widgetCreating) {$('#widget-back').click();return;}action('hide');
});
desktop.onWorkspaceChanged(next=>{if (!blocked) {data = next;renderContent();widgetScreenshots?.refreshNotes();quickScreenshots?.refreshNotes();}});desktop.onSettingsChanged(applySettings);
applySettings(settings);renderContent();

installTimePicker();

if(meta.kind==='widget')installMediaControls({host:$('#widget-media-controls'),desktop,onError:message});

if(meta.kind==='widget')$('#widget-notifications').onclick=()=>action('notification-inbox');
