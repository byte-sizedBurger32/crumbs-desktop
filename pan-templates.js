// Every sentence PAN says. Callers pass titles already cleaned by displayTitle().
export const plural=(count,one,many=one+'s')=>`${count} ${count===1?one:many}`;
const clock=time=>new Date(time).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
const day=time=>new Date(time).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const sameDay=(a,b)=>new Date(a).toDateString()===new Date(b).toDateString();
const moment=(time,now)=>sameDay(time,now)?clock(time):`${day(time)}, ${clock(time)}`;
export function timingLine({kind,start,schedule=false},now) {
  if(kind==='overdue')return `Was due ${moment(start,now)}`;
  if(kind==='all-day')return sameDay(start,now)?'Due today':start>now?`Due ${day(start)}`:`Was due ${day(start)}`;
  if(start>now)return `Starts ${moment(start,now)}`;
  return `${schedule?'Started':'Was set for'} ${moment(start,now)}`;
}
export function groupHeading(rows) {
  const missed=rows.filter(row=>row.missed).length;
  if(missed===rows.length)return `You missed ${plural(missed,'reminder')} while Crumbs was away.`;
  return rows.length===1?'1 thing is due.':`${rows.length} things are due.`;
}
export const moreLine=count=>count>0?`and ${count} more`:'';
export const LABELS={open:'Open',done:'Done',later:'Not now',snooze:'Snooze',seeAll:'See all',gotIt:'Got it',brief:'Show brief',snoozes:{'15m':'15 min','1h':'1 hour',tomorrow:'Tomorrow'},hide:'Hide PAN',openCrumbs:'Open Crumbs'};
// Morning brief.
const calendarDay=value=>day(new Date(value+'T12:00:00'));
const sentence=parts=>parts.filter(Boolean).join(', ')+'.';
export function briefHeading({overdue,today,left}) {
  if(!overdue&&!today)return sentence(['Nothing due today',`${left} left open`]);
  return sentence([overdue&&`${overdue} overdue`,today&&`${today} due today`]);
}
export function briefGreeting(now) {
  const hour=new Date(now).getHours();
  return `Good ${hour<12?'morning':hour<18?'afternoon':'evening'}! Nothing is waiting for you.`;
}
export function briefTiming(item,kind,today) {
  if(kind==='overdue')return `Was due ${calendarDay(item.due)}`;
  if(kind==='today')return item.startTime?clock(`${today}T${item.startTime}:00`):'Due today';
  return item.due?`Until ${calendarDay(item.due)}`:'No date';
}
export function recapLine({day:value,daysAgo,logged,leftOpen,notes,updated}) {
  const date=new Date(value+'T12:00:00'),name=daysAgo===1?'Yesterday':daysAgo<7?date.toLocaleDateString(undefined,{weekday:'long'}):date.toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const parts=[logged&&`${plural(logged,'task')} logged`,leftOpen&&`${leftOpen} left open`,notes&&`${plural(notes,'note')} added`].filter(Boolean);
  return `${name}: ${sentence(parts.length?parts:[`${plural(updated,'item')} updated`])}`;
}
export const BRIEF_LIST={title:'Today’s brief',overdue:'Overdue',today:'Due today',left:'Left open',empty:'Nothing is waiting for you',emptyHint:'Add a task when you’re ready.',reschedule:'Reschedule'};
export const BRIEF_WAITS={style:'Choose PAN under Reminders to see the brief.',unavailable:'PAN could not be shown just now. Try again in a minute.',fullScreen:'The brief will show when you leave full screen.',reminder:'Answer PAN’s reminder first. The brief comes next.'};
// Patterns: one sentence per rule in pan-patterns.js.
const PATTERN_TEXT={
  'put-off':(title,count)=>`You’ve put off “${title}” ${plural(count,'time')}.`,
  overdue:(title,count)=>`“${title}” has been overdue for ${plural(count,'day')}.`
};
export const patternText=(rule,title,count)=>PATTERN_TEXT[rule](title,count);
export const PATTERN_QUESTION='Break it down, reschedule, or drop it?';
export const droppedText=title=>`Dropped “${title}”.`;
export const DROPPED_DETAIL='It is in Completed, under Archived.';
export const PATTERN_LABELS={break:'Break it down',reschedule:'Reschedule',drop:'Drop',keep:'Keep',undo:'Undo',ok:'OK'};
export const BREAK_DOWN_HINT='Add smaller steps under Details.';
export const MENU_TEXT='Hi! Nothing needs you right now.';
