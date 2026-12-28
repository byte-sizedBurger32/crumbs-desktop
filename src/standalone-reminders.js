import {validDate} from './schedules.js';
import {validTime} from './schedule.js';

export function reminderTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return NaN;
  const [day,time] = value.split('T');
  if (!validDate(day) || !validTime(time)) return NaN;
  const date = new Date(value);
  const pad = number=>String(number).padStart(2,'0');
  return time === `${pad(date.getHours())}:${pad(date.getMinutes())}` ? +date : NaN;
}

export function standaloneItems(data) {
  return (data.reminders || []).map(reminder=>{
    const link = data.notes.find(note=>note.id===reminder.itemId) || data.tasks.find(task=>task.id===reminder.itemId);
    const [due,time] = reminder.when.split('T');
    const title = reminder.title || reminder.body.trim().replace(/\s+/g,' ').slice(0,500) || link?.title || 'Scheduled reminder';
    return {id:reminder.id,title,due,allDayReminderTime:time,standalone:true,deliveredAt:reminder.deliveredAt,tags:link?.tags || [],
      private:link?.private === true,reminderMinutes:0};
  });
}
