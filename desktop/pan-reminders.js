import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {reminderCandidates,taskReminder,taskFollowUp,pendingReminders,pendingFollowUps} from '../src/reminders.js';
import {scheduleOccurrences} from '../src/schedules.js';
import {standaloneItems} from '../src/standalone-reminders.js';
import {dateKey,addDays} from '../src/calendar.js';

const MINUTE=60000,HOUR=3600000,DAY=86400000,GAP=90000,KEEP_DAYS=30;
export const SNOOZE_CHOICES=['15m','1h','tomorrow'];
export const validClock=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const validNudgeLimit=value=>Number.isInteger(value)&&value>=1&&value<=60;
export function snoozeUntil(choice,now) {
  if(choice==='15m')return now+15*MINUTE;
  if(choice==='1h')return now+HOUR;
  const next=new Date(now);next.setDate(next.getDate()+1);next.setHours(9,0,0,0);return next.getTime();
}
export function inQuietHours({quietHoursEnabled,quietHoursStart,quietHoursEnd}={},now) {
  if(!quietHoursEnabled||!validClock(quietHoursStart)||!validClock(quietHoursEnd)||quietHoursStart===quietHoursEnd)return false;
  const date=new Date(now),time=`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
  return quietHoursStart<quietHoursEnd?time>=quietHoursStart&&time<quietHoursEnd:time>=quietHoursStart||time<quietHoursEnd;
}
// Reminder keys end in, or contain, the calculated epoch. Leaving it out keeps one identity per
// local date and time, so a time zone change neither repeats nor loses a reminder.
export function reminderIdentity(key) {
  try{const parts=JSON.parse(key);parts.splice(parts[1]==='overdue'?5:4,1);return JSON.stringify(parts);}catch{return key;}
}
const asTask=item=>item.scheduleId?{...item,id:item.scheduleId}:item;

/**
 * Durable list of reminders PAN still owes the user. An entry is saved before it is shown and leaves
 * only when the user answers it, a Windows fallback is accepted, or the item no longer needs it.
 * Only identifiers and times are stored.
 */
export function createPanQueue(file,{now=()=>Date.now()}={}) {
  let state={version:1,lastSeenAt:now(),entries:[],closed:{},nudges:[]},error='',savedAt=0,saved='';
  if(existsSync(file))try{
    const value=JSON.parse(readFileSync(file,'utf8'));
    if(value?.version!==1||!Number.isFinite(value.lastSeenAt)||!Array.isArray(value.entries)||value.entries.some(entry=>typeof entry?.key!=='string'||typeof entry.itemId!=='string'||!Number.isFinite(entry.at)||!Number.isFinite(entry.start))||!value.closed||typeof value.closed!=='object'||!Array.isArray(value.nudges))throw Error();
    state=value;
  }catch{try{renameSync(file,file.replace(/\.json$/,'')+`.damaged-${now()}.json`);}catch{}error='Waiting PAN reminders could not be read. Snoozed reminders may be missing.';}
  function persist(force=false) {
    const stamp=JSON.stringify([state.entries,state.closed,state.nudges]);
    if(!force&&stamp===saved&&Math.abs(now()-savedAt)<5*MINUTE)return;
    try{mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(state),'utf8');renameSync(file+'.tmp',file);saved=stamp;savedAt=now();if(/saved/.test(error))error='';}
    catch{error='Waiting PAN reminders could not be saved. Snoozed reminders may be lost if Crumbs closes.';}
  }
  const close=key=>{state.closed[reminderIdentity(key)]=now();};
  // The current reminder behind an entry, or null once the item was finished, deleted, or rescheduled.
  function current(data,entry) {
    const identity=reminderIdentity(entry.key),matches=reminder=>reminder&&reminderIdentity(reminder.key)===identity;
    if(entry.itemType==='schedule'){
      const item=scheduleOccurrences((data.schedules || []).filter(item=>item.id===entry.itemId),[entry.date]).map(asTask)[0],reminder=item&&taskReminder(item);
      return matches(reminder)?{item,reminder}:null;
    }
    if(entry.itemType==='reminder'){
      const item=standaloneItems(data).find(reminder=>reminder.id===entry.itemId),reminder=item&&taskReminder(item);
      return matches(reminder)?{item,reminder}:null;
    }
    const item=data.tasks.find(task=>task.id===entry.itemId),reminder=item&&[taskReminder(item),taskFollowUp(item)].find(matches);
    return reminder?{item,reminder}:null;
  }
  function due(data,time,from) {
    const list=[...pendingReminders(reminderCandidates(data,time),time,{},{catchUpToday:true}),...pendingFollowUps(data.tasks,time,{})];
    if(time-from>GAP){
      const first=Math.max(from,time-KEEP_DAYS*DAY),days=[];
      for(let day=dateKey(new Date(first)),last=addDays(dateKey(new Date(time)),1);day<=last;day=addDays(day,1))days.push(day);
      for(const item of [...data.tasks,...standaloneItems(data),...scheduleOccurrences(data.schedules,days).map(asTask)]){
        if(item.standalone && item.deliveredAt)continue;
        const reminder=taskReminder(item);if(reminder&&reminder.at>first&&reminder.at<=time)list.push({...reminder,task:item});
      }
    }
    return list;
  }
  /** Adds newly due reminders and drops stale ones. Returns the entries that were added. */
  function sync(data,delivered={}) {
    const time=now(),from=Math.min(state.lastSeenAt,time);
    state.entries=state.entries.flatMap(entry=>{const found=current(data,entry);return found?[{...entry,key:found.reminder.key,at:found.reminder.at,start:found.reminder.start}]:[];});
    const known=new Set([...Object.keys(delivered).map(reminderIdentity),...Object.keys(state.closed),...state.entries.map(entry=>reminderIdentity(entry.key))]),added=[];
    for(const {task,...reminder} of due(data,time,from).sort((a,b)=>a.at-b.at)){
      const identity=reminderIdentity(reminder.key);if(known.has(identity))continue;known.add(identity);
      const older=state.entries.find(entry=>entry.itemId===task.id);
      if(older&&older.at>=reminder.at){close(reminder.key);continue;}
      const entry={key:reminder.key,itemId:task.id,itemType:task.standalone?'reminder':task.scheduleId?'schedule':'task',date:task.due || '',kind:reminder.kind || 'timed',at:reminder.at,start:reminder.start,
        // A time the user chose is never rate limited; default 9 AM reminders and overdue follow-ups are.
        explicit:reminder.kind!=='overdue'&&!!(task.startTime||task.allDayReminderTime),missed:time-from>GAP&&reminder.at>from&&time-reminder.at>=MINUTE,late:time-reminder.at>=MINUTE};
      if(older){close(older.key);state.entries=state.entries.filter(item=>item!==older);const index=added.indexOf(older);if(index>=0)added.splice(index,1);if(older.snoozedUntil)Object.assign(entry,{snoozedUntil:older.snoozedUntil,snoozedFor:older.snoozedFor});}
      state.entries.push(entry);added.push(entry);
    }
    state.lastSeenAt=time;
    const cutoff=time-(KEEP_DAYS+1)*DAY,live=new Set(data.tasks.map(task=>taskFollowUp(task)?.key).filter(Boolean).map(reminderIdentity));
    for(const [identity,at] of Object.entries(state.closed))if(at<cutoff&&!live.has(identity))delete state.closed[identity];
    persist();return added;
  }
  /** Keeps the missed-reminder window current while PAN is not the active style. */
  function idle(){state.lastSeenAt=now();persist();}
  const waiting=(entry,time)=>{
    if(!entry.snoozedUntil)return false;
    // If the clock moved back, never wait longer than the snooze that was chosen.
    if(entry.snoozedUntil-time>entry.snoozedFor)entry.snoozedUntil=time+entry.snoozedFor;
    return entry.snoozedUntil>time;
  };
  /** Entries to show now, oldest first. */
  function ready({held=false,limit=3,showing=new Set()}={}) {
    if(held)return [];
    const time=now(),allowed=state.nudges.filter(at=>at<=time&&at>time-HOUR).length<limit;
    return state.entries.filter(entry=>!waiting(entry,time)&&(entry.explicit||entry.snoozedUntil||showing.has(reminderIdentity(entry.key))||allowed)).sort((a,b)=>a.at-b.at);
  }
  function shown(entries) {
    const time=now();state.nudges=state.nudges.filter(at=>at<=time&&at>time-HOUR);
    if(entries.length&&entries.every(entry=>!entry.explicit&&!entry.snoozedUntil))state.nudges.push(time);
    persist();
  }
  const pick=entries=>{const keys=new Set(entries.map(entry=>reminderIdentity(entry.key)));return entry=>keys.has(reminderIdentity(entry.key));};
  function resolve(entries){const matches=pick(entries);entries.forEach(entry=>close(entry.key));state.entries=state.entries.filter(entry=>!matches(entry));persist();}
  function snooze(entries,choice) {
    if(!SNOOZE_CHOICES.includes(choice))throw Error('Choose a snooze time.');
    const time=now(),until=snoozeUntil(choice,time),matches=pick(entries);
    for(const entry of state.entries)if(matches(entry))Object.assign(entry,{snoozedUntil:until,snoozedFor:until-time,missed:false});
    persist();
  }
  return {sync,idle,ready,shown,resolve,snooze,current,flush:()=>persist(true),entries:()=>state.entries,closed:()=>state.closed,error:()=>error,
    nextAt:()=>Math.min(Infinity,...state.entries.map(entry=>entry.snoozedUntil).filter(at=>at>now()))};
}
