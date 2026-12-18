import {app,Notification,powerMonitor,shell} from 'electron';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import path from 'node:path';
import {pendingReminders,taskReminder,taskIdFromActivation} from '../reminders.js';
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
  function updateHistory(tasks){
    const before=JSON.stringify(history);
    const byId=new Map(tasks.map(task=>[task.id,task]));
    history=Object.entries(delivered).flatMap(([key,at])=>{try{const parts=JSON.parse(key),task=byId.get(parts[0]);return task&&Number.isFinite(at)?[{id:key,taskId:task.id,title:task.title,deliveredAt:at}]:[];}catch{return [];}}).sort((a,b)=>b.deliveredAt-a.deliveredAt).slice(0,50);
    return before!==JSON.stringify(history);
  }
  function status(){return {supported:Notification.isSupported(),error,lastSent,items:history};}
  function report(){onStatus?.(status());}
  function persist(){
    const cutoff=Date.now()-30*86400000;delivered=Object.fromEntries(Object.entries(delivered).filter(([,time])=>Number.isFinite(time)&&time>=cutoff).sort((a,b)=>b[1]-a[1]).slice(0,5000));
    try{mkdirSync(path.dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(delivered),'utf8');renameSync(file+'.tmp',file);}catch{error='Reminder history could not be saved. Reminders may repeat after restarting.';report();}
  }
  function activate(id){if(id && store.read().data?.tasks.some(task=>task.id===id))openTask(id);else if(id==='test')openTask(null);}
  if(process.platform==='win32')Notification.handleActivation(details=>activate(taskIdFromActivation(details)));
  function send(task,reminder,test=false){
    if(registrationError || !Notification.isSupported()){error=registrationError || 'Windows notifications are unavailable on this system.';report();return false;}
    const key=test?'test':reminder.key,id=test?'test':task.id;
    const start=test?'':new Date(reminder.start).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
    const title=test?'Crumbs notification test':task.title,body=test?'Task reminders are ready. Click to open Crumbs.':`${reminder.before ? 'Upcoming task' : 'Task starting'} · ${start}`;
    try {
      const options={title,body,icon:path.join(root,'assets','crumbs.ico'),...(process.platform==='win32'?{toastXml:`<toast duration="short" launch="${xml(new URLSearchParams({task:id}).toString())}"><visual><binding template="ToastGeneric"><text>${xml(title)}</text><text>${xml(body)}</text></binding></visual><audio src="ms-winsoundevent:Notification.Reminder" loop="false"/></toast>`}:{})};
      const notification=createNotification(options) || new Notification(options);
      pending.add(key);active.set(key,notification);
      notification.on('show',()=>{pending.delete(key);error='';if(!test){delivered[key]=Date.now();persist();updateHistory(store.read().data?.tasks || []);}lastSent=new Date().toISOString();report();});
      notification.on('failed',(_event,message)=>{pending.delete(key);active.delete(key);failed.set(key,Date.now());if(!test&&Object.hasOwn(delivered,key)){delete delivered[key];persist();updateHistory(store.read().data?.tasks || []);}error=`Windows could not display the notification${message ? ': '+message : '.'}`;report();});
      notification.on('click',()=>activate(id));notification.on('close',()=>{active.delete(key);pending.delete(key);});notification.show();return true;
    }catch(failure){pending.delete(key);active.delete(key);failed.set(key,Date.now());error=failure.message;report();return false;}
  }
  function refresh(){
    if(stopped)return;clearTimeout(timer);const tasks=store.read().data?.tasks || [],now=Date.now(),enabled=getSettings().notificationsEnabled!==false && (!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_NOTIFICATIONS==='1');
    if(updateHistory(tasks))report();
    const valid=new Set(tasks.map(task=>taskReminder(task)?.key).filter(Boolean));
    for(const [key,notification] of active)if(key!=='test'&&(!enabled||!valid.has(key))){notification.close();active.delete(key);pending.delete(key);}
    if(enabled)for(const reminder of pendingReminders(tasks,now,delivered))if(!pending.has(reminder.key)&&!active.has(reminder.key)&&now-(failed.get(reminder.key)||0)>5*60000)send(reminder.task,reminder);
    const next=enabled ? tasks.map(task=>taskReminder(task)).filter(item=>item&&!Object.hasOwn(delivered,item.key)&&item.at>now).map(item=>item.at-now) : [];
    timer=setTimeout(refresh,Math.max(250,next.reduce((delay,value)=>Math.min(delay,value),30000)));timer.unref?.();
  }
  powerMonitor.on('resume',refresh);app.on('before-quit',()=>{stopped=true;clearTimeout(timer);powerMonitor.removeListener('resume',refresh);});
  refresh();return {refresh,status,test:()=>send(null,null,true)};
}
