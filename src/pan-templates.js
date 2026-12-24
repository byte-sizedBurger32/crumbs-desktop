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

// Local calendar dates: Christmas jokes Dec 22–30, New Year Dec 31–Jan 9, one joke for each day.
// Deterministic jokes keep a reopened brief consistent throughout the day. `season` picks the card's artwork.
export function festiveGreeting(now) {
  const date=new Date(now),month=date.getMonth(),day=date.getDate();
  if(month===11&&day===25)return {title:'Merry Christmas!',joke:'A little Christmas magic, a few crumbs, and time for the people you love. My gift to you? No wrapping required: you have got this.',special:true,season:'christmas'};
  if(month===11&&day===31)return {title:'Happy New Year’s Eve!',joke:'The last page of the year is almost full. Thank you for spending some of it with me. Raise a glass of something nice, and save a few crumbs for midnight.',special:true,season:'newyear'};
  if(month===0&&day===1)return {title:`Happy New Year, ${date.getFullYear()}!`,joke:'A fresh year, a fresh page, and one small step at a time. Here is to the things you will do—and the breaks you will take. Confetti mode: emotionally enabled.',special:true,season:'newyear',year:date.getFullYear()};
  const christmas=month===11&&day>=22&&day<=30,newYear=month===0&&day<=9;
  if(!christmas&&!newYear)return null;
  const jokes=christmas?[
    'Why did the Christmas tree open Crumbs? It had a lot of things to spruce up.',
    'What is an elf’s favorite task? A short one.',
    'My Christmas checklist: make a list, check it twice, take a cookie break.',
    'Why was the ornament so organized? It liked to hang things up in the right place.',
    'Santa uses reminders. Even he cannot keep everything under wraps.',
    'What do snowmen put on their task lists? Chill time.',
    'I asked a gingerbread person for advice. They said: take it one crumb at a time.',
    'What do you call a gift that wraps itself? Done ahead of schedule.'
  ]:[
    'My New Year resolution? Stay pixel perfect. So far, so square.',
    'Why did the calendar look excited? Its days were about to get a fresh start.',
    'I made a resolution to stop putting things off. It starts… today, actually.',
    'A new year is like a blank note. It is okay to start with a doodle.',
    'Why did the clock get invited to the party? It knew how to count down.',
    'My year is off to a great start. I have already remembered what year it is. Mostly.',
    'New Year tip from a tiny desktop friend: small steps still count. Mine are pixels.',
    'What does a calendar have for breakfast in January? Fresh dates.'
  ];
  return {title:christmas?'A little Christmas cheer':'Cheers to a fresh year',joke:jokes[christmas?day-(day<25?22:23):day-2],special:false,season:christmas?'christmas':'newyear'};
}
