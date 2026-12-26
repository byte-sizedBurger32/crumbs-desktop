import {createHash} from 'node:crypto';
import {captureUrl, CAPTURE_ID} from '../src/capture-source.js';

export const MAX_FRAME = 128 * 1024;
const MAX_CLIP = 16 * 1024;
const validText = (value,limit) => typeof value === 'string' && value.trim() &&
  Buffer.byteLength(value) <= limit && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);

function localMinute(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null;
  const date = new Date(value);
  const pad = number => String(number).padStart(2,'0');
  const expected = `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return value === expected ? date : null;
}

export function captureRequest(bytes, store, now = Date.now()) {
  if (!bytes.length || bytes.length > MAX_FRAME) return 'rejected';
  let request;
  try {request = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch {return 'rejected';}
  if (!request || Object.getPrototypeOf(request) !== Object.prototype ||
      typeof request.id !== 'string' || !CAPTURE_ID.test(request.id)) return 'rejected';
  const {type,id,url,title,text,when} = request;
  const reminder = type === 'page-reminder';
  if (!reminder && type !== 'clipped-note') return 'rejected';
  const fields = reminder ? ['id','type','url','title','when'] : ['id','type','url','text'];
  if (Object.keys(request).length !== fields.length || !fields.every(field=>Object.hasOwn(request,field))) return 'rejected';
  if (!captureUrl(url)) return 'unsafe-url';
  if (reminder && (!validText(title,2000) || title.length > 500 || /[\r\n\t]/.test(title))) return 'rejected';
  if (!reminder && typeof text === 'string' && Buffer.byteLength(text)>MAX_CLIP) return 'oversized';
  if (!reminder && !validText(text,MAX_CLIP)) return 'rejected';
  const time = reminder ? localMinute(when) : null;
  if (reminder && !time) return 'date';

  const digest = createHash('sha256').update(JSON.stringify(fields.map(field=>request[field]))).digest('hex');
  if (store.locked()) return 'locked';
  try {
    const {data} = store.read();
    if (!data) return 'save-failed';
    const receipt = data.chromeCaptures?.[id];
    if (receipt) return receipt === digest ? 'saved' : 'rejected';
    if (data.tasks.some(item=>item.id===id) || data.notes.some(item=>item.id===id) ||
        data.schedules?.some(item=>item.id===id)) return 'rejected';
    if (reminder && time.getTime() <= now) return 'date';
    store.mutate(next=>{
      const item = {id,title:reminder ? title : 'Clipped from Chrome',tags:[],sourceUrl:url};
      if (reminder) next.tasks.push({...item,completed:false,priority:'none',noteIds:[],
        due:when.slice(0,10),allDayReminderTime:when.slice(11),reminderMinutes:0});
      else next.notes.unshift({...item,body:text,plainText:true});
      (next.chromeCaptures ||= {})[id] = digest;
    });
    return 'saved';
  } catch {return 'save-failed';}
}
