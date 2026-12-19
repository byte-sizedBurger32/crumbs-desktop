// Things PAN can notice about a task. Each rule stands alone; to add one, add an entry to RULES and
// its sentence to PATTERN_TEXT in pan-templates.js. Recurring items live in data.schedules and are never considered.
import {dateKey,daysBetween} from './calendar.js';

export const PAUSE_MS=7*86400000;
const SAME_CHANGE_MS=60000; // setting a new date, start, and end is one reschedule, not three
const movedLater=(from,to)=>!!from.due&&(to.due>from.due||to.due===from.due&&!!from.startTime&&to.startTime>from.startTime);
/** How often each task was moved to a later date or time. */
export function putOffCounts(events) {
  const runs=new Map(),counts=new Map();
  const finish=(id,run)=>{if(movedLater(run.from,run.to))counts.set(id,(counts.get(id) || 0)+1);};
  for(const event of events.filter(event=>event.type==='rescheduled'&&event.itemType==='task').sort((a,b)=>a.timestamp-b.timestamp)){
    const run=runs.get(event.itemId);
    if(run&&event.timestamp-run.at<=SAME_CHANGE_MS){run.to=event.newTime;run.at=event.timestamp;continue;}
    if(run)finish(event.itemId,run);
    runs.set(event.itemId,{from:event.oldTime,to:event.newTime,at:event.timestamp});
  }
  for(const [id,run] of runs)finish(id,run);
  return counts;
}
export const RULES=[
  {id:'put-off',least:3,count:(task,{putOff})=>putOff.get(task.id) || 0},
  {id:'overdue',least:3,count:(task,{today})=>task.due?daysBetween(task.due,today):0}
];
/** Open tasks worth asking about, strongest first. A task matching several rules is listed once. */
export function findPatterns(data,events,now) {
  const context={putOff:putOffCounts(events),today:dateKey(new Date(now))},open=data.tasks.filter(task=>!task.completed&&!task.archived),seen=new Set();
  return RULES.flatMap(rule=>open.map(task=>({rule:rule.id,task,count:rule.count(task,context)})).filter(({count})=>count>=rule.least).sort((a,b)=>b.count-a.count)).filter(({task})=>!seen.has(task.id)&&seen.add(task.id));
}
/** True for 7 days after an answer. An answer "from the future" means the clock was corrected, so it counts from now. */
export const isPaused=(answeredAt,now)=>Number.isFinite(answeredAt)&&now-answeredAt<PAUSE_MS;
