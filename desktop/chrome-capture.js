import {createHash} from 'node:crypto';
import {captureUrl, CAPTURE_ID} from '../src/capture-source.js';
import {validDate} from '../src/schedules.js';
import {newestFirst} from '../src/model.js';
import {moveItemPassages} from '../src/anchors.js';
import {isSensitive,looksSecret} from '../src/pan-privacy.js';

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

const eligibleNote = note => !note.private && !isSensitive(note,'title') && !isSensitive(note,'body') && !looksSecret(note.title);

export function captureRequest(bytes, store, now = Date.now(), openSticky = ()=>{}) {
  if (!bytes.length || bytes.length > MAX_FRAME) return 'rejected';
  let request;
  try {request = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch {return 'rejected';}
  if (!request || Object.getPrototypeOf(request) !== Object.prototype) return 'rejected';
  if (request.type === 'find-notes') {
    if (Object.keys(request).length!==2 || typeof request.query!=='string' || request.query.length>100) return 'rejected';
    if (store.locked()) return 'locked';
    const {data} = store.read();
    if (!data) return 'save-failed';
    const query = request.query.trim().toLowerCase();
    return {status:'notes',notes:data.notes.filter(note=>eligibleNote(note) && note.id.length<=128 && note.title.toLowerCase().includes(query))
      .sort(newestFirst).slice(0,25).map(note=>({id:note.id,title:note.title.slice(0,120),quick:!!note.quick}))};
  }
  if (typeof request.id !== 'string' || !CAPTURE_ID.test(request.id)) return 'rejected';
  const {type,id,url,title,text,when,due,destination,noteId} = request;
  const reminder = type === 'page-reminder' || type === 'standalone-reminder';
  const note = type === 'clipped-note',task = type === 'page-task';
  if (!reminder && !note && !task) return 'rejected';
  const fields = note ? ['id','type','url','text'] : ['id','type','url','title',reminder ? 'when' : 'due'];
  if (!note && Object.hasOwn(request,'text')) fields.push('text');
  if (note && Object.hasOwn(request,'title')) fields.push('title');
  if (note && Object.hasOwn(request,'destination')) {
    if (!['new','quick','existing','sticky'].includes(destination)) return 'rejected';
    fields.push('destination');
    if (destination==='existing') {
      if (!validText(noteId,512) || noteId.length>128) return 'rejected';
      fields.push('noteId');
    }
  }
  if (Object.keys(request).length !== fields.length || !fields.every(field=>Object.hasOwn(request,field))) return 'rejected';
  if (!captureUrl(url)) return 'unsafe-url';
  if (Object.hasOwn(request,'title') && (!validText(title,2000) || title.length > 500 || /[\r\n\t]/.test(title))) return 'rejected';
  if (typeof text === 'string' && Buffer.byteLength(text)>MAX_CLIP) return 'oversized';
  if (Object.hasOwn(request,'text') && !validText(text,MAX_CLIP)) return 'rejected';
  const time = reminder ? localMinute(when) : null;
  if ((reminder && !time) || (task && due!=='' && !validDate(due))) return 'date';

  const digest = createHash('sha256').update(JSON.stringify(fields.map(field=>request[field]))).digest('hex');
  if (store.locked()) return 'locked';
  try {
    const {data} = store.read();
    if (!data) return 'save-failed';
    const receipt = data.chromeCaptures?.[id];
    if (receipt) return receipt === digest ? 'saved' : 'rejected';
    if (data.tasks.some(item=>item.id===id) || data.notes.some(item=>item.id===id) ||
        data.schedules?.some(item=>item.id===id) || data.reminders?.some(item=>item.id===id)) return 'rejected';
    if (reminder && time.getTime() <= now) return 'date';
    if (destination==='existing' && !data.notes.some(item=>item.id===noteId && eligibleNote(item))) return 'missing-note';
    store.mutate(next=>{
      const item = {id,title:title ?? 'Clipped from Chrome',tags:[],sourceUrl:url};
      const sourceHighlight = Array.from((text && (!note || text!==url) ? text : '').trim().replace(/\s+/gu,' ')).slice(0,200).join('');
      item.sourceHighlight=sourceHighlight;
      if (type==='standalone-reminder') (next.reminders ||= []).push({id,title,when,body:text || '',sourceUrl:url,sourceHighlight});
      else if (note && destination==='existing') {
        const target = next.notes.find(item=>item.id===noteId);
        const content = text===url ? url : text+'\n\n'+url;
        const addition = target.plainText ? content : content.split(/\r?\n/).map(line=>'    '+line).join('\n');
        const body = target.body ? target.body+'\n\n'+addition : addition;
        for (const linked of [...next.tasks,...(next.schedules || [])]) moveItemPassages(linked,target.id,target.body,body);
        target.body = body;
        (target.captureSources ||= []).push({sourceUrl:url,sourceHighlight});
      }
      else if (note) next.notes.unshift({...item,body:text,plainText:true,...(['quick','sticky'].includes(destination) ? {quick:true} : {})});
      else next.tasks.push({...item,completed:false,priority:'none',noteIds:[],
        ...(task ? {due,reminderMinutes:null} : {due:when.slice(0,10),allDayReminderTime:when.slice(11),reminderMinutes:0}),
        ...(text ? {details:text} : {})});
      (next.chromeCaptures ||= {})[id] = digest;
    });
    if (destination==='sticky') {
      try {openSticky(id);} catch {}
    }
    return 'saved';
  } catch {return 'save-failed';}
}
