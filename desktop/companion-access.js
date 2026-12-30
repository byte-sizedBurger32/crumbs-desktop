import {isSensitive} from '../src/pan-privacy.js';
import {standaloneItems} from '../src/standalone-reminders.js';

const ACTIONS = {
  main: new Set(['widget','quick','new-sticky','open-sticky','float-note','show-main','notification-inbox','show-brief','quit','preview-reminder-voice','test-notification','capture-reminder','capture-note-reminder']),
  widget: new Set(['new-sticky','show-main','hide','close','pin','toggle-task','create-task','save-schedule','capture-note','capture-reminder']),
  quick: new Set(['new-sticky','show-main','hide','capture-size','create-task','capture-note','capture-reminder']),
  sticky: new Set(['show-main','hide','close','pin','selection-task'])
};
const WIDGET_SETTINGS = new Set(['widgetOpacity','notificationsSeenAt']);
const pick = (value,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(value,key)).map(key=>[key,value[key]]));
const TASK_FIELDS = ['id','title','due','startDate','startTime','endTime','completed','tags','color'];
const SCHEDULE_FIELDS = ['id','title','from','until','frequency','weekdays','startTime','endTime','tags','color'];
const OCCURRENCE_FIELDS = ['title','startTime','endTime','tags','color','cancelled'];
const NOTE_FIELDS = ['id','title','tags','quick'];
const PICKER_TASK_FIELDS = ['id','title','tags','completed','due'];

export function workspaceForRole(data,role,noteId) {
  if (role === 'main') return data;
  const view = {tasks:[],notes:[],schedules:[]};
  if (role === 'sticky') {
    const note = data.notes.find(note=>note.id === noteId);
    if (note) {
      const sticky = pick(note,['id','title','body','sensitive','sourceUrl']);
      if (note.captureSources) sticky.captureSources = note.captureSources.map(source=>pick(source,['sourceUrl']));
      view.notes.push(sticky);
    }
  }
  if (role === 'widget' || role === 'quick') {
    view.notes = data.notes.map(note=>pick(note,NOTE_FIELDS));
    view.pickerTasks = data.tasks.map(task=>pick(task,PICKER_TASK_FIELDS));
  }
  if (role === 'widget') {
    view.calendarReminders = standaloneItems(data);
    view.tasks = data.tasks.filter(task=>!task.archived && task.due).map(task=>pick(task,TASK_FIELDS));
    view.schedules = (data.schedules || []).map(schedule=>{
      const projected = pick(schedule,SCHEDULE_FIELDS);
      if (schedule.exceptions) projected.exceptions = Object.fromEntries(Object.entries(schedule.exceptions).map(([day,item])=>[day,pick(item,OCCURRENCE_FIELDS)]));
      return projected;
    });
  }
  return view;
}

function pickerDetail(item,field) {
  return !item.private && !isSensitive(item,field) && typeof item[field] === 'string' ? item[field] : '';
}

export function readPickerDetail(data,request) {
  if (typeof request?.id === 'string') {
    const note = data.notes.find(item=>item.id===request.id);
    const task = note ? undefined : data.tasks.find(item=>item.id===request.id);
    const text = note ? pickerDetail(note,'body') : task ? pickerDetail(task,'details') : '';
    return text.trim().replace(/\s+/g,' ').slice(0,140);
  }
  if (typeof request?.query === 'string' && request.query.length && request.query.length<=500) {
    const query = request.query.toLocaleLowerCase();
    return [...data.notes.filter(note=>pickerDetail(note,'body').toLocaleLowerCase().includes(query)),
      ...data.tasks.filter(task=>pickerDetail(task,'details').toLocaleLowerCase().includes(query))].map(item=>item.id);
  }
  return null;
}

export function settingsForRole(settings,role) {
  if (role === 'main') return settings;
  const keys = ['theme','appVersion'];
  if (role !== 'widget') return pick(settings,keys);
  const projected = pick(settings,[...keys,'widgetOpacity','widgetPinned','notificationsSeenAt']);
  const status = settings.notificationStatus;
  if (status) projected.notificationStatus = {...pick(status,['error']),items:(status.items || []).map(item=>
    pick(item,['id','taskId','date','kind','title','channel','delivery','deliveryError','deliveredAt']))};
  return projected;
}

export const actionAllowed = (role,action)=>Object.hasOwn(ACTIONS,role) && ACTIONS[role].has(action);
export const settingsAllowed = (role,patch)=>role === 'main' ||
  (role === 'widget' && Object.keys(patch).every(key=>WIDGET_SETTINGS.has(key)));
