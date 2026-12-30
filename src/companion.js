import {installMediaControls} from './media-controls.js';
import {captureUrl} from './capture-source.js';
let stickySourceIndex;
import {installNotificationInbox} from './notification-inbox.js';
import {captureModesHTML,taskNoteHTML,extraCaptureHTML,installQuickCapture} from './quick-capture.js';
import {installAllDayReminder} from './all-day-reminder.js';
import {availableTags,installTagInputs,parseTags} from './tag-input.js';
import {filteredItems,installCalendarFilters} from './calendar-filters.js';
import {routineFormHTML} from './schedule-ui.js';
import {scheduleOccurrences} from './schedules.js';
import {reminderOptions,reminderValue} from './reminders.js';
import {installDatePicker} from './date-picker.js';
import {installTimePicker} from './time-picker.js';
import {monthDays,weekDays,parseDay,shiftMonth} from './calendar.js';
import {today} from './model.js';
import {seasonFor,isNewYearsDay} from './season.js';
import {timeRange,defaultEnd,validSchedule,refreshClockDefaults,updateDefaultEnd,onDay,taskDates} from './schedule.js';
import {colorAttribute,colorPickerHTML,pickedColor} from './task-color.js';
import {ScreenshotDraft} from './screenshot-ui.js';
import {createSensitiveFields} from './sensitive-field.js';
import {isSensitive} from './pan-privacy.js';
const sensitive=createSensitiveFields();let coveredState;
const desktop = window.crumbsDesktop, $ = selector=>document.querySelector(selector);
const escape = value=>String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const initial = desktop.bootstrap();
let settings = initial.settings,meta = initial.window,data = desktop.loadWorkspace().data || {tasks:[],notes:[]},selected = today(),blocked = false,widgetCreating = false,widgetScreenshots,quickScreenshots;
let widgetFilters,widgetShowTasks=true,widgetShowSchedules=true;
let allDayReminder,quickCapture;
try{const layers=JSON.parse(localStorage.getItem('crumbs.widgetLayers'));if(layers){widgetShowTasks=layers.tasks!==false;widgetShowSchedules=layers.schedules!==false;}}catch{}
document.body.dataset.kind = meta.kind;document.title = meta.kind === 'widget' ? 'Crumbs Calendar' : meta.kind === 'sticky' ? 'Crumbs Sticky' : 'Crumbs Quick task';
function applySettings(next) {settings = next;document.documentElement.dataset.theme = settings.theme;if ($('#widget-opacity')) $('#widget-opacity').value = settings.widgetOpacity;if ($('#widget-notifications')) $('#widget-notifications').classList.toggle('has-unread',(settings.notificationStatus?.items || []).some(item=>item.deliveredAt>(settings.notificationsSeenAt||0)));if ($('#pin')) $('#pin').setAttribute('aria-pressed',String(meta.kind === 'widget' ? settings.widgetPinned : !!meta.pinned));}
function message(text) {$(widgetCreating ? '#widget-capture-message' : '#message').textContent = text;}
async function action(name,payload) {const result = await desktop.action(name,payload);if (result.error) message(result.error);if (result.data) {data = result.data;renderContent();}return result;}
const header = `<header class="companion-header"><strong>${meta.kind === 'sticky' ? 'Note' : 'Crumbs.'}<small id="companion-version" class="companion-version">${settings.appVersion ? `v${escape(settings.appVersion)}` : ''}</small></strong>${meta.kind === 'widget' ? '<button id="widget-notifications" class="notification-bell" aria-label="Notifications" title="Notifications"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8a5 5 0 0 1 10 0v4l2 2H3l2-2V8Zm3 9h4"/></svg></button>' : ''}${meta.kind !== 'quick' ? `<button id="pin" aria-label="Always on top" aria-pressed="${!!meta.pinned}" title="Always on top"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 0-1 5 3 3H4l3-3V3Zm3 8v6"/></svg></button>` : ''}<button id="close" aria-label="Close window">×</button></header>`;
if (meta.kind === 'widget') {
  $('#companion').innerHTML = `${header}<section id="widget-create" hidden><div class="inline-task-heading"><button id="widget-back" aria-label="Back to calendar">‹</button><h1>Quick capture</h1></div>${captureModesHTML}<form id="widget-form" class="widget-form"><label>Task<input id="widget-title" aria-label="Widget task title" placeholder="What needs doing?" maxlength="500" required></label><div class="widget-dates"><label>Date<input id="widget-date" type="date" aria-label="Widget task due date"></label><label>Until (optional)<input id="widget-until" type="date" aria-label="Widget task end date"></label></div>${colorPickerHTML('widget-color')}<div class="widget-times"><label>Start<input id="widget-start" type="time" aria-label="Widget task start time"></label><label>End<input id="widget-end" type="time" aria-label="Widget task end time"></label></div><div id="widget-media" class="capture-media"></div><label>Reminder<select id="widget-reminder" aria-label="Widget task reminder">${reminderOptions(0)}</select></label>${taskNoteHTML}<button type="submit" class="widget-submit">Add task</button></form>${extraCaptureHTML}<p id="widget-capture-message" class="message" role="status"></p></section><div class="widget-heading"><h1 id="month"></h1><button id="previous" aria-label="Previous month">‹</button><button id="next" aria-label="Next month">›</button><button id="today" aria-label="Today">Today</button></div><div id="widget-grid" class="widget-grid"></div><section id="widget-agenda" class="widget-agenda"></section><p id="message" class="message" role="status"></p><section id="widget-media-controls" class="media-controls" aria-label="Media controls" hidden></section><footer class="widget-footer"><label>Opacity<input id="widget-opacity" type="range" min="0.4" max="1" step="0.01" aria-label="Widget opacity"></label><button id="widget-task">+ Task</button><button id="open-main">Open Crumbs ↗</button></footer>`;
  const scroller=document.createElement('div');scroller.id='widget-scroll';$('#widget-create').before(scroller);for(const child of [...$('#companion').children])if(![scroller,$('.companion-header'),$('#widget-media-controls'),$('.widget-footer')].includes(child))scroller.append(child);
  scroller.insertAdjacentHTML('beforeend','<details id="widget-schedules" class="widget-schedules"><summary>Schedules</summary><div class="widget-schedule-toolbar"><select id="widget-schedule-range" aria-label="Widget schedule range"><option value="week">This week</option><option value="month">This month</option></select><button id="widget-new-schedule">+ Schedule</button></div><div id="widget-schedule-list"></div></details><section id="widget-routine-create" hidden></section>');
  $('#widget-grid').insertAdjacentHTML('beforebegin','<details id="widget-filters" class="widget-filters"><summary>Filters</summary><div class="widget-layer-toggles"><label><input id="widget-show-tasks" type="checkbox" checked> Tasks</label><label><input id="widget-show-schedules" type="checkbox" checked> Schedules</label></div><div id="widget-filter-options" class="widget-filter-options"></div></details>');
  widgetFilters=installCalendarFilters({host:$('#widget-filter-options'),getData:()=>data,onChange:()=>renderContent()});
  $('#widget-show-tasks').checked=widgetShowTasks;$('#widget-show-schedules').checked=widgetShowSchedules;
  for(const selector of ['#widget-show-tasks','#widget-show-schedules'])$(selector).onchange=()=>{widgetShowTasks=$('#widget-show-tasks').checked;widgetShowSchedules=$('#widget-show-schedules').checked;try{localStorage.setItem('crumbs.widgetLayers',JSON.stringify({tasks:widgetShowTasks,schedules:widgetShowSchedules}));}catch{}renderContent();};
  $('#widget-schedule-range').onchange=renderContent;
  $('.widget-footer').insertAdjacentHTML('beforeend','<button id="widget-sticky">+ Sticky note</button>');$('#widget-sticky').onclick=()=>action('new-sticky');
  $('#widget-new-schedule').onclick=()=>{
    const start='09:00',item={title:'',frequency:'weekly',from:selected,until:'',weekdays:[parseDay(selected).getDay()],startTime:start,endTime:defaultEnd(start),tags:[],noteIds:[]};
    $('#widget-routine-create').innerHTML=routineFormHTML(item);$('#widget-routine-create').hidden=false;document.body.classList.add('creating-routine');
    $('#cancel-schedule').onclick=()=>{document.body.classList.remove('creating-routine');$('#widget-routine-create').hidden=true;};
    $('#schedule-form [name=frequency]').onchange=event=>{$('#schedule-form [data-weekday-fields]').hidden=event.target.value!=='weekly';};
    $('#schedule-form').onsubmit=async event=>{event.preventDefault();const form=new FormData(event.target),button=event.target.querySelector('[type=submit]');button.disabled=true;try{const result=await action('save-schedule',{item:{title:form.get('title'),details:form.get('details'),from:form.get('from'),until:form.get('until'),frequency:form.get('frequency'),weekdays:form.get('frequency')==='weekly'?form.getAll('weekday').map(Number):[],startTime:form.get('startTime'),endTime:form.get('endTime'),tags:form.get('tags'),reminderMinutes:reminderValue(form.get('reminderMinutes'))}});if(result.error)$('#schedule-error').textContent=result.error;else{$('#cancel-schedule').click();$('#widget-schedules').open=true;renderContent();}}finally{button.disabled=false;}};
    $('#schedule-form [name=title]').focus();
  };
  $('#widget-reminder').closest('label').insertAdjacentHTML('beforebegin','<label>Tags<input id="widget-tags" data-tag-input placeholder="Choose or type a tag"></label>');
  allDayReminder=installAllDayReminder({form:$('#widget-form'),start:$('#widget-start'),date:$('#widget-date'),reminder:$('#widget-reminder'),id:'widget-all-day-reminder',label:'Widget all-day task reminder time'});
  $('#previous').onclick = ()=>{selected = shiftMonth(selected,-1);renderContent();};$('#next').onclick = ()=>{selected = shiftMonth(selected,1);renderContent();};$('#today').onclick = ()=>{selected = today();renderContent();};
  $('#widget-opacity').oninput = async event=>{const result = await desktop.configure({widgetOpacity:Number(event.target.value)});if (result.error) message(result.error);};
  widgetScreenshots = new ScreenshotDraft({zone:$('#widget-form'),container:$('#widget-media'),getNotes:()=>data.notes,onError:message});
  quickCapture=installQuickCapture({host:$('#widget-create'),workspace:()=>data,message,action,pickerDetail:desktop.pickerDetail,taskForm:$('#widget-form'),taskTitle:$('#widget-title')});
  function backToCalendar() {message('');widgetCreating = false;$('#widget-create').hidden = true;document.body.classList.remove('creating-task');$('#widget-task').focus();}
  $('#widget-task').onclick = ()=>{
    if (!$('#widget-title').value && !widgetScreenshots.images.length) $('#widget-date').value = selected;
    refreshClockDefaults($('#widget-form'));widgetCreating = true;$('#widget-create').hidden = false;document.body.classList.add('creating-task');quickCapture.focusTask();
  };
  $('#widget-back').onclick = backToCalendar;
  $('#widget-start').oninput = ()=>{updateDefaultEnd($('#widget-start'),$('#widget-end'));};
  $('#widget-form').onsubmit = async event=>{
    event.preventDefault();refreshClockDefaults($('#widget-form'));const title = $('#widget-title').value.trim(),startTime = $('#widget-start').value,endTime = $('#widget-end').value || (startTime ? defaultEnd(startTime) : '');
    if (!title) return;let dates;try {dates = taskDates($('#widget-date').value,$('#widget-until').value);} catch(error) {message(error.message);return;}
    const {due,startDate} = dates;if (!validSchedule({due,startTime,endTime})) {message('Choose a date and an end later than the start.');return;}
    let screenshots;try {screenshots = widgetScreenshots.value();} catch(error) {message(error.message);return;}
    const submit = $('#widget-form button[type=submit]');submit.disabled = true;
    try {const result = await action('create-task',{title,due,startDate,color:pickedColor($('#widget-form'),'widget-color'),startTime,endTime,allDayReminderTime:startTime||!due?'':allDayReminder.input.value || '09:00',reminderMinutes:reminderValue($('#widget-reminder').value),screenshots,tags:$('#widget-tags').value,noteId:quickCapture.selectedTaskNote()});if (result.ok) {if (due) selected = startDate || due;$('#widget-form').reset();quickCapture.clearTask();widgetScreenshots.clear();backToCalendar();renderContent();}} finally {submit.disabled = false;}
  };
  $('#open-main').onclick = ()=>action('show-main');
} else if (meta.kind === 'sticky') {
  $('#companion').innerHTML = `${header}<label for="sticky-title" hidden>Sticky note title</label><input id="sticky-title" class="sticky-title" maxlength="500" aria-label="Sticky note title"><label for="sticky-body" hidden>Sticky note</label><textarea id="sticky-body" class="sticky-body" placeholder="Leave yourself a note…" aria-label="Sticky note"></textarea><div id="sticky-source" hidden><button type="button" id="sticky-open-source">Open source page ↗</button><div id="sticky-source-url"></div></div><p id="message" class="message" role="status"></p><footer class="sticky-footer"><button id="sticky-task" disabled>Create task from selection</button><button id="open-note">Open in Crumbs ↗</button><button id="reload-note" hidden>Reload</button></footer>`;
  $('#sticky-open-source').onclick=()=>desktop.openCaptureSource(meta.noteId,stickySourceIndex).catch(()=>message('The source page could not be opened.'));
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
  $('#companion').innerHTML = `${header}${captureModesHTML}<form id="quick-form" class="quick-form"><input id="quick-title" type="text" aria-label="Quick task title" placeholder="What needs doing?" maxlength="500" required autofocus><input id="quick-date" type="date" aria-label="Quick task due date"><label class="quick-time quick-until">Until<input id="quick-until" type="date" aria-label="Quick task end date"></label><label class="quick-time">Start<input id="quick-start" type="time" aria-label="Quick task start time"></label><label class="quick-time">End<input id="quick-end" type="time" aria-label="Quick task end time"></label><label class="quick-reminder">Reminder<select id="quick-reminder" aria-label="Quick task reminder">${reminderOptions(0)}</select></label>${colorPickerHTML('quick-color')}${taskNoteHTML}<button type="submit">Add task</button><div id="quick-media" class="capture-media"></div></form>${extraCaptureHTML}<p id="message" class="message" role="status"></p><div class="quick-actions"><button id="quick-main">Open Crumbs</button><button id="quick-sticky">New sticky note</button><span>Esc to dismiss</span></div>`;
  quickCapture = installQuickCapture({host:$('#companion'),workspace:()=>data,message,action,pickerDetail:desktop.pickerDetail});
  quickScreenshots = new ScreenshotDraft({zone:$('#quick-form'),container:$('#quick-media'),getNotes:()=>data.notes,onError:message,onChange:(count,pending)=>desktop.action('capture-size',{expanded:!!count || pending})});
  allDayReminder=installAllDayReminder({form:$('#quick-form'),start:$('#quick-start'),date:$('#quick-date'),reminder:$('#quick-reminder'),id:'quick-all-day-reminder',label:'Quick all-day task reminder time'});
  $('#quick-form').onsubmit = async event=>{
    event.preventDefault();refreshClockDefaults($('#quick-form'));const title = $('#quick-title').value.trim(),startTime = $('#quick-start').value,endTime = $('#quick-end').value || (startTime ? defaultEnd(startTime) : '');
    if (!title) return;let dates;try {dates = taskDates($('#quick-date').value,$('#quick-until').value);} catch(error) {message(error.message);return;}
    const {due,startDate} = dates;if (!validSchedule({due,startTime,endTime})) {message('Choose a date and an end later than the start.');return;}
    let screenshots;try {screenshots = quickScreenshots.value();} catch(error) {message(error.message);return;}
    const submit = $('#quick-form button[type=submit]');submit.disabled = true;
    try {const result = await action('create-task',{title,due,startDate,color:pickedColor($('#quick-form'),'quick-color'),startTime,endTime,allDayReminderTime:startTime||!due?'':allDayReminder.input.value || '09:00',reminderMinutes:reminderValue($('#quick-reminder').value),screenshots,noteId:quickCapture.selectedTaskNote()});if (result.ok) {$('#quick-form').reset();quickCapture.clearTask();quickScreenshots.clear();message('');}} finally {submit.disabled = false;}
  };
  $('#quick-start').oninput = ()=>{if($('#quick-start').value)$('#quick-date').value ||= today();updateDefaultEnd($('#quick-start'),$('#quick-end'));};
  $('#quick-main').onclick = ()=>{action('show-main');action('hide');};$('#quick-sticky').onclick = ()=>{action('new-sticky');action('hide');};
  desktop.onFocus(payload=>{refreshClockDefaults($('#quick-form'));if (payload?.due && !$('#quick-title').value) $('#quick-date').value = payload.due;quickCapture.focusTask();});
}
function widgetCalendarItems(days){return filteredItems([...(data.calendarReminders || []).filter(item=>days.includes(item.due)),...(widgetShowTasks?data.tasks.filter(task=>!task.archived&&days.some(day=>onDay(task,day))):[]),...(widgetShowSchedules?scheduleOccurrences(data.schedules,days):[])],widgetFilters?.get() || {});}
function renderSeason(){
  const root=document.documentElement,season=seasonFor(),newYearsDay=isNewYearsDay();
  if(season)root.dataset.season=season;else delete root.dataset.season;
  root.toggleAttribute('data-newyearsday',newYearsDay);$('.widget-year')?.remove();
  if(!newYearsDay)return;
  const year=document.createElement('span');year.className='widget-year';year.setAttribute('aria-hidden','true');
  for(const digit of String(new Date().getFullYear())){const glyph=document.createElement('i');glyph.style.setProperty('--digit',digit);year.append(glyph);}
  $('#widget-filters summary').append(year);
}
function renderContent() {
  if (meta.kind === 'widget') {
    renderSeason();
    widgetFilters?.render();
    $('#month').textContent = parseDay(selected).toLocaleDateString(undefined,{month:'long',year:'numeric'});
    $('#widget-grid').innerHTML = ['M','T','W','T','F','S','S'].map((day,index)=>`<span class="${index === 6 ? 'sunday' : ''}">${day}</span>`).join('')+monthDays(selected).map(day=>`<button class="widget-day ${parseDay(day).getDay() === 0 ? 'sunday' : ''} ${day === selected ? 'selected' : ''} ${day === today() ? 'today' : ''} ${day.slice(0,7) === selected.slice(0,7) ? '' : 'outside'}" data-day="${day}" aria-label="${day}">${parseDay(day).getDate()}<i class="${widgetCalendarItems([day]).some(item=>!item.completed) ? '' : 'empty'}"></i></button>`).join('');
    const tasks = widgetCalendarItems([selected]).sort((a,b)=>(a.startTime || a.allDayReminderTime || '').localeCompare(b.startTime || b.allDayReminderTime || ''));
    $('#widget-agenda').innerHTML = `<h2>${parseDay(selected).toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}</h2>${tasks.map(task=>task.standalone ? `<div class="widget-task"><span class="widget-routine-edge" aria-hidden="true"></span><button data-reminder="${escape(task.id)}"><span>Reminder · ${escape(task.title)}</span><small>${escape(task.allDayReminderTime)}</small></button></div>` : `<div class="widget-task ${task.completed ? 'done' : ''}"${colorAttribute(task)}>${task.scheduleId ? '<span class="widget-routine-edge" aria-hidden="true"></span>' : `<input type="checkbox" data-complete="${escape(task.id)}" aria-label="Complete ${escape(task.title)}" ${task.completed ? 'checked' : ''}>`}<button ${task.scheduleId ? `data-schedule="${escape(task.scheduleId)}" data-occurrence="${selected}"` : `data-task="${escape(task.id)}"`}><span>${escape(task.title)}</span><small>${escape(timeRange(task))}</small></button></div>`).join('') || '<p class="quiet">Nothing scheduled.</p>'}`;
    const days=$('#widget-schedule-range').value==='week'?weekDays(selected):monthDays(selected).filter(day=>day.slice(0,7)===selected.slice(0,7)),occurrences=filteredItems(widgetShowSchedules?scheduleOccurrences(data.schedules,days):[],widgetFilters?.get() || {});
    $('#widget-schedule-list').innerHTML=days.filter(day=>occurrences.some(item=>item.due===day)).map(day=>`<h3>${escape(parseDay(day).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}))}</h3>${occurrences.filter(item=>item.due===day).sort((a,b)=>a.startTime.localeCompare(b.startTime)).map(item=>`<button class="widget-schedule-row" data-schedule="${escape(item.scheduleId)}" data-occurrence="${day}"><span>${escape(item.title)}</span><small>${escape(timeRange(item))}</small></button>`).join('')}`).join('') || '<p class="quiet">No schedules in this range.</p>';
  }
  if (meta.kind === 'sticky' && !blocked) {
    const note = data.notes.find(note=>note.id === meta.noteId);if (!note) return;
    stickySourceIndex = note.captureSources?.length ? note.captureSources.length-1 : undefined;
    const sourceUrl = stickySourceIndex===undefined ? note.sourceUrl : note.captureSources[stickySourceIndex].sourceUrl;
    $('#sticky-source').hidden = !captureUrl(sourceUrl);
    $('#sticky-source-url').textContent = sourceUrl || '';
    $('#sticky-source-url').title = sourceUrl || '';
    if(coveredState!==isSensitive(note,'body')){coveredState=isSensitive(note,'body');const body=$('#sticky-body');sensitive.cover(note,'body',{anchor:body,label:'note text',focus:()=>body.focus()});}
    for (const [id,field] of [['sticky-title','title'],['sticky-body','body']]) {
      const input = $('#'+id);if (input.value === note[field]) continue;
      const start = input.selectionStart,end = input.selectionEnd,scroll = input.scrollTop;input.value = note[field];
      if (document.activeElement === input) {input.setSelectionRange(Math.min(start,input.value.length),Math.min(end,input.value.length));input.scrollTop = scroll;}
    }
  }
}
// A widget left open overnight redraws once after midnight, so today's mark and the holiday look move on.
let shownDay=today();if(meta.kind==='widget')setInterval(()=>{if(shownDay!==today()){shownDay=today();renderContent();}},10000);
document.addEventListener('click',event=>{const button = event.target.closest('button');if (button?.dataset.day) {selected = button.dataset.day;renderContent();}if (button?.dataset.task) action('show-main',{taskId:button.dataset.task});if(button?.dataset.reminder)action('show-main',{reminderId:button.dataset.reminder});if(button?.dataset.schedule)action('show-main',{scheduleId:button.dataset.schedule,date:button.dataset.occurrence});});
document.addEventListener('change',event=>{if (event.target.dataset.complete) action('toggle-task',{id:event.target.dataset.complete});});
$('#close').onclick = ()=>action(meta.kind === 'quick' ? 'hide' : 'close');
if ($('#pin')) $('#pin').onclick = async()=>{const result = await action('pin');if (result.ok) {meta.pinned = result.pinned;$('#pin').setAttribute('aria-pressed',String(result.pinned));}};
document.addEventListener('keydown',event=>{
  if (event.key !== 'Escape') return;
  if (meta.kind === 'widget' && widgetCreating) {$('#widget-back').click();return;}action('hide');
});
desktop.onWorkspaceChanged(next=>{if (!blocked) {data = next;renderContent();widgetScreenshots?.refreshNotes();quickScreenshots?.refreshNotes();quickCapture?.refresh();}});desktop.onSettingsChanged(applySettings);
applySettings(settings);renderContent();
installTagInputs({getTags:()=>availableTags(data)});

installTimePicker();installDatePicker();

if(meta.kind==='widget')installMediaControls({host:$('#widget-media-controls'),desktop,onError:message});

if(meta.kind==='widget'){
  $('#companion').insertAdjacentHTML('beforeend','<section id="widget-notification-panel" class="notification-inbox" aria-label="Notifications" hidden></section>');
  $('#widget-notifications').setAttribute('aria-controls','widget-notification-panel');
  $('#widget-notifications').setAttribute('aria-expanded','false');
  installNotificationInbox({desktop,button:$('#widget-notifications'),panel:$('#widget-notification-panel'),onError:message,
    onOpenTask:(taskId,item)=>action('show-main',{taskId,fromNotification:true,notificationKind:item.kind,date:item.date})});
}
