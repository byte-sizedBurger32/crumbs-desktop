import {parseDay} from './calendar.js';
import {validSchedule,timeRange} from './schedule.js';
export const WEEKDAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export const validDate=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export function routineOccursOn(item,day){return day>=item.from&&(!item.until||day<=item.until)&&(item.frequency==='once'?day===item.from:item.frequency==='monthly'?day.slice(8)===item.from.slice(8):item.weekdays.includes(parseDay(day).getDay()));}
export function validRoutine(item) {
  const frequency=item.frequency || 'weekly';
  return ['weekly','monthly','once'].includes(frequency) && validDate(item.from) && (!item.until || validDate(item.until) && item.until>=item.from) &&
    Array.isArray(item.weekdays) && (frequency!=='weekly' || item.weekdays.length>0) && new Set(item.weekdays).size===item.weekdays.length && item.weekdays.every(day=>Number.isInteger(day)&&day>=0&&day<=6) &&
    !!item.startTime && validSchedule({...item,due:item.from}) && validExceptions(item);
}
function validExceptions(item){
  if(item.exceptions===undefined)return true;
  if(!item.exceptions||Array.isArray(item.exceptions)||typeof item.exceptions!=='object')return false;
  return Object.entries(item.exceptions).every(([day,patch])=>validDate(day)&&patch&&typeof patch==='object'&&!Array.isArray(patch)&&Object.keys(patch).every(key=>['cancelled','title','details','startTime','endTime','tags','reminderMinutes'].includes(key))&&(patch.cancelled===undefined||typeof patch.cancelled==='boolean')&&(patch.title===undefined||typeof patch.title==='string'&&patch.title.trim().length>0&&patch.title.length<=500)&&(patch.details===undefined||typeof patch.details==='string')&&(patch.tags===undefined||Array.isArray(patch.tags)&&patch.tags.every(tag=>typeof tag==='string'))&&(patch.reminderMinutes===undefined||patch.reminderMinutes===null||[0,5,10,15,30,60,120,1440].includes(patch.reminderMinutes))&&validSchedule({...item,...patch,due:day}));
}
export function routineLabel(item) {
  if(item.frequency==='once')return item.from+' · '+timeRange(item);
  if(item.frequency==='monthly')return `Monthly on day ${Number(item.from.slice(8))} · `+timeRange(item);
  return [1,2,3,4,5,6,0].filter(day=>item.weekdays.includes(day)).map(day=>WEEKDAYS[day]).join(', ')+' · '+timeRange(item);
}
export function scheduleOccurrences(schedules=[],days=[]) {
  return days.flatMap(day=>schedules.filter(item=>routineOccursOn(item,day)&&!item.exceptions?.[day]?.cancelled).map(item=>({...item,...item.exceptions?.[day],id:`routine:${item.id}:${day}`,scheduleId:item.id,due:day,completed:false,priority:'none'})));
}
