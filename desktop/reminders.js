import {app,Notification,powerMonitor,shell} from 'electron';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import path from 'node:path';
import {pendingReminders,taskReminder,taskIdFromActivation,taskFollowUp,pendingFollowUps,reminderCandidates} from '../reminders.js';
import {ensureNotificationShortcut} from './notification-shortcut.js';
export const APP_ID='local.crumbs.desktop';
export const TOAST_CLSID='{B6F15C60-95FA-4ECF-9EF7-0E359F38C1A1}';
const xml=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
export function registerNotificationShortcut() {
  if(process.platform!=='win32'||!app.isPackaged||process.env.CRUMBS_TEST_DATA)return '';
  try {
    const folder=path.join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs'),file=path.join(folder,'Crumbs.lnk');mkdirSync(folder,{recursive:true});
    ensureNotificationShortcut({file,executable:process.execPath,icon:process.execPath,appId:APP_ID,clsid:TOAST_CLSID,shell});
    return '';
  }catch(error){return `Windows notifications could not be registered: ${error.message}`;}
}
export function createReminders({store,getSettings,openTask,onStatus,root,registrationError='',retryRegistration=()=>registrationError,createNotification=()=>null,speakReminder=()=>Promise.resolve()}) {
  let lastVoiceAt=-Infinity;
  const file=path.join(app.getPath('userData'),'reminders.json'),inboxFile=path.join(app.getPath('userData'),'notification-history.json');let delivered={},entries={},history=[],timer,stopped=false,error=registrationError,registrationIssue=registrationError,nextRegistrationRetry=Date.now()+60000,lastSent='',active=new Map(),pending=new Set(),failed=new Map();
  try {if(existsSync(file)){const saved=JSON.parse(readFileSync(file,'utf8'));if(saved&&typeof saved==='object'&&!Array.isArray(saved))delivered=saved;}}catch{error='Reminder history could not be read. Recent reminders may repeat.';}
  try {if(existsSync(inboxFile)){const saved=JSON.parse(readFileSync(inboxFile,'utf8'));if(saved&&typeof saved==='object'&&!Array.isArray(saved))entries=saved;}}catch{error='The local notification history could not be read.';}
  function updateHistory(){
    const before=JSON.stringify(history),data=store.read().data;
    const byId=new Map([...(data?.tasks || []),...(data?.schedules || [])].map(task=>[task.id,task]));
    history=[...new Set([...Object.keys(delivered),...Object.keys(entries)])].flatMap(key=>{try{
      const parts=JSON.parse(key),task=byId.get(parts[0]),entry=entries[key],at=entry?.recordedAt || delivered[key];
      if(!task || !Number.isFinite(at))return [];
      return [{id:key,taskId:task.id,title:task.title,kind:entry?.kind || (parts[1]==='overdue'?'overdue':task.weekdays?'schedule':'task'),date:entry?.date || (parts[1]==='overdue'?parts[2]:parts[1]),deliveredAt:at,scheduledAt:entry?.scheduledAt,delivery:entry?.delivery || 'sent',deliveryError:entry?.error || ''}];
    }catch{return [];}}).sort((a,b)=>b.deliveredAt-a.deliveredAt).slice(0,50);
    return before!==JSON.stringify(history);
  }
  function persistInbox(){
    const cutoff=Date.now()-30*86400000;
    entries=Object.fromEntries(Object.entries(entries).filter(([,entry])=>entry&&Number.isFinite(entry.recordedAt)&&entry.recordedAt>=cutoff).sort((a,b)=>b[1].recordedAt-a[1].recordedAt).slice(0,5000));
    try{mkdirSync(path.dirname(inboxFile),{recursive:true});writeFileSync(inboxFile+'.tmp',JSON.stringify(entries),'utf8');renameSync(inboxFile+'.tmp',inboxFile);}catch{error='The local notification history could not be saved.';}
  }
  function record(reminder,task,grouped){
    const at=Date.now(),fresh=!entries[reminder.key];
    for(const item of [...grouped,reminder]){
      const owner=item.task || task;
      entries[item.key]={...entries[item.key],recordedAt:entries[item.key]?.recordedAt || at,scheduledAt:item.at,kind:item.kind==='overdue'?'overdue':owner.scheduleId?'schedule':item.kind || 'task',date:owner.due || '',delivery:'pending',error:''};
    }
    persistInbox();updateHistory();report();
    const voice=getSettings().notificationVoice ?? 'female';
    if(fresh&&at-lastVoiceAt>=5000&&['female','male'].includes(voice)){lastVoiceAt=at;Promise.resolve().then(()=>speakReminder(voice)).catch(failure=>{error='Reminder voice could not play: '+failure.message;report();});}
  }
  function delivery(reminder,grouped,value,message=''){
    for(const item of [...grouped,reminder])if(entries[item.key])Object.assign(entries[item.key],{delivery:value,error:message});
    persistInbox();updateHistory();
  }
  function status(){return {supported:Notification.isSupported(),error,lastSent,items:history};}
  function report(){onStatus?.(status());}
  function persist(){
    const cutoff=Date.now()-30*86400000,followups=new Set((store.read().data?.tasks || []).map(task=>taskFollowUp(task)?.key).filter(Boolean));delivered=Object.fromEntries(Object.entries(delivered).filter(([key,time])=>Number.isFinite(time)&&(time>=cutoff || followups.has(key))).sort((a,b)=>b[1]-a[1]).slice(0,5000));
    try{mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(delivered),'utf8');renameSync(file+'.tmp',file);}catch{error='Reminder history could not be saved. Reminders may repeat after restarting.';report();}
  }
  function activate(id,details={}){const data=store.read().data;if(id && [...(data?.tasks || []),...(data?.schedules || [])].some(task=>task.id===id))openTask(id,details);else if(id==='test')openTask(null);}
  if(process.platform==='win32')Notification.handleActivation(details=>{const params=new URLSearchParams(details.arguments);activate(taskIdFromActivation(details),{notificationKind:params.get('kind'),date:params.get('date')});});
  function send(task,reminder,test=false,grouped=[]){
    const key=test?'test':reminder.key,id=test?'test':task.id;
    if(!test)record(reminder,task,grouped);
    if(registrationIssue || !Notification.isSupported()){
      error=registrationIssue || 'Windows notifications are unavailable on this system.';failed.set(key,Date.now());if(!test)delivery(reminder,grouped,'failed',error);report();return false;
    }
    const start=test?'':new Date(reminder.start).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const title=test?'Crumbs notification test':[...task.title].slice(0,200).join(''),body=test?'Task reminders are ready. Click to open Crumbs.':reminder.kind==='overdue'?`Is this done, or does it need rescheduling? Click to review.${grouped.length?` ${grouped.length} more overdue in the notification bell.`:''}`:`${reminder.kind==='all-day' ? 'All-day task reminder' : task.scheduleId ? (reminder.before ? 'Upcoming schedule' : 'Schedule starting') : reminder.before ? 'Upcoming task' : 'Task starting'} · ${start}`;
    const details={notificationKind:reminder?.kind || (task?.scheduleId?'schedule':'task'),date:task?.due || ''};
    try {
      const options={title,body,icon:path.join(root,'assets','crumbs.ico'),...(process.platform==='win32'?{toastXml:`<toast duration="short" scenario="reminder" launch="${xml(new URLSearchParams({task:id,kind:details.notificationKind,date:details.date}).toString())}"><visual><binding template="ToastGeneric"><text>${xml(title)}</text><text>${xml(body)}</text></binding></visual>${getSettings().notificationVoice==='windows'?'<audio src="ms-winsoundevent:Notification.Reminder" loop="false"/>':'<audio silent="true"/>'}<actions><action content="Open" arguments="${xml(new URLSearchParams({task:id,kind:details.notificationKind,date:details.date}).toString())}" activationType="foreground"/></actions></toast>`}:{})};
      const notification=createNotification(options) || new Notification(options);
      pending.add(key);active.set(key,notification);
      notification.on('show',()=>{if(notification.cancelled)return;pending.delete(key);error='';if(!test){const sent=Date.now();for(const item of [...grouped,reminder])delivered[item.key]=sent;persist();delivery(reminder,grouped,'sent');}lastSent=new Date().toISOString();report();});
      notification.on('failed',(_event,message)=>{pending.delete(key);active.delete(key);failed.set(key,Date.now());if(!test&&Object.hasOwn(delivered,key)){for(const item of [...grouped,reminder])delete delivered[item.key];persist();updateHistory(store.read().data?.tasks || []);}error=`Windows could not display the notification${message ? ': '+message : '.'}`;if(!test)delivery(reminder,grouped,'failed',error);report();});
      notification.on('click',()=>activate(id,details));notification.on('close',()=>{active.delete(key);pending.delete(key);if(!test&&notification.cancelled&&entries[key]?.delivery==='pending'){delivery(reminder,grouped,'cancelled');report();}});notification.show();return true;
    }catch(failure){pending.delete(key);active.delete(key);failed.set(key,Date.now());error=failure.message;if(!test)delivery(reminder,grouped,'failed',error);report();return false;}
  }
  function refresh(){
    if(stopped)return;clearTimeout(timer);const data=store.read().data || {tasks:[]},now=Date.now(),tasks=reminderCandidates(data,now),enabled=getSettings().notificationsEnabled!==false && (!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_NOTIFICATIONS==='1');
    if(enabled && registrationIssue && now>=nextRegistrationRetry){
      nextRegistrationRetry=now+60000;
      try{registrationIssue=retryRegistration() || '';}catch(failure){registrationIssue=failure.message;}
      if(!registrationIssue){failed.clear();error='';}else error=registrationIssue;
      report();
    }
    if(updateHistory())report();
    const candidates=[...tasks.map(task=>taskReminder(task)),...data.tasks.map(task=>taskFollowUp(task))].filter(Boolean),valid=new Set(candidates.map(item=>item.key));
    for(const [key,notification] of active)if(key!=='test'&&(!enabled||!valid.has(key))){notification.cancelled=true;notification.close();active.delete(key);pending.delete(key);}
    if(enabled)for(const reminder of pendingReminders(tasks,now,delivered,{catchUpToday:true}))if(!pending.has(reminder.key)&&!active.has(reminder.key)&&now-(failed.get(reminder.key)||0)>=60000)send(reminder.task,reminder);
    // One banner covers the whole overdue backlog; every task is still listed in the bell.
    if(enabled){const [reminder,...grouped]=pendingFollowUps(data.tasks,now,delivered);if(reminder && ![reminder,...grouped].some(item=>pending.has(item.key)) && !active.has(reminder.key) && now-(failed.get(reminder.key)||0)>=60000)send(reminder.task,reminder,false,grouped);}
    const next=enabled ? candidates.filter(item=>!Object.hasOwn(delivered,item.key)&&item.at>now).map(item=>item.at-now) : [];
    timer=setTimeout(refresh,Math.max(250,next.reduce((delay,value)=>Math.min(delay,value),30000)));timer.unref?.();
  }
  powerMonitor.on('resume',refresh);app.on('before-quit',()=>{stopped=true;clearTimeout(timer);powerMonitor.removeListener('resume',refresh);});
  refresh();return {refresh,status,test:()=>send(null,null,true)};
}
