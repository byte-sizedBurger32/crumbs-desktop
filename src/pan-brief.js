// What the morning brief says. Shared by PAN's bubble and the full list inside Crumbs, so both always agree.
import {dateKey,addDays,daysBetween} from './calendar.js';
import {firstDay,currentTime} from './schedule.js';
import {scheduleOccurrences} from './schedules.js';
import {displayTitle} from './pan-privacy.js';
import {thoughtFor} from './pan-thoughts.js';
import {festiveGreeting,MENU_TEXT,briefHeading,briefGreeting,briefTiming,recapLine} from './pan-templates.js';

export const BRIEF_ITEMS=3;
const byTime=(a,b)=>(a.startTime || '99').localeCompare(b.startTime || '99');
/** Open items in the order they matter: overdue (oldest first), today by time, then items left open. */
export function briefItems(data,now) {
  const date=new Date(now),day=dateKey(date),time=currentTime(date),open=data.tasks.filter(task=>!task.completed&&!task.archived);
  const overdue=open.filter(task=>task.due&&task.due<day).sort((a,b)=>a.due.localeCompare(b.due)||byTime(a,b));
  // A routine has no completed state, so it leaves the brief once it has ended.
  const routines=scheduleOccurrences(data.schedules || [],[day]).filter(item=>item.endTime>time);
  const today=[...open.filter(task=>task.due===day),...routines].sort(byTime);
  // Started but due on a later day, then tasks without a date. Tasks that start later are not due and not mentioned.
  const left=[...open.filter(task=>task.due>day&&firstDay(task)<=day).sort((a,b)=>a.due.localeCompare(b.due)),...open.filter(task=>!task.due)];
  return {day,overdue,today,left};
}
/** Counts for the most recent day before today with activity on an item. Reminder events are not activity. */
export function briefRecap(data,events,now) {
  const today=dateKey(new Date(now)),known=new Set(),days=new Map();
  for(const event of [...events].sort((a,b)=>a.timestamp-b.timestamp)){
    if(event.type.startsWith('reminder-'))continue;
    const day=dateKey(new Date(event.timestamp));if(day>=today)break;
    const entry=days.get(day) || days.set(day,{tasks:new Set(),notes:new Set(),touched:new Set()}).get(day);
    // Undoing a deletion logs "created" again; only an item's first appearance counts as new.
    if(event.type==='created'&&!known.has(event.itemId)){if(event.itemType==='task')entry.tasks.add(event.itemId);if(event.itemType==='note')entry.notes.add(event.itemId);}
    if(event.type==='deleted'){entry.tasks.delete(event.itemId);entry.notes.delete(event.itemId);}
    known.add(event.itemId);entry.touched.add(event.itemId);
  }
  const day=[...days.keys()].at(-1);if(!day)return null;
  const {tasks,notes,touched}=days.get(day),open=new Set(data.tasks.filter(task=>!task.completed&&!task.archived).map(task=>task.id));
  return {day,daysAgo:daysBetween(day,today),logged:tasks.size,leftOpen:[...tasks].filter(id=>open.has(id)).length,notes:notes.size,updated:touched.size};
}
/** The finished, display-safe bubble: titles and times only. */
export function briefView(data,events,now) {
  const {day,overdue,today,left}=briefItems(data,now),recap=briefRecap(data,events,now);
  const rows=[...overdue.map(item=>[item,'overdue']),...today.map(item=>[item,'today']),...left.map(item=>[item,'left'])].slice(0,BRIEF_ITEMS).map(([item,kind])=>({title:displayTitle(item),detail:briefTiming(item,kind,day)}));
  const festive=festiveGreeting(now);
  return {...(festive?{festive}:{}),kind:'brief',heading:rows.length?briefHeading({overdue:overdue.length,today:today.length,left:left.length}):briefGreeting(now),rows,recap:recap?recapLine(recap):'',thought:thoughtFor(now)};
}
/** What PAN says when clicked: the brief's headline, or that nothing is waiting. */
export function menuText(data,now) {
  const {overdue,today,left}=briefItems(data,now);
  return overdue.length||today.length||left.length?briefHeading({overdue:overdue.length,today:today.length,left:left.length}):MENU_TEXT;
}
/** The last day shown can be tomorrow after flying west or correcting the clock; that day's brief was already seen. */
export const briefDue=(lastDay,now)=>{const day=dateKey(new Date(now));return lastDay!==day&&lastDay!==addDays(day,1);};
