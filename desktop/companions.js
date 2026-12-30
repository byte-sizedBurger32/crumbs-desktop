import {app,BrowserWindow,Menu,Tray,globalShortcut,screen,nativeTheme,ipcMain} from 'electron';
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs';
import path from 'node:path';
import {reminderTime} from '../src/standalone-reminders.js';
import {moveItemPassages} from '../src/anchors.js';
import {randomUUID} from 'node:crypto';
import {textAnchor} from '../src/anchors.js';
import {attachScreenshots} from '../src/attachments.js';
import {parseTags} from '../src/tag-input.js';
import {configureStartup,STARTUP_ARGUMENT,STARTUP_REGISTRATION_VERSION} from './startup.js';
import {validActivityRetention} from './pan-activity.js';
import {validClock,validNudgeLimit} from './pan-reminders.js';
import {inheritedPrivacy} from '../src/pan-privacy.js';
import {actionAllowed,readPickerDetail,settingsAllowed,settingsForRole,workspaceForRole} from './companion-access.js';

export const COMPANION_PARTITION = 'crumbs-companions';

export function createCompanions({root,store,getMain,loadMain=()=>false,activity,onPreferencesChanged=()=>{},getNotificationStatus=()=>undefined,testNotification=()=>false,previewVoice=()=>Promise.resolve(),onPanChanged=()=>{},showBrief=()=>''}) {
  const preferencesPath = path.join(app.getPath('userData'),'desktop.json');
  const defaults = {shortcut:'Alt+Space',notificationsEnabled:true,notificationVoice:'female',notificationsSeenAt:0,panVisible:true,panBrief:true,panBriefDay:'',panSound:false,panPosition:null,panNudgeLimit:3,quietHoursEnabled:false,quietHoursStart:'22:00',quietHoursEnd:'07:00',mainPinned:false,widgetAutoOpen:true,widgetOpacity:.9,widgetOpacityVersion:1,widgetPinned:false,stickyPins:{},theme:nativeTheme.shouldUseDarkColors ? 'dark' : 'light',openStickies:[],bounds:{}};
  let preferences = structuredClone(defaults), shortcutError = '', startupError = '', startupUpdate=Promise.resolve(), tray, quitting = false, widgetSuppressed = false;
  try {if (existsSync(preferencesPath)) {
    const saved = JSON.parse(readFileSync(preferencesPath,'utf8'));
    preferences = {...defaults,...saved};
    if (saved.widgetOpacityVersion !== 1) {preferences.widgetOpacity = .9;preferences.widgetOpacityVersion = 1;}
  }} catch {}
  if (!Array.isArray(preferences.openStickies)) preferences.openStickies = [];
  preferences.bounds ||= {};preferences.stickyPins ||= {};
  if(!validActivityRetention(preferences.panActivityRetentionDays))preferences.panActivityRetentionDays=90;
  if(!validNudgeLimit(preferences.panNudgeLimit))preferences.panNudgeLimit=3;
  for(const key of ['quietHoursStart','quietHoursEnd'])if(!validClock(preferences[key]))preferences[key]=defaults[key];
  const windows = new Map();
  const testMode = !!process.env.CRUMBS_TEST_DATA,hideWindows = testMode && process.env.CRUMBS_TEST_SHOW !== '1';
  function savePreferences() {
    mkdirSync(path.dirname(preferencesPath),{recursive:true});writeFileSync(preferencesPath+'.tmp',JSON.stringify(preferences,null,2));renameSync(preferencesPath+'.tmp',preferencesPath);
  }
  function info(sender) {return windows.get(sender.id);}
  function senderRole(sender) {
    if (!sender || sender.isDestroyed()) return null;
    const url = sender.getURL().split(/[?#]/,1)[0];
    if (sender === getMain()?.webContents && url === 'crumbs://app/') return 'main';
    return url === 'crumbs://app/companion.html' ? info(sender)?.kind || null : null;
  }
  const eventRole = event=>event.senderFrame === event.sender.mainFrame ? senderRole(event.sender) : null;
  const trusted = sender=>!!senderRole(sender);
  const projectWorkspace = (data,sender)=>workspaceForRole(data,senderRole(sender),info(sender)?.noteId);
  function readWorkspace(event) {
    if (!eventRole(event)) return {error:'Unrecognized app window.'};
    const result = store.read();
    return result.error ? result : {data:projectWorkspace(result.data,event.sender)};
  }
  // Turning reminders off keeps the chosen style, so turning them back on restores it. Automated tests opt in to PAN.
  function notificationStyle() {return preferences.notificationsEnabled === false ? 'off' : ['pan','windows'].includes(preferences.notificationStyle) ? preferences.notificationStyle : testMode && process.env.CRUMBS_TEST_PAN !== '1' ? 'windows' : 'pan';}
  // Workspace and settings messages are scoped to each renderer's role.
  function ownWindows() {return [getMain(),...[...windows.values()].map(meta=>meta.window)].filter(win=>win && !win.isDestroyed());}
  // Preferences without status. PAN reads these, because the full settings include PAN's own status.
  function panSettings() {return {...preferences,notificationStyle:notificationStyle()};}
  function settings() {return {...preferences,notificationStyle:notificationStyle(),panActivityStatus:activity?.status(),appVersion:app.getVersion(),startWithWindows:preferences.startWithWindows !== false,startupAvailable:process.platform === 'win32' && app.isPackaged,startupError:startupError || preferences.startupWarning || '',shortcutError,notificationStatus:getNotificationStatus()};}
  function broadcast(data,sender) {
    for (const win of ownWindows()) {
      const contents = win.webContents;
      if (contents !== sender && trusted(contents)) contents.send('workspace:changed',{data:projectWorkspace(data,contents)});
    }
    for (const [id,meta] of windows) if (meta.kind === 'sticky' && !data.notes.some(note=>note.id === meta.noteId)) {meta.window.close(); windows.delete(id);}
  }
  function broadcastSettings() {
    tray?.setToolTip(`Crumbs — ${preferences.shortcut} for quick access`);
    const next = settings();
    for (const win of ownWindows()) {
      const role = senderRole(win.webContents);
      if (role) win.webContents.send('desktop:settings',settingsForRole(next,role));
    }
    onPanChanged();
  }
  function setPan(patch) {Object.assign(preferences,patch);savePreferences();updateTray();broadcastSettings();}
  function showMain(command) {
    const widget = locate('widget');
    if (widget) {widgetSuppressed = true;widget.window.hide();}
    const loading=loadMain(),main = getMain(); if (!main) return;
    const reveal=()=>{
      if (main.isDestroyed()) return;
      if (main.isMinimized()) main.restore();main.show();main.focus();
      if (command) {const send=()=>{if(!main.isDestroyed())main.webContents.send('desktop:command',command);};if(main.webContents.isLoadingMainFrame())main.webContents.once('did-finish-load',send);else send();}
    };
    if (loading) main.once('ready-to-show',reveal);else reveal();
  }
  function setTheme(theme) {
    if (!['light','dark'].includes(theme)) return;
    preferences.theme = theme;nativeTheme.themeSource = theme;
    getMain()?.setTitleBarOverlay({color:theme === 'dark' ? '#252622' : '#f2eee7',symbolColor:theme === 'dark' ? '#ece8de' : '#342f2a',height:56});
    savePreferences();broadcastSettings();
  }
  function locate(kind,noteId) {return [...windows.values()].find(meta=>meta.kind === kind && (kind !== 'sticky' || meta.noteId === noteId));}
  function setLayer(win,level) {
    if (win.isDestroyed() || win.isAlwaysOnTop() === level) return;
    win.setAlwaysOnTop(level,process.platform === 'win32' ? 'normal' : 'floating');
  }
  function syncWidget() {
    const main = getMain(), mainOpen = main && !main.isDestroyed() && main.isVisible() && !main.isMinimized();
    const widget = locate('widget');if(quitting)return;
    if (!widget || widget.window.isDestroyed()) return;
    if (mainOpen) {widgetSuppressed = true;widget.window.hide();return;}
    if (widgetSuppressed) {widgetSuppressed = false;widget.window.showInactive();}
    const focused = BrowserWindow.getFocusedWindow(), focusedMeta = focused && info(focused.webContents);
    const level = preferences.widgetPinned && !['sticky','quick'].includes(focusedMeta?.kind);
    setLayer(widget.window,level);
  }
  function raiseSticky(win) {const widget = locate('widget');if (widget) setLayer(widget.window,false);win.moveTop();}
  function centerQuick(win,height = win.getBounds().height) {
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    height = Math.min(Math.max(420,height),area.height-40);
    win.setBounds({width:540,height,x:Math.round(area.x+(area.width-540)/2),y:Math.round(area.y+(area.height-height)/2)});
  }
  function boundOptions(key,width,height) {
    const saved = preferences.bounds[key], display = screen.getPrimaryDisplay().workArea;
    if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return {width,height,x:display.x+display.width-width-30,y:display.y+45};
    const intersects = screen.getAllDisplays().some(({workArea:r})=>saved.x+80>r.x && saved.x<r.x+r.width-40 && saved.y+40>r.y && saved.y<r.y+r.height-40);
    return intersects ? {x:saved.x,y:saved.y,width:Math.max(280,Math.min(800,Number(saved.width)||width)),height:Math.max(220,Math.min(1000,Number(saved.height)||height))} : {width,height};
  }
  function open(kind,noteId = '',explicit = false) {
    if (!['widget','quick','sticky'].includes(kind)) throw Error('Unknown window.');
    if (kind === 'sticky' && !store.read().data?.notes.some(note=>note.id === noteId)) throw Error('Note not found.');
    if (kind === 'widget' && explicit) getMain()?.hide();
    const previous = locate(kind,noteId);
    if (previous && !previous.window.isDestroyed()) {if (kind === 'sticky') raiseSticky(previous.window);previous.window.show();previous.window.focus();if (kind === 'widget') syncWidget();return previous.window;}
    const key = kind === 'sticky' ? `sticky:${noteId}` : kind;
    const size = kind === 'widget' ? [410,610] : kind === 'sticky' ? [320,350] : [540,300];
    const options = boundOptions(key,...size);
    if (kind === 'quick') {delete options.x;delete options.y;options.width = 540;options.height = 420;}
    const win = new BrowserWindow({...options,minWidth:kind === 'quick' ? 440 : 280,minHeight:kind === 'quick' ? 220 : 240,title:kind === 'widget' ? 'Crumbs Calendar' : kind === 'sticky' ? 'Crumbs Sticky' : 'Crumbs Quick task',frame:false,transparent:false,backgroundColor:kind === 'sticky' ? '#fff1bf' : '#f2eee7',show:false,skipTaskbar:kind === 'quick',alwaysOnTop:kind === 'quick' || (kind === 'widget' && preferences.widgetPinned) || (kind === 'sticky' && !!preferences.stickyPins[noteId]),icon:path.join(root,'assets','crumbs.ico'),webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,partition:COMPANION_PARTITION}});
    if (kind === 'widget') win.setOpacity(preferences.widgetOpacity);
    const webContentsId = win.webContents.id;
    windows.set(webContentsId,{window:win,kind,noteId,key});
    if (kind === 'quick' || (kind === 'sticky' && preferences.stickyPins[noteId])) setLayer(win,true);
    win.webContents.on('will-navigate',event=>event.preventDefault());win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.once('ready-to-show',()=>{
      if (hideWindows) return;
      if (kind === 'sticky') raiseSticky(win);
      if (kind === 'widget' && getMain()?.isVisible() && !getMain().isMinimized()) {widgetSuppressed = true;return;}
      win.show();if (kind === 'widget') syncWidget();
    });
    win.on('focus',()=>{if (kind === 'sticky') raiseSticky(win);syncWidget();});
    win.on('blur',()=>{setTimeout(syncWidget,0);});
    win.on('close',()=>{
      if (kind !== 'quick') {preferences.bounds[key] = win.getBounds();if (kind === 'sticky' && !quitting) preferences.openStickies = preferences.openStickies.filter(id=>id !== noteId);savePreferences();}
      if (kind === 'widget') widgetSuppressed = false;
    });
    win.on('closed',()=>windows.delete(webContentsId));
    win.loadURL(`crumbs://app/companion.html?kind=${kind}${noteId ? `&note=${encodeURIComponent(noteId)}` : ''}`);
    if (kind === 'sticky' && !preferences.openStickies.includes(noteId)) {preferences.openStickies.push(noteId);savePreferences();}
    return win;
  }
  function newSticky() {
    const result = store.mutate(data=>{const note = {id:randomUUID(),title:'Sticky note',body:'',tags:[],quick:true};data.notes.unshift(note);return note.id;});
    return openNewSticky(result.result);
  }
  function openNewSticky(id) {
    preferences.stickyPins[id] ??= true;
    savePreferences();
    return open('sticky',id);
  }
  function toggleQuick(payload={}) {
    const quick = locate('quick');
    if (quick?.window.isVisible() && quick.window.isFocused()) {quick.window.hide();return;}
    const win = open('quick');if (!hideWindows) {win.show();win.focus();}
    centerQuick(win);
    const focus = ()=>win.webContents.send('companion:focus',{due:typeof payload?.due === 'string' ? payload.due : ''});
    if (win.webContents.isLoading()) win.webContents.once('did-finish-load',focus);else focus();
  }
  function registerShortcut(shortcut) {
    if (typeof shortcut !== 'string' || shortcut.length > 80 || !shortcut.includes('+')) return {error:'Use a shortcut such as Alt+Space or Alt+Q.'};
    const old = preferences.shortcut;
    // Electron throws for key names it cannot parse.
    let existing = false;try {existing = globalShortcut.isRegistered(shortcut);} catch {return {error:'That shortcut is not recognized. Use a shortcut such as Alt+Space or Alt+Q.'};}
    if (existing) {preferences.shortcut = shortcut;shortcutError = '';return {ok:true};}
    let registered = false;try {registered = globalShortcut.register(shortcut,toggleQuick);} catch {}
    if (!registered) return {error:'That shortcut is unavailable. Choose another, such as Alt+Q.'};
    if (old !== shortcut) try {globalShortcut.unregister(old);} catch {}
    preferences.shortcut = shortcut;shortcutError = '';return {ok:true};
  }
  ipcMain.on('desktop:bootstrap',event=>{
    const role = eventRole(event), meta = info(event.sender);
    event.returnValue = role ? {settings:settingsForRole(settings(),role),window:meta ?
      {kind:role,noteId:meta.noteId,pinned:meta.window.isAlwaysOnTop()} : {kind:'main'}} : {error:'Unrecognized window.'};
  });
  function updateStartup(enabled) {
    startupUpdate=startupUpdate.catch(()=>{}).then(async()=>{
      const result=await configureStartup(app,enabled);
      preferences.startWithWindows=enabled;startupError='';preferences.startupWarning=result.warning || '';
      if (result.method!=='none') {preferences.startupPath=process.execPath;preferences.startupVersion=STARTUP_REGISTRATION_VERSION;preferences.startupMethod=result.method;}
      savePreferences();broadcastSettings();
    });
    return startupUpdate;
  }
  ipcMain.handle('desktop:configure',async(event,patch)=>{
    const role = eventRole(event);
    if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !settingsAllowed(role,patch)) return {error:'Unrecognized request.'};
    if(patch.notificationStyle!==undefined&&!['pan','windows','off'].includes(patch.notificationStyle))return {error:'Choose PAN, Windows, or Off.',settings:settingsForRole(settings(),role)};
    if(patch.panNudgeLimit!==undefined&&!validNudgeLimit(patch.panNudgeLimit))return {error:'Choose a whole number of nudges from 1 to 60.',settings:settingsForRole(settings(),role)};
    for(const key of ['quietHoursStart','quietHoursEnd'])if(patch[key]!==undefined&&!validClock(patch[key]))return {error:'Choose a valid time for quiet hours.',settings:settingsForRole(settings(),role)};
    if(patch.panActivityRetentionDays!==undefined&&!validActivityRetention(patch.panActivityRetentionDays))return {error:'Choose a whole number of days from 1 to 3650.',settings:settingsForRole(settings(),role)};
    if (typeof patch.startWithWindows === 'boolean') {
      try {await updateStartup(patch.startWithWindows);} catch {return {error:'Windows startup could not be updated. Try again.',settings:settingsForRole(settings(),role)};}
    }
    if (patch.shortcut !== undefined) {const result = registerShortcut(patch.shortcut);if (result.error) return {...result,settings:settingsForRole(settings(),role)};}
    if (typeof patch.widgetAutoOpen === 'boolean') preferences.widgetAutoOpen = patch.widgetAutoOpen;
    if(patch.notificationVoice!==undefined){if(!['female','male','windows','off'].includes(patch.notificationVoice))return {error:'Choose a reminder voice.'};preferences.notificationVoice=patch.notificationVoice;}
    if (typeof patch.notificationsEnabled === 'boolean') preferences.notificationsEnabled = patch.notificationsEnabled;
    if(patch.notificationStyle!==undefined){preferences.notificationsEnabled=patch.notificationStyle!=='off';if(patch.notificationStyle!=='off')preferences.notificationStyle=patch.notificationStyle;}
    for(const key of ['panVisible','panBrief','panSound','quietHoursEnabled'])if(typeof patch[key]==='boolean')preferences[key]=patch[key];
    for(const key of ['panNudgeLimit','quietHoursStart','quietHoursEnd'])if(patch[key]!==undefined)preferences[key]=patch[key];
    if(patch.panPosition===null)preferences.panPosition=null;
    if (Number.isFinite(patch.notificationsSeenAt)) preferences.notificationsSeenAt=Math.max(0,Math.min(Date.now(),patch.notificationsSeenAt));
    if (Number.isFinite(patch.widgetOpacity)) {
      preferences.widgetOpacity = Math.max(.4,Math.min(1,patch.widgetOpacity));
      const widget = locate('widget');if (widget) widget.window.setOpacity(preferences.widgetOpacity);
    }
    if (typeof patch.widgetPinned === 'boolean') {preferences.widgetPinned = patch.widgetPinned;syncWidget();}
    if (typeof patch.mainPinned === 'boolean') {preferences.mainPinned = patch.mainPinned;const main = getMain();if (main) setLayer(main,patch.mainPinned);}
    if(patch.panActivityRetentionDays!==undefined)preferences.panActivityRetentionDays=patch.panActivityRetentionDays;
    savePreferences();
    if(patch.panActivityRetentionDays!==undefined)activity?.configure(preferences.panActivityRetentionDays);
    updateTray();onPreferencesChanged();broadcastSettings();return {ok:true,settings:settingsForRole(settings(),role)};
  });
  ipcMain.on('companion:edit-note',(event,{noteId,field,value,expected}={})=>{
    const meta = info(event.sender);if (eventRole(event) !== 'sticky' || meta.noteId !== noteId) {event.returnValue = {error:'Unrecognized note.'};return;}
    try {const result = store.editNote(noteId,field,value,expected,event.sender);event.returnValue = {...result,data:projectWorkspace(result.data,event.sender)};} catch(error) {event.returnValue = {error:error.message};}
  });
  ipcMain.on('companion:picker-detail',(event,request)=>{
    const authorized = ['quick','widget'].includes(eventRole(event));
    const data = authorized ? store.read().data : undefined;
    event.returnValue = data ? readPickerDetail(data,request) : null;
  });
  ipcMain.handle('desktop:action',async(event,action,payload={})=>{
    const role = eventRole(event);
    if (!actionAllowed(role,action)) return {error:'Unrecognized action for this window.'};
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {error:'Unrecognized request.'};
    try {
      const meta = info(event.sender);
      const project = data=>projectWorkspace(data,event.sender);
      if (action === 'widget') open('widget','',true);
      else if (action === 'quick') toggleQuick(payload);
      else if (action === 'new-sticky') newSticky();
      else if (action === 'open-sticky' && event.sender===getMain()?.webContents) {
        const note=store.read().data?.notes.find(item=>item.id===payload.id && item.quick);
        if (!note) throw Error('That sticky note is no longer available.');
        open('sticky',note.id);
      }
      else if (action === 'float-note') open('sticky',payload.noteId);
      else if (action === 'show-main') {
        if (role === 'main') showMain(payload);
        else if (role === 'sticky') showMain({noteId:meta.noteId});
        else if (role === 'widget') {
          const {taskId,scheduleId,reminderId,date,fromNotification,notificationKind} = payload;
          const workspace = project(store.read().data || {tasks:[],notes:[]});
          const item = fromNotification && settings().notificationStatus?.items?.find(item=>item.taskId === taskId && item.kind === notificationKind && item.date === date);
          if (item) showMain({taskId,fromNotification:true,notificationKind:item.kind,date:item.date});
          else if (workspace.tasks.some(task=>task.id === taskId)) showMain({taskId});
          else if (workspace.schedules.some(schedule=>schedule.id === scheduleId)) showMain({scheduleId,date:typeof date === 'string' ? date : undefined});
          else if (workspace.calendarReminders.some(reminder=>reminder.id === reminderId)) showMain({reminderId});
          else showMain();
        } else showMain();
      }
      else if (action === 'notification-inbox') showMain({showNotifications:true});
      else if (action === 'show-brief') {const wait=showBrief();if(wait)return {error:wait};}
      else if (action === 'hide') meta?.window.hide();
      else if (action === 'close') meta?.window.close();
      else if (action === 'quit') app.quit();
      else if(action==='preview-reminder-voice'){if(!['female','male'].includes(preferences.notificationVoice))throw Error('Choose a female or male voice first.');const result=await previewVoice(preferences.notificationVoice);return {ok:true,...result};}
      else if (action === 'test-notification' && testMode) return testNotification() ? {ok:true} : {error:getNotificationStatus()?.error || 'Notifications are unavailable.'};
      else if (action === 'capture-size' && meta?.kind === 'quick') {centerQuick(meta.window,payload.expanded ? 560 : 300);}
      else if (action === 'pin' && meta) {
        const pinned = meta.kind === 'widget' ? !preferences.widgetPinned : !meta.window.isAlwaysOnTop();
        if (meta.kind === 'widget') {preferences.widgetPinned = pinned;syncWidget();}else setLayer(meta.window,pinned);
        if (meta.kind === 'sticky') preferences.stickyPins[meta.noteId] = pinned;
        savePreferences();broadcastSettings();return {ok:true,pinned};
      }
      else if (((meta?.kind === 'quick' || meta?.kind === 'widget') && (action==='capture-note' || action==='capture-reminder')) ||
               (event.sender===getMain()?.webContents && ['capture-reminder','capture-note-reminder'].includes(action))) {
        const {when='',itemId='',body,destination} = payload;
        const capturingNote = action==='capture-note';
        const forSavedNote = action==='capture-note-reminder';
        if (typeof body!=='string' || body.length>(capturingNote ? 20000 : 2000) ||
            (capturingNote && !body.trim()) || typeof itemId!=='string') throw Error('Check the capture text.');
        if ((!capturingNote || when!=='') && !(reminderTime(when)>Date.now())) throw Error('Choose a valid future date and time.');
        if (capturingNote && !['quick','new','append'].includes(destination)) throw Error('Choose a note destination.');
        const result=store.mutate(data=>{
          let linkedId=itemId;
          if (forSavedNote && !data.notes.some(note=>note.id===itemId)) {
            throw Error('That note is no longer available.');
          }
          if (capturingNote && destination==='append') {
            const note = data.notes.find(item=>item.id===itemId);
            if (!note) throw Error('That note is no longer available. Choose another note.');
            const nextBody = note.body ? note.body+'\n\n'+body : body;
            for (const item of [...data.tasks,...(data.schedules || [])]) moveItemPassages(item,note.id,note.body,nextBody);
            note.body = nextBody;
          } else if (capturingNote) {
            linkedId=randomUUID();
            const title=body.trim().split(/\r?\n/,1)[0].slice(0,100);
            data.notes.unshift({id:linkedId,title,body,tags:[],...(destination==='quick'?{quick:true}:{})});
          } else if (itemId && ![...data.notes,...data.tasks].some(item=>item.id===itemId)) {
            throw Error('That item is no longer available. Choose another item.');
          }
          if (when) (data.reminders ||= []).push({id:randomUUID(),when,body:capturingNote?'':body,
            ...(linkedId ? {itemId:linkedId} : {})});
        },event.sender===getMain()?.webContents ? undefined : event.sender);
        return {ok:true,data:project(result.data)};
      }
      else if (action === 'toggle-task') {
        const result = store.mutate(data=>{
          const task = data.tasks.find(task=>task.id === payload.id && task.due && !task.archived);
          if (!task) throw Error('Task not found.');
          task.completed = !task.completed;
        },event.sender);
        return {...result,data:project(result.data)};
      }
      else if (action === 'create-task') {
        const result = store.mutate(data=>{
          const title = String(payload.title || '').trim().slice(0,500);if (!title) throw Error('Enter a task title.');
          const task = {id:randomUUID(),title,due:payload.due || '',...(payload.startDate ? {startDate:payload.startDate} : {}),...(payload.color ? {color:payload.color} : {}),startTime:payload.startTime || '',endTime:payload.endTime || '',allDayReminderTime:payload.allDayReminderTime || '',reminderMinutes:payload.reminderMinutes,completed:false,priority:'none',tags:parseTags(payload.tags),noteIds:[]};
          if (meta?.kind === 'quick' && payload.noteId) {
            if (!data.notes.some(note=>note.id===payload.noteId)) throw Error('That note is no longer available. Choose another note.');
            task.noteIds.push(payload.noteId);
          }
          attachScreenshots(data,task,payload.screenshots);data.tasks.push(task);return task.id;
        });
        if (meta?.kind === 'quick') meta.window.hide();
        return {ok:true,id:result.result,data:project(result.data)};
      } else if(action==='save-schedule' && meta?.kind==='widget'){
        const result=store.mutate(data=>{const item=payload.item;if(!item || item.id)throw Error('Create a new schedule here; edit existing schedules in Crumbs.');const title=String(item.title || '').trim().slice(0,500);if(!title)throw Error('Enter a schedule title.');const routine={id:randomUUID(),title,details:String(item.details || '').slice(0,20000),from:item.from,until:item.until || '',frequency:item.frequency || 'weekly',weekdays:item.weekdays,startTime:item.startTime,endTime:item.endTime,reminderMinutes:item.reminderMinutes,tags:parseTags(item.tags),noteIds:[]};(data.schedules ||= []).push(routine);return routine.id;});return {ok:true,id:result.result,data:project(result.data)};
      } else if (action === 'selection-task' && meta?.kind === 'sticky') {
        const result = store.mutate(data=>{
          const note = data.notes.find(note=>note.id === meta.noteId);if (!note || note.body !== payload.expected) throw Error('The note changed. Select the passage again.');
          const source = textAnchor(note.id,note.body,payload.start,payload.end);
          if (!source.quote.trim()) throw Error('Select some text first.');
          const task = {id:randomUUID(),title:source.quote.trim().replace(/\s+/g,' ').slice(0,500),due:'',completed:false,priority:'none',tags:[...note.tags],noteIds:[note.id],...inheritedPrivacy(note),source};data.tasks.push(task);return task.id;
        });showMain({taskId:result.result});return {ok:true,data:project(result.data)};
      }
      return {ok:true};
    } catch(error) {return {error:error.message};}
  });
  function updateTray() {
    if (!tray || tray.isDestroyed()) return;
    const style = notificationStyle();
    tray.setContextMenu(Menu.buildFromTemplate([{label:'Open Crumbs',click:()=>showMain()},{label:'Quick task',click:toggleQuick},{label:'Calendar widget',click:()=>open('widget','',true)},{label:'New sticky note',click:newSticky},...(style === 'pan' ? [{label:preferences.panVisible === false ? 'Show PAN' : 'Hide PAN',click:()=>setPan({panVisible:preferences.panVisible === false})}] : []),{type:'separator'},{label:'Quit Crumbs',click:()=>app.quit()}]));
  }
  function start() {
    if (!preferences.stickyNotesUnified) {
      const notes=store.read().data?.notes;
      if (notes) {
        const ids=new Set([...preferences.openStickies,...Object.keys(preferences.stickyPins),
          ...Object.keys(preferences.bounds).filter(key=>key.startsWith('sticky:')).map(key=>key.slice(7))]);
        if (notes.some(note=>!note.quick && ids.has(note.id))) {
          store.mutate(data=>{for (const note of data.notes) if (ids.has(note.id)) note.quick=true;});
        }
        preferences.stickyNotesUnified=true;
        savePreferences();
      }
    }
    // Migrate existing profiles once. Later launches preserve changes made in
    // Windows Task Scheduler, and refresh the path if the portable app moves.
    if (process.platform === 'win32' && app.isPackaged && !testMode) {
      const executable = process.execPath;
      if (preferences.startupPath !== executable || preferences.startupVersion !== STARTUP_REGISTRATION_VERSION) {
        // Registration runs in the background so it cannot hold up the widget.
        updateStartup(preferences.startWithWindows !== false).catch(()=>{startupError='Windows startup could not be updated. Try the startup setting again.';broadcastSettings();});
      }
    }
    tray = new Tray(path.join(root,'assets','crumbs.ico'));tray.setToolTip('Crumbs — Alt+Space for quick access');
    updateTray();
    tray.on('click',toggleQuick);tray.on('double-click',()=>showMain());
    if (!testMode) {const result = registerShortcut(preferences.shortcut);if (result.error) shortcutError = result.error;}
    app.on('before-quit',()=>{quitting = true;});
    app.on('will-quit',()=>{globalShortcut.unregisterAll();if (tray && !tray.isDestroyed()) tray.destroy();});
    const restoreCompanions=()=>{
      if (testMode && !hideWindows && process.env.CRUMBS_TEST_OPEN_QUICK === '1') toggleQuick();
      if (testMode && !process.argv.includes(STARTUP_ARGUMENT)) return;
      if (process.argv.includes(STARTUP_ARGUMENT) || preferences.widgetAutoOpen) open('widget');
      const notes = store.read().data?.notes || [];
      preferences.openStickies.filter(id=>notes.some(note=>note.id === id && note.quick)).forEach(id=>open('sticky',id));
    };
    if (process.argv.includes(STARTUP_ARGUMENT)) restoreCompanions();else getMain().once('ready-to-show',restoreCompanions);
  }
  function attachMain(win) {
    setLayer(win,!!preferences.mainPinned);
    win.on('hide',()=>{if(!quitting&&preferences.widgetAutoOpen&&!locate('widget'))open('widget');});
    for (const event of ['show','hide','minimize','restore','focus']) win.on(event,syncWidget);
    win.on('close',event=>{if (!quitting && !hideWindows) {event.preventDefault();win.hide();}});
  }
  return {trusted,eventRole,senderRole,readWorkspace,ownWindows,setPan,panSettings,broadcast,setTheme,start,attachMain,showMain,settings,broadcastSettings,
    openSticky:openNewSticky,ownsSticky:(sender,id)=>{const meta=info(sender);return meta?.kind==='sticky' && meta.noteId===id;}};
}
