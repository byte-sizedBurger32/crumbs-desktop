import {app,Notification,powerMonitor,shell} from 'electron';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import path from 'node:path';
import {pendingReminders,taskReminder,taskIdFromActivation,taskFollowUp,pendingFollowUps,reminderCandidates} from '../reminders.js';
export const APP_ID='local.crumbs.desktop';
export const TOAST_CLSID='{B6F15C60-95FA-4ECF-9EF7-0E359F38C1A1}';
const xml=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
export function registerNotificationShortcut() {
  if(process.platform!=='win32'||!app.isPackaged||process.env.CRUMBS_TEST_DATA)return '';
  try {
    const folder=path.join(app.getPath('appData'),'Microsoft','Windows','Start Menu','Programs'),file=path.join(folder,'Crumbs.lnk');mkdirSync(folder,{recursive:true});
    if(existsSync(file) && path.resolve(shell.readShortcutLink(file).target).toLowerCase()!==path.resolve(process.execPath).toLowerCase())return 'A different Crumbs Start Menu shortcut exists. Notifications could not be registered.';
    if(!shell.writeShortcutLink(file,existsSync(file)?'update':'create',{target:process.execPath,cwd:path.dirname(process.execPath),description:'Crumbs tasks and reminders',appUserModelId:APP_ID,toastActivatorClsid:TOAST_CLSID,icon:process.execPath,iconIndex:0}))throw Error('Shortcut registration failed.');
    return '';
  }catch(error){return `Windows notifications could not be registered: ${error.message}`;}
}
export function createReminders({store,getSettings,openTask,onStatus,root,registrationError='',createNotification=()=>null}) {
  const file=path.join(app.getPath('userData'),'reminders.json');let delivered={},history=[],timer,stopped=false,error=registrationError,lastSent='',active=new Map(),pending=new Set(),failed=new Map();
  try {if(existsSync(file)){const saved=JSON.parse(readFileSync(file,'utf8'));if(saved&&typeof saved==='object'&&!Array.isArray(saved))delivered=saved;}}catch{error='Reminder history could not be read. Recent reminders may repeat.';}
  function updateHistory(){
    const before=JSON.stringify(history);
    const data=store.read().data,byId=new Map([...(data?.tasks || []),...(data?.schedules || [])].map(task=>[task.id,task]));
    history=Object.entries(delivered).flatMap(([key,at])=>{try{const parts=JSON.parse(key),task=byId.get(parts[0]);return task&&Number.isFinite(at)?[{id:key,taskId:task.id,title:task.title,kind:parts[1]==='overdue'?'overdue':task.weekdays?'schedule':'task',date:parts[1]==='overdue'?parts[2]:parts[1],deliveredAt:at}]:[];}catch{return [];}}).sort((a,b)=>b.deliveredAt-a.deliveredAt).slice(0,50);
    return before!==JSON.stringify(history);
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
    if(registrationError || !Notification.isSupported()){error=registrationError || 'Windows notifications are unavailable on this system.';report();return false;}
    const key=test?'test':reminder.key,id=test?'test':task.id;
    const start=test?'':new Date(reminder.start).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const title=test?'Crumbs notification test':[...task.title].slice(0,200).join(''),body=test?'Task reminders are ready. Click to open Crumbs.':reminder.kind==='overdue'?`Is this done, or does it need rescheduling? Click to review.${grouped.length?` ${grouped.length} more overdue in the notification bell.`:''}`:`${task.scheduleId ? (reminder.before ? 'Upcoming schedule' : 'Schedule starting') : reminder.before ? 'Upcoming task' : 'Task starting'} · ${start}`;
    const details={notificationKind:reminder?.kind || (task?.scheduleId?'schedule':'task'),date:task?.due || ''};
    try {
      const options={title,body,icon:path.join(root,'assets','crumbs.ico'),...(process.platform==='win32'?{toastXml:`<toast duration="short" scenario="reminder" launch="${xml(new URLSearchParams({task:id,kind:details.notificationKind,date:details.date}).toString())}"><visual><binding template="ToastGeneric"><text>${xml(title)}</text><text>${xml(body)}</text></binding></visual><audio src="ms-winsoundevent:Notification.Reminder" loop="false"/><actions><action content="Open" arguments="${xml(new URLSearchParams({task:id,kind:details.notificationKind,date:details.date}).toString())}" activationType="foreground"/></actions></toast>`}:{})};
      const notification=createNotification(options) || new Notification(options);
      pending.add(key);active.set(key,notification);
      notification.on('deferred',()=>{pending.delete(key);active.delete(key);if(!notification.cancelled){error='Windows is temporarily suppressing notifications. Crumbs will retry while this reminder is current.';report();}});
      notification.on('show',()=>{if(notification.cancelled)return;pending.delete(key);error='';if(!test){const sent=Date.now();for(const item of [...grouped,reminder])delivered[item.key]=sent;persist();updateHistory(store.read().data?.tasks || []);}lastSent=new Date().toISOString();report();});
      notification.on('failed',(_event,message)=>{pending.delete(key);active.delete(key);failed.set(key,Date.now());if(!test&&Object.hasOwn(delivered,key)){for(const item of [...grouped,reminder])delete delivered[item.key];persist();updateHistory(store.read().data?.tasks || []);}error=`Windows could not display the notification${message ? ': '+message : '.'}`;report();});
      notification.on('click',()=>activate(id,details));notification.on('close',()=>{active.delete(key);pending.delete(key);});notification.show();return true;
    }catch(failure){pending.delete(key);active.delete(key);failed.set(key,Date.now());error=failure.message;report();return false;}
  }
  function refresh(){
    if(stopped)return;clearTimeout(timer);const data=store.read().data || {tasks:[]},now=Date.now(),tasks=reminderCandidates(data,now),enabled=getSettings().notificationsEnabled!==false && (!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_NOTIFICATIONS==='1');
    if(updateHistory())report();
    const candidates=[...tasks.map(task=>taskReminder(task)),...data.tasks.map(task=>taskFollowUp(task))].filter(Boolean),valid=new Set(candidates.map(item=>item.key));
    for(const [key,notification] of active)if(key!=='test'&&(!enabled||!valid.has(key))){notification.cancelled=true;notification.close();active.delete(key);pending.delete(key);}
    if(enabled)for(const reminder of pendingReminders(tasks,now,delivered))if(!pending.has(reminder.key)&&!active.has(reminder.key)&&now-(failed.get(reminder.key)||0)>5*60000)send(reminder.task,reminder);
    // One banner covers the whole overdue backlog; every task is still listed in the bell.
    if(enabled){const [reminder,...grouped]=pendingFollowUps(data.tasks,now,delivered);if(reminder && ![reminder,...grouped].some(item=>pending.has(item.key)) && !active.has(reminder.key) && now-(failed.get(reminder.key)||0)>5*60000)send(reminder.task,reminder,false,grouped);}
    const next=enabled ? candidates.filter(item=>!Object.hasOwn(delivered,item.key)&&item.at>now).map(item=>item.at-now) : [];
    timer=setTimeout(refresh,Math.max(250,next.reduce((delay,value)=>Math.min(delay,value),30000)));timer.unref?.();
  }
  powerMonitor.on('resume',refresh);app.on('before-quit',()=>{stopped=true;clearTimeout(timer);powerMonitor.removeListener('resume',refresh);});
  refresh();return {refresh,status,test:()=>send(null,null,true)};
}
