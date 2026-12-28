import {existsSync,readFileSync,mkdirSync,openSync,writeFileSync,fsyncSync,closeSync,renameSync} from 'node:fs';
import path from 'node:path';

const DAY=86400000,EDIT_WINDOW=5000;
export const validActivityRetention=value=>Number.isInteger(value)&&value>=1&&value<=3650;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const types=new Set(['created','edited','completed','deleted','rescheduled','reminder-fired','reminder-snoozed','reminder-dismissed','reminder-missed']);
const itemTypes=new Set(['task','note','schedule','reminder']);
const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:'';
const time=value=>typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'';
// Project only dates/times. Never serialize an item or an exception into the log.
function timing(item,type,occurrenceDate){
  if(type==='task')return {date:day(item.startDate||item.due),due:day(item.due),startTime:time(item.startTime),endTime:time(item.endTime),allDayReminderTime:time(item.allDayReminderTime)};
  if(occurrenceDate){const patch=item.exceptions?.[occurrenceDate];return {date:occurrenceDate,startTime:time(patch?.startTime??item.startTime),endTime:time(patch?.endTime??item.endTime),cancelled:patch?.cancelled===true};}
  return {from:day(item.from),until:day(item.until),frequency:['weekly','monthly','once'].includes(item.frequency)?item.frequency:'weekly',weekdays:[...(item.weekdays||[])].filter(value=>Number.isInteger(value)&&value>=0&&value<=6).sort(),startTime:time(item.startTime),endTime:time(item.endTime)};
}
export function activityChanges(before,after,timestamp){
  const events=[];
  for(const [collection,itemType] of [['tasks','task'],['notes','note'],['schedules','schedule']]){
    const old=new Map((before[collection]||[]).map(item=>[item.id,item])),next=new Map((after[collection]||[]).map(item=>[item.id,item]));
    for(const [itemId,item] of next){
      const previous=old.get(itemId),event=type=>({type,itemId,itemType,timestamp});
      if(!previous){events.push(event('created'));continue;}
      if(equal(previous,item))continue;
      let specific=false;
      if(itemType==='task'&&!previous.completed&&item.completed){events.push(event('completed'));specific=true;}
      if(itemType!=='note'){
        const oldTime=timing(previous,itemType),newTime=timing(item,itemType);
        if(!equal(oldTime,newTime)){events.push({...event('rescheduled'),oldTime,newTime});specific=true;}
        if(itemType==='schedule')for(const occurrenceDate of new Set([...Object.keys(previous.exceptions||{}),...Object.keys(item.exceptions||{})])){
          if(equal(previous.exceptions?.[occurrenceDate],item.exceptions?.[occurrenceDate]))continue;
          const oldTime=timing(previous,itemType,occurrenceDate),newTime=timing(item,itemType,occurrenceDate);
          if(!equal(oldTime,newTime)){events.push({...event('rescheduled'),occurrenceDate,oldTime,newTime});specific=true;}
        }
      }
      if(!specific)events.push(event('edited'));
    }
    for(const itemId of old.keys())if(!next.has(itemId))events.push({type:'deleted',itemId,itemType,timestamp});
  }
  return events;
}

