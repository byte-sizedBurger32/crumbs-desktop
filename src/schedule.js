import {addDays,daysBetween} from './calendar.js';
// A task's due date is its last day. startDate is set only when the task covers more than one day.
export const firstDay = task=>task.startDate || task.due;
export const isRange = task=>!!task.startDate && task.startDate!==task.due;
export const onDay = (task,day)=>!!task.due && day>=firstDay(task) && day<=task.due;
export function taskDates(first='',last='') {
  if(first && last && last<first)throw Error('Choose an end date on or after the first date.');
  return first && last>first ? {startDate:first,due:last} : {startDate:'',due:first || last};
}
export function movedDates(task,first) {return first && isRange(task) ? {startDate:first,due:addDays(first,daysBetween(task.startDate,task.due))} : {startDate:'',due:first};}
export const rangeClass = (task,day)=>isRange(task) ? `${day>task.startDate ? 'continues-before' : ''} ${day<task.due ? 'continues-after' : ''}` : '';
export const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const minutes = value => Number(value.slice(0,2))*60+Number(value.slice(3));
export const clock = value => `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;
export const currentTime = (now = new Date()) => clock(now.getHours()*60+now.getMinutes());
export function refreshClockDefaults(scope) {
  scope.querySelectorAll('input[data-clock-default=true]').forEach(input=>{
    const now=currentTime();if(input.value===now)return;
    input.value=now;input.dispatchEvent(new Event('input',{bubbles:true}));
  });
}
export const defaultEnd = start => clock(Math.min(1439,minutes(start)+60));
export function updateDefaultEnd(start,end) {
  if(start.value && (!end.value || end.dataset.autoEnd==='true' || end.value<=start.value)){end.value=defaultEnd(start.value);end.dataset.autoEnd='true';}
}
export function validSchedule(task) {
  if ((task.startTime !== undefined && typeof task.startTime !== 'string') || (task.endTime !== undefined && typeof task.endTime !== 'string')) return false;
  if (!task.startTime && !task.endTime) return true;
  return !!task.due && validTime(task.startTime) && validTime(task.endTime) && minutes(task.endTime)>minutes(task.startTime);
}
export function timeLabel(value) {
  return new Date(`2000-01-01T${value}:00`).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
}
export function timeRange(task) { return task.standalone ? timeLabel(task.allDayReminderTime) : task.startTime ? `${timeLabel(task.startTime)}–${timeLabel(task.endTime)}` : 'All day'; }
export function movedSchedule(task,start) {
  const duration = task.startTime ? minutes(task.endTime)-minutes(task.startTime) : 60;
  const begin = minutes(start), end = begin+duration;
  if (end > 1439) throw Error('Choose an earlier time. This task would end on the next day.');
  return {startTime:clock(begin),endTime:clock(end)};
}
// Assign overlapping events separate columns; adjacent events can use full width.
export function layoutTimedTasks(tasks) {
  const sorted = tasks.filter(task=>task.standalone || task.startTime && validSchedule(task)).map(task=>{
    const start=minutes(task.standalone ? task.allDayReminderTime : task.startTime);
    return {task,start,end:task.standalone ? Math.min(1440,start+15) : minutes(task.endTime)};
  }).sort((a,b)=>a.start-b.start || b.end-a.end);
  const output = []; let group = [], end = -1;
  function flush() {
    const columns = [];
    for (const item of group) {let column = columns.findIndex(until=>until <= item.start); if (column === -1) column = columns.length; columns[column] = item.end; item.column = column;}
    group.forEach(item=>output.push({...item,columns:columns.length})); group = [];
  }
  for (const item of sorted) {if (group.length && item.start >= end) {flush(); end = -1;} group.push(item); end = Math.max(end,item.end);}
  flush(); return output;
}
