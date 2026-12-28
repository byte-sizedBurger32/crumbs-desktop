import {weekDays,parseDay} from './calendar.js';
import {layoutTimedTasks,timeLabel,timeRange,clock,minutes,onDay,rangeClass} from './schedule.js';
import {colorAttribute} from './task-color.js';
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function weekHTML(date,tasks,today) {
  const days = weekDays(date);
  const headers = days.map(day=>`<div class="week-date ${parseDay(day).getDay() === 0 ? 'sunday' : ''} ${day === today ? 'today' : ''}"><span>${parseDay(day).toLocaleDateString(undefined,{weekday:'short'})}</span><button data-day="${day}" aria-label="Select ${escape(day)}">${parseDay(day).getDate()}</button></div>`).join('');
  const allDay = days.map(day=>`<div class="all-day-cell ${parseDay(day).getDay() === 0 ? 'sunday' : ''}" data-calendar-day="${day}" data-all-day="true">${tasks.filter(task=>onDay(task,day) && !task.startTime && !task.standalone).map(task=>`<button class="calendar-task ${rangeClass(task,day)} ${task.completed ? 'is-complete' : ''}"${colorAttribute(task)} draggable="true" data-task="${escape(task.id)}">${escape(task.title)}</button>`).join('')}</div>`).join('');
  const columns = days.map(day=>{
    const events = layoutTimedTasks(tasks.filter(task=>onDay(task,day))).map(item=>`<button class="calendar-task time-event ${rangeClass(item.task,day)} ${item.task.standalone ? 'calendar-reminder' : item.task.scheduleId ? 'routine-event' : ''} ${item.task.completed ? 'is-complete' : ''}"${colorAttribute(item.task)} draggable="${!item.task.scheduleId && !item.task.standalone}" ${item.task.standalone ? `data-open-reminder="${escape(item.task.id)}"` : item.task.scheduleId ? `data-schedule="${escape(item.task.scheduleId)}" data-occurrence="${day}"` : `data-task="${escape(item.task.id)}"`} data-start="${item.start}" data-end="${item.end}" data-column="${item.column}" data-columns="${item.columns}" title="${escape(item.task.title)} · ${escape(timeRange(item.task))}"><strong>${item.task.standalone?'Reminder · ':''}${escape(item.task.title)}</strong><span>${escape(timeRange(item.task))}</span></button>`).join('');
    const slots = Array.from({length:48},(_,index)=>`<button class="time-slot" data-add-day="${day}" data-add-time="${clock(index*30)}" aria-label="Add task on ${day} at ${escape(timeLabel(clock(index*30)))}"></button>`).join('');
    return `<div class="timeline-day calendar-day ${parseDay(day).getDay() === 0 ? 'sunday' : ''}" data-calendar-day="${day}">${slots}${events}</div>`;
  }).join('');
  return `<div id="week-scroll" class="week-scroll"><div class="week-header"><span class="time-zone" title="${escape(Intl.DateTimeFormat().resolvedOptions().timeZone)}">Local</span>${headers}</div><div class="all-day-row"><span>All day</span>${allDay}</div><div class="time-grid"><div class="hour-labels">${Array.from({length:24},(_,hour)=>`<span>${hour === 0 ? '' : escape(timeLabel(clock(hour*60)))}</span>`).join('')}</div>${columns}</div></div>`;
}
export function positionWeekEvents(root) {
  root.querySelectorAll('.time-event').forEach(event=>{
    const {start,end,column,columns} = event.dataset;
    event.style.top = `${Number(start)*64/60}px`; event.style.height = `${Math.max(19,(Number(end)-Number(start))*64/60)}px`;
    event.style.left = `calc(${Number(column)*100/Number(columns)}% + 2px)`; event.style.width = `calc(${100/Number(columns)}% - 4px)`;
  });
}
// Marks the current time when the displayed week contains today. Safe to call repeatedly.
export function updateNowLine(root,today,time) {
  const column = root.querySelector(`.timeline-day[data-calendar-day="${today}"]`);
  if (!column) {root.querySelectorAll('.now-week,.now-line,.now-label').forEach(element=>element.remove());return;}
  const grid = root.querySelector('.time-grid');
  for (const [host,name] of [[grid,'now-week'],[column,'now-line'],[grid.querySelector('.hour-labels'),'now-label']]) {
    let element = root.querySelector('.'+name);
    if (!element) {element = document.createElement('div');element.className = name;}
    if (element.parentElement!==host) host.append(element);
    if (name==='now-label') element.textContent = timeLabel(time);else element.setAttribute('aria-hidden','true');
    element.style.top = `${minutes(time)*64/60}px`;
  }
}