function replace(file,value){
  mkdirSync(path.dirname(file),{recursive:true});const handle=openSync(file+'.tmp','w');
  try{writeFileSync(handle,JSON.stringify(value));fsyncSync(handle);}finally{closeSync(handle);}
  renameSync(file+'.tmp',file);
}
function validStoredEvent(event){
  if(!event||!types.has(event.type)||!itemTypes.has(event.itemType)||typeof event.itemId!=='string'||!Number.isFinite(event.timestamp))return false;
  if(Object.keys(event).some(key=>!['type','itemId','itemType','timestamp','oldTime','newTime','occurrenceDate','reminderKey','scheduledAt'].includes(key)))return false;
  if(event.type.startsWith('reminder-'))return typeof event.reminderKey==='string'&&Number.isFinite(event.scheduledAt);
  if(event.type!=='rescheduled')return !event.oldTime&&!event.newTime&&!event.reminderKey;
  return [event.oldTime,event.newTime].every(value=>value&&Object.entries(value).every(([key,entry])=>{
    if(['date','due','from','until'].includes(key))return entry===''||day(entry)===entry;
    if(['startTime','endTime','allDayReminderTime'].includes(key))return entry===''||time(entry)===entry;
    if(key==='frequency')return ['weekly','monthly','once'].includes(entry);
    if(key==='weekdays')return Array.isArray(entry)&&entry.every(value=>Number.isInteger(value)&&value>=0&&value<=6);
    return key==='cancelled'&&typeof entry==='boolean';
  }));
}
// Kept separate from workspace data: logging failures must never reject a saved edit.
export function createActivityLog(file,{now=()=>Date.now(),onStatus=()=>{}}={}){
  let state={version:1,startedAt:now(),events:[]},retentionDays=90,error='',unreadable=false,lastStatus='';
  const editRuns=new Map();
  function status(){return {retentionDays,error,incompleteSince:state.incompleteSince??null};}
  const report=()=>{const value=status(),stamp=JSON.stringify(value);if(stamp!==lastStatus){lastStatus=stamp;try{onStatus(value);}catch{}}};
  if(existsSync(file))try{
    const saved=JSON.parse(readFileSync(file,'utf8'));
    if(saved.version!==1||!Number.isFinite(saved.startedAt)||!Array.isArray(saved.events)||saved.events.some(event=>!validStoredEvent(event))||Object.keys(saved).some(key=>!['version','startedAt','events','incompleteSince','workspaceStamp'].includes(key))||saved.incompleteSince!==undefined&&!Number.isFinite(saved.incompleteSince)||saved.workspaceStamp!==undefined&&saved.workspaceStamp!==null&&typeof saved.workspaceStamp!=='string')throw Error();
    state=saved;
  }catch{unreadable=true;error='PAN activity history could not be read. The existing file was kept; new activity is not being recorded.';}
  function persist(){
    if(unreadable){report();return false;}
    state.events=state.events.filter(event=>event.timestamp>=now()-retentionDays*DAY);
    for(const [id,event] of editRuns)if(!state.events.includes(event))editRuns.delete(id);
    try{replace(file,state);error=state.incompleteSince?'PAN activity history may be incomplete after an earlier logging failure.':'';}
    catch{state.incompleteSince??=now();error='PAN activity history could not be saved. Your workspace is saved, but activity history may be incomplete.';}
    report();return !error;
  }
  const reminderSeen=event=>state.events.some(previous=>previous.type===event.type&&previous.reminderKey===event.reminderKey&&previous.scheduledAt===event.scheduledAt);
  function add(events){
    if(unreadable)return;
    for(const event of events){
      const identity=JSON.stringify([event.itemType,event.itemId]),previous=editRuns.get(identity);
      if(event.type==='edited'&&previous&&event.timestamp>=previous.timestamp&&event.timestamp-previous.timestamp<=EDIT_WINDOW&&new Date(event.timestamp).toDateString()===new Date(previous.timestamp).toDateString())previous.timestamp=event.timestamp;
      else{state.events.push(event);if(event.type==='edited')editRuns.set(identity,event);else editRuns.delete(identity);}
    }
    if(events.length)persist();
  }
  function recordReminder(action,{itemId,itemType,reminderKey,scheduledAt}){
    const type=`reminder-${action}`;
    if(!types.has(type)||!type.startsWith('reminder-')||!itemTypes.has(itemType)||itemType==='note'||typeof itemId!=='string'||typeof reminderKey!=='string'||!Number.isFinite(scheduledAt))return;
    // Ignore pre-installation history, and deduplicate repeated delivery callbacks/restarts.
    if(scheduledAt<state.startedAt&&action==='missed')return;
    const event={type,itemId,itemType,timestamp:now(),reminderKey,scheduledAt};
    if(!reminderSeen(event))add([event]);
  }
  function configure(value){
    if(!validActivityRetention(value))throw Error('Choose a whole number of days from 1 to 3650.');
    retentionDays=value;persist();return status();
  }
  function recordChanges(before,after,{restoring=false,workspaceStamp}={}){
    const changedStamp=workspaceStamp!==undefined&&state.workspaceStamp!==workspaceStamp;
    if(workspaceStamp!==undefined)state.workspaceStamp=workspaceStamp;
    try{const events=restoring?[]:activityChanges(before,after,now());add(events);if(!events.length&&changedStamp)persist();}
    catch{state.incompleteSince??=now();persist();}
  }
  // Detect an interrupted save/log pair or an external restore without logging contents.
  // Apply the saved retention preference before persisting/pruning this startup state.
  function observeWorkspace(stamp){
    if(state.workspaceStamp!==undefined&&state.workspaceStamp!==stamp)state.incompleteSince??=now();
    state.workspaceStamp=stamp;
  }
  // Retention preference is applied by main before the first prune, including on restart.
  // events() is for the main process only; no window can read the history.
  return {events:()=>state.events,recordChanges,recordReminder,observeWorkspace,configure,maintain:persist,status};
}
