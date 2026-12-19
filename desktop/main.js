import {app,BrowserWindow,Menu,protocol,net,ipcMain,dialog,shell} from 'electron';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createStore} from './store.js';
import {createCompanions} from './companions.js';
import {STARTUP_ARGUMENT} from './startup.js';
import {createWindowsBridge} from './windows-bridge.js';
import {MAX_TRANSFER_BYTES} from '../attachments.js';
import {createReminders,registerNotificationShortcut,APP_ID,TOAST_CLSID} from './reminders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
app.setName('Crumbs');app.setAppUserModelId(APP_ID);
if(process.platform==='win32')app.setToastActivatorCLSID(TOAST_CLSID);
if (process.env.CRUMBS_TEST_DATA) app.setPath('userData',process.env.CRUMBS_TEST_DATA);
protocol.registerSchemesAsPrivileged([{scheme:'crumbs',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
let window,desktop,reminders,windows,unlockWindow,createMainWindow,mainLoaded=false,mainReady=false;
function loadMain() {
  if (!window) createMainWindow();
  if (!mainLoaded) {
    mainLoaded=true;window.once('ready-to-show',()=>{mainReady=true;});window.loadURL('crumbs://app/');
  }
  return !mainReady;
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',(_event,args)=>{if(args.includes(STARTUP_ARGUMENT))return;if(desktop)desktop.showMain();else if(unlockWindow){if(unlockWindow.isMinimized())unlockWindow.restore();unlockWindow.focus();}});
  app.whenReady().then(()=>{
    const allowed = new Set(['index.html','workspace.css','workspace.js','model.js','calendar.js','anchors.js','notes.js','schedule.js','week-view.js','sync.js','companion.html','companion.css','companion.js','attachments.js','screenshot-ui.js','screenshots.css','date-picker.js','date-picker.css','time-picker.js','time-picker.css','note-images.js','rich-note-editor.js','note-selection.js','note-formatting.js','note-document.js','image-markup.js','note-document.css','reminders.js','media-controls.js','media-controls.css','notification-inbox.js','notification-inbox.css','schedules.js','schedule-ui.js','schedule-ui.css','unlock.html','unlock.js','unlock.css','tag-input.js','tag-input.css','calendar-filters.js','all-day-reminder.js','task-color.js','task-color.css']);
    protocol.handle('crumbs',request=>{
      const url = new URL(request.url),file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (url.host === 'app' && file.startsWith('image/')) {
        const name = file.slice(6),bytes = store.image(name);
        return bytes ? new Response(bytes,{headers:{'Content-Type':name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}}) : new Response('Not found',{status:404});
      }
      if (url.host !== 'app' || !allowed.has(file)) return new Response('Not found',{status:404});
      return net.fetch(pathToFileURL(path.join(root,file)).toString());
    });
    const store = createStore(path.join(app.getPath('userData'),'workspace.json'),(data,sender)=>{desktop?.broadcast(data,sender);reminders?.refresh();});
    ipcMain.handle('lock:unlock',async(event,passphrase)=>{
      if (!unlockWindow || event.sender !== unlockWindow.webContents || !store.locked()) return {error:'Unrecognized window.'};
      try {await store.unlock(passphrase);} catch(error) {return {error:error.message};}
      const opened = unlockWindow;unlockWindow = null;begin();opened.destroy();return {ok:true};
    });
    if (store.locked()) openUnlockWindow();else begin();
    function openUnlockWindow() {
      unlockWindow = new BrowserWindow({width:400,height:330,resizable:false,maximizable:false,fullscreenable:false,title:'Unlock Crumbs',icon:path.join(root,'assets','crumbs.ico'),show:false,webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      Menu.setApplicationMenu(null);restrict(unlockWindow);unlockWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      const shown = unlockWindow;shown.once('ready-to-show',()=>{if (!process.env.CRUMBS_TEST_DATA) shown.show();});
      shown.on('closed',()=>{if (unlockWindow === shown) app.quit();});shown.loadURL('crumbs://app/unlock.html');
    }
    function restrict(win) {
      win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));win.webContents.session.setPermissionCheckHandler(()=>false);
      win.webContents.on('will-navigate',event=>event.preventDefault());
    }
    function begin() {
    desktop = createCompanions({root,store,getMain:()=>window,loadMain,onPreferencesChanged:()=>reminders?.refresh(),getNotificationStatus:()=>reminders?.status(),testNotification:()=>reminders?.test(),previewVoice:voice=>windows.speak(voice)});
    const trusted = sender=>desktop.trusted(sender);
    ipcMain.on('lock:enabled',event=>{event.returnValue = trusted(event.sender) && store.encrypted();});
    ipcMain.handle('lock:change',async(event,payload)=>{
      if (event.sender !== window?.webContents || !trusted(event.sender)) return {error:'Unrecognized window.'};
      try {
        const {action,current,passphrase} = payload || {};
        const result = action === 'enable' ? await store.enableLock(passphrase) : action === 'change' ? await store.changePassphrase(current,passphrase) : action === 'disable' ? await store.disableLock(current) : {error:'Unrecognized request.'};
        return {...result,enabled:store.encrypted()};
      } catch(error) {return {error:error.message,enabled:store.encrypted()};}
    });
    ipcMain.on('app:theme',(event,theme)=>{if (trusted(event.sender)) desktop.setTheme(theme);});
    ipcMain.handle('app:data-folder',event=>{if (trusted(event.sender)) return shell.openPath(app.getPath('userData'));});
    ipcMain.on('media:state',event=>{event.returnValue=trusted(event.sender) ? windows?.snapshot() || {sessions:[]} : {sessions:[]};});
    ipcMain.handle('media:control',async(event,payload)=>{if(!trusted(event.sender))return {error:'Unrecognized window.'};try{return await windows.control(payload);}catch(error){return {error:error.message};}});
    ipcMain.on('workspace:load',event=>{event.returnValue = trusted(event.sender) ? store.read() : {error:'Unrecognized app window.'};});
    ipcMain.on('workspace:save',(event,data,base)=>{
      if (event.sender !== window?.webContents || !trusted(event.sender)) {event.returnValue = {error:'Unrecognized app window.'};return;}
      try {event.returnValue = store.save(data,base,event.sender);} catch(error) {event.returnValue = {error:error.message,conflict:/another Crumbs window/.test(error.message)};}
    });
    ipcMain.handle('app:context-menu',(event,item)=>{
      if (!trusted(event.sender) || !item || !['tasks','notes','selection'].includes(item.type)) return null;
      return new Promise(resolve=>{
        let action = null;
        const entries = item.type === 'selection' ? [{label:'Create task from selection',click:()=>{action = 'create-task';}},{label:'Create schedule from selection',click:()=>{action='create-schedule';}},{type:'separator'},{role:'copy'},{role:'paste'}] : [{label:'Open',click:()=>{action = 'open';}}];
        if (item.type === 'tasks') entries.push({label:item.completed ? 'Mark incomplete' : 'Complete task',click:()=>{action = 'complete';}});
        if (item.type !== 'selection') entries.push({type:'separator'},{label:item.type === 'tasks' ? 'Delete task' : 'Delete note',click:()=>{action = 'delete';}});
        Menu.buildFromTemplate(entries).popup({window:BrowserWindow.fromWebContents(event.sender),callback:()=>resolve(action)});
      });
    });
    ipcMain.handle('workspace:export',async(event,format,contents)=>{
      if (!trusted(event.sender) || !['json','md'].includes(format) || typeof contents !== 'string' || new TextEncoder().encode(contents).byteLength>MAX_TRANSFER_BYTES) throw Error('Invalid or oversized export.');
      let exported;try {exported = store.exportText(format,contents);} catch {return {error:'The export could not be prepared.'};}
      const {filePath,canceled} = await dialog.showSaveDialog(window,{title:'Export Crumbs',defaultPath:`crumbs-${new Date().toISOString().slice(0,10)}.${format}`,filters:[{name:format === 'json' ? 'Crumbs workspace' : 'Markdown',extensions:[format]}]});
      if (canceled || !filePath) return {canceled:true};
      try {writeFileSync(filePath,exported.contents,'utf8');return {ok:true,missing:exported.missing};} catch {return {error:'The export could not be written. Choose another folder.'};}
    });
    ipcMain.handle('workspace:import',async event=>{
      if (!trusted(event.sender)) throw Error('Unrecognized app window.');
      const result = await dialog.showOpenDialog(window,{title:'Restore Crumbs workspace',properties:['openFile'],filters:[{name:'Crumbs workspace',extensions:['json']}]});
      if (result.canceled) return {canceled:true};
      try {if (statSync(result.filePaths[0]).size>MAX_TRANSFER_BYTES) throw Error('This export is too large.');const text = readFileSync(result.filePaths[0],'utf8');return {data:store.importText(text)};} catch(error) {return {error:error.code ? 'The selected file could not be read.' : error.message || 'Choose a valid Crumbs JSON export.'};}
    });
    function createWindow() {
      window = new BrowserWindow({width:1340,height:860,minWidth:880,minHeight:600,title:'Crumbs',titleBarStyle:'hidden',titleBarOverlay:{color:'#f2eee7',symbolColor:'#342f2a',height:56},icon:path.join(root,'assets','crumbs.ico'),backgroundColor:'#f2eee7',show:false,webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      restrict(window);
      window.webContents.setWindowOpenHandler(({url})=>{
        if (/^https?:\/\//.test(url)) dialog.showMessageBox(window,{type:'question',buttons:['Cancel','Open link'],defaultId:0,cancelId:0,message:'Open this link in your browser?',detail:url}).then(({response})=>{if (response === 1) shell.openExternal(url);});
        return {action:'deny'};
      });
      desktop.attachMain(window);
      window.once('ready-to-show',()=>{if (!process.env.CRUMBS_TEST_DATA && !process.argv.includes(STARTUP_ARGUMENT)) window.show();});
      if (!process.argv.includes(STARTUP_ARGUMENT)) loadMain();
    }
    createMainWindow=createWindow;
    Menu.setApplicationMenu(null);if (!process.argv.includes(STARTUP_ARGUMENT)) createWindow();desktop.start();
    const registrationError=registerNotificationShortcut();
    windows=createWindowsBridge({root,onMedia:state=>{for(const win of BrowserWindow.getAllWindows())if(!win.isDestroyed())win.webContents.send('media:changed',state);}});
    reminders=createReminders({speakReminder:voice=>(!process.env.CRUMBS_TEST_DATA||process.env.CRUMBS_TEST_VOICE==='1')?windows.speak(voice):Promise.resolve(),createNotification:options=>windows.createNotification(options),store,getSettings:desktop.settings,root,registrationError,retryRegistration:registerNotificationShortcut,openTask:(taskId,details)=>desktop.showMain(taskId ? {taskId,fromNotification:true,...details} : undefined),onStatus:()=>desktop.broadcastSettings()});
    desktop.broadcastSettings();
    app.on('activate',()=>desktop.showMain());
    }
  });
}
