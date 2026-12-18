export const REMINDER_OPTIONS = [0,5,10,15,30,60,120,1440];
export function reminderLabel(value) {return value===null ? 'Off' : value===0 ? 'At start time' : value===1440 ? '1 day before' : value>=60 ? `${value/60} hour${value===60?'':'s'} before` : `${value} minutes before`;}
export function reminderOptions(selected=0) {return [null,...REMINDER_OPTIONS].map(value=>`<option value="${value===null?'off':value}" ${value===selected?'selected':''}>${reminderLabel(value)}</option>`).join('');}
export function reminderValue(value) {return value==='off' ? null : Number(value);}
export function taskReminder(task) {
  if(task.completed || !task.due || !/^([01]\d|2[0-3]):[0-5]\d$/.test(task.startTime || '') || task.reminderMinutes===null)return null;
  const before=task.reminderMinutes ?? 0;if(!REMINDER_OPTIONS.includes(before))return null;
  const start=new Date(`${task.due}T${task.startTime}:00`).getTime();if(!Number.isFinite(start))return null;
  return {key:JSON.stringify([task.id,task.due,task.startTime,before,start]),taskId:task.id,start,at:start-before*60000,before};
}
export function pendingReminders(tasks,now,delivered={}) {
  return tasks.flatMap(task=>{const reminder=taskReminder(task);return reminder && !Object.hasOwn(delivered,reminder.key) && reminder.at<=now && now-reminder.at<=15*60000 && now-reminder.start<=15*60000 ? [{...reminder,task}] : [];}).sort((a,b)=>a.at-b.at);
}
export function taskIdFromActivation(details) {try {return details?.type==='click' ? new URLSearchParams(details.arguments).get('task') : null;}catch{return null;}}
