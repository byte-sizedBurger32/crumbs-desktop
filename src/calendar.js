export function dateKey(value) {
  return `${String(value.getFullYear()).padStart(4,'0')}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
}
export const parseDay = value => new Date(value+'T12:00:00');
export function addDays(value, count) { const d = parseDay(value); d.setDate(d.getDate()+count); return dateKey(d); }
export const daysBetween = (from,to) => Math.round((parseDay(to)-parseDay(from))/86400000);
export function monthDays(value) {
  const d = parseDay(value); d.setDate(1); d.setDate(d.getDate()-((d.getDay()+6)%7));
  return Array.from({length:42},(_,i) => { const day = new Date(d); day.setDate(day.getDate()+i); return dateKey(day); });
}
export function weekDays(value) {
  const d = parseDay(value), offset = (d.getDay()+6)%7;
  return Array.from({length:7},(_,i) => addDays(value,i-offset));
}
export function shiftMonth(value, count) {
  const d = parseDay(value), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+count);
  const last = new Date(d.getFullYear(),d.getMonth()+1,0).getDate(); d.setDate(Math.min(day,last));
  return dateKey(d);
}
