import {parseDay} from './calendar.js';
import {validSchedule,timeRange} from './schedule.js';
export const WEEKDAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export const validDate=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
export function validRoutine(item) {
  const frequency=item.frequency || 'weekly';
  return ['weekly','monthly','once'].includes(frequency) && validDate(item.from) && (!item.until || validDate(item.until) && item.until>=item.from) &&
    Array.isArray(item.weekdays) && (frequency!=='weekly' || item.weekdays.length>0) && new Set(item.weekdays).size===item.weekdays.length && item.weekdays.every(day=>Number.isInteger(day)&&day>=0&&day<=6) &&
    !!item.startTime && validSchedule({...item,due:item.from});
}
export function routineLabel(item) {
  if(item.frequency==='once')return item.from+' · '+timeRange(item);
  if(item.frequency==='monthly')return `Monthly on day ${Number(item.from.slice(8))} · `+timeRange(item);
  return [1,2,3,4,5,6,0].filter(day=>item.weekdays.includes(day)).map(day=>WEEKDAYS[day]).join(', ')+' · '+timeRange(item);
}
export function scheduleOccurrences(schedules=[],days=[]) {
  return days.flatMap(day=>schedules.filter(item=>day>=item.from && (!item.until || day<=item.until) && (item.frequency==='once'?day===item.from:item.frequency==='monthly'?day.slice(8)===item.from.slice(8):item.weekdays.includes(parseDay(day).getDay()))).map(item=>({...item,id:`routine:${item.id}:${day}`,scheduleId:item.id,due:day,completed:false,priority:'none'})));
}
