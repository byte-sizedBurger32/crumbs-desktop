import {app,BrowserWindow,Menu,protocol,net,ipcMain,dialog,shell} from 'electron';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {validateData} from '../model.js';
import {createStore} from './store.js';
import {createCompanions} from './companions.js';
import {createWindowsBridge} from './windows-bridge.js';
import {MAX_TRANSFER_BYTES} from '../attachments.js';
import {createReminders,registerNotificationShortcut,APP_ID,TOAST_CLSID} from './reminders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
app.setName('Crumbs');app.setAppUserModelId(APP_ID);
if(process.platform==='win32')app.setToastActivatorCLSID(TOAST_CLSID);
if (process.env.CRUMBS_TEST_DATA) app.setPath('userData',process.env.CRUMBS_TEST_DATA);
protocol.registerSchemesAsPrivileged([{scheme:'crumbs',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
let window,desktop,reminders,windows;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>desktop?.showMain());
  app.whenReady().then(()=>{
    const allowed = new Set(['index.html','workspace.css','workspace.js','model.js','calendar.js','anchors.js','notes.js','schedule.js','week-view.js','sync.js','companion.html','companion.css','companion.js','attachments.js','screenshot-ui.js','screenshots.css','time-picker.js','time-picker.css','note-images.js','note-document.js','image-markup.js','note-document.css','reminders.js','media-controls.js','media-controls.css','notification-inbox.js','notification-inbox.css','schedules.js','schedule-ui.js','schedule-ui.css']);
    protocol.handle('crumbs',request=>{
      const url = new URL(request.url),file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (url.host !== 'app' || !allowed.has(file)) return new Response('Not found',{status:404});
      return net.fetch(pathToFileURL(path.join(root,file)).toString());
    });
    const store = createStore(path.join(app.getPath('userData'),'workspace.json'),(data,sender)=>{desktop?.broadcast(data,sender);reminders?.refresh();});
    desktop = createCompanions({root,store,getMain:()=>window,onPreferencesChanged:()=>reminders?.refresh(),getNotificationStatus:()=>reminders?.status(),testNotification:()=>reminders?.test()});
    const trusted = sender=>desktop.trusted(sender);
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
      const {filePath,canceled} = await dialog.showSaveDialog(window,{title:'Export Crumbs',defaultPath:`crumbs-${new Date().toISOString().slice(0,10)}.${format}`,filters:[{name:format === 'json' ? 'Crumbs workspace' : 'Markdown',extensions:[format]}]});
      if (canceled || !filePath) return {canceled:true};
      try {writeFileSync(filePath,contents,'utf8');return {ok:true};} catch {return {error:'The export could not be written. Choose another folder.'};}
    });
    ipcMain.handle('workspace:import',async event=>{
      if (!trusted(event.sender)) throw Error('Unrecognized app window.');
      const result = await dialog.showOpenDialog(window,{title:'Restore Crumbs workspace',properties:['openFile'],filters:[{name:'Crumbs workspace',extensions:['json']}]});
      if (result.canceled) return {canceled:true};
      try {if (statSync(result.filePaths[0]).size>MAX_TRANSFER_BYTES) throw Error('This export is too large.');const text = readFileSync(result.filePaths[0],'utf8');return {data:validateData(JSON.parse(text))};} catch(error) {return {error:error.code ? 'The selected file could not be read.' : error.message || 'Choose a valid Crumbs JSON export.'};}
    });
    function createWindow() {
      window = new BrowserWindow({width:1340,height:860,minWidth:880,minHeight:600,title:'Crumbs',titleBarStyle:'hidden',titleBarOverlay:{color:'#f2eee7',symbolColor:'#342f2a',height:56},icon:path.join(root,'assets','crumbs.ico'),backgroundColor:'#f2eee7',show:false,webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      window.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));window.webContents.session.setPermissionCheckHandler(()=>false);
      window.webContents.on('will-navigate',event=>event.preventDefault());
      window.webContents.setWindowOpenHandler(({url})=>{
        if (/^https?:\/\//.test(url)) dialog.showMessageBox(window,{type:'question',buttons:['Cancel','Open link'],defaultId:0,cancelId:0,message:'Open this link in your browser?',detail:url}).then(({response})=>{if (response === 1) shell.openExternal(url);});
        return {action:'deny'};
      });
      desktop.attachMain(window);
      window.once('ready-to-show',()=>{if (!process.env.CRUMBS_TEST_DATA) window.show();});
      window.loadURL('crumbs://app/');
    }
    Menu.setApplicationMenu(null);createWindow();desktop.start();
    const registrationError=registerNotificationShortcut();
    windows=createWindowsBridge({root,onMedia:state=>{for(const win of BrowserWindow.getAllWindows())if(!win.isDestroyed())win.webContents.send('media:changed',state);}});
    reminders=createReminders({createNotification:options=>windows.createNotification(options),store,getSettings:desktop.settings,root,registrationError,openTask:(taskId,details)=>desktop.showMain(taskId ? {taskId,fromNotification:true,...details} : undefined),onStatus:()=>desktop.broadcastSettings()});
    desktop.broadcastSettings();
    app.on('activate',()=>desktop.showMain());
  });
}
