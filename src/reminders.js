import {dateKey,addDays} from './calendar.js';
import {standaloneItems} from './standalone-reminders.js';
import {firstDay} from './schedule.js';
import {scheduleOccurrences} from './schedules.js';
export const REMINDER_OPTIONS = [0,5,10,15,30,60,120,1440];
export function reminderCandidates(data,now=Date.now()) {
  const day=dateKey(new Date(now));
  return [...data.tasks,...standaloneItems(data),...scheduleOccurrences(data.schedules,[addDays(day,-1),day,addDays(day,1)]).map(item=>({...item,id:item.scheduleId}))];
}
export function reminderLabel(value) {return value===null ? 'Off' : value===0 ? 'At start time' : value===1440 ? '1 day before' : value>=60 ? `${value/60} hour${value===60?'':'s'} before` : `${value} minutes before`;}
export function reminderOptions(selected=0) {return [null,...REMINDER_OPTIONS].map(value=>`<option value="${value===null?'off':value}" ${value===selected?'selected':''}>${reminderLabel(value)}</option>`).join('');}
export function reminderValue(value) {return value==='off' ? null : Number(value);}
export function taskReminder(task) {
  const time=task.startTime || task.allDayReminderTime || '09:00',allDay=!task.startTime;
  if(allDay&&task.endTime)return null;
  if(task.completed || task.archived || !task.due || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '') || task.reminderMinutes===null)return null;
  const before=task.reminderMinutes ?? 0;if(!REMINDER_OPTIONS.includes(before))return null;
  const day=firstDay(task),start=new Date(`${day}T${time}:00`).getTime();if(!Number.isFinite(start))return null;
  const identity=[task.id,day,time,before,start];if(allDay)identity.push('all-day');
  const at=allDay&&before===1440?new Date(`${addDays(day,-1)}T${time}:00`).getTime():start-before*60000;
  return {key:JSON.stringify(identity),taskId:task.id,start,at,before,...(task.standalone?{kind:'reminder'}:allDay?{kind:'all-day'}:{})};
}
export function taskFollowUp(task) {
  if(task.completed || task.archived || task.reminderMinutes===null || !/^\d{4}-\d{2}-\d{2}$/.test(task.due || ''))return null;
  const deadline=new Date(`${task.due}T${task.endTime || '09:00'}:00`);
  if(!task.endTime)deadline.setDate(deadline.getDate()+1);
  const at=deadline.getTime();if(!Number.isFinite(at))return null;
  return {key:JSON.stringify([task.id,'overdue',task.due,task.startTime || '',task.endTime || '',at]),taskId:task.id,start:at,at,kind:'overdue'};
}
export function pendingFollowUps(tasks,now,delivered={}) {
  return tasks.flatMap(task=>{const reminder=taskFollowUp(task);return reminder && reminder.at<=now && !Object.hasOwn(delivered,reminder.key) ? [{...reminder,task}] : [];}).sort((a,b)=>b.at-a.at);
}
export function pendingReminders(tasks,now,delivered={}, {catchUpToday=false}={}) {
  return tasks.flatMap(task=>{
    if(task.standalone && task.deliveredAt)return [];
    const reminder=taskReminder(task);
    const recent=reminder && now-reminder.at<=15*60000 && now-reminder.start<=15*60000;
    const ended=task.endTime && new Date(`${task.due}T${task.endTime}:00`).getTime()<=now;
    const sameDay=reminder && catchUpToday && !ended && dateKey(new Date(reminder.at))===dateKey(new Date(now));
    return reminder && !Object.hasOwn(delivered,reminder.key) && reminder.at<=now && (recent||sameDay) ? [{...reminder,task}] : [];
  }).sort((a,b)=>a.at-b.at);
}
export function taskIdFromActivation(details) {try {return details?.type==='click' ? new URLSearchParams(details.arguments).get('task') : null;}catch{return null;}}
