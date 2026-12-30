import {app,BrowserWindow,Menu,protocol,net,ipcMain,dialog,shell,session} from 'electron';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {createStore} from './store.js';
import {createActivityLog} from './pan-activity.js';
import {chromeRegistration,startChromeCapture} from './chrome-connection.js';
import {captureUrl,highlightSourceUrl} from '../src/capture-source.js';
import {isSensitive,looksSecret} from '../src/pan-privacy.js';
import {createPan} from './pan.js';
import {createPanQueue} from './pan-reminders.js';
import {createBrief} from './pan-brief.js';
import {createPatterns} from './pan-patterns.js';
import {createResolutionReminder} from './pan-resolution.js';
import {parseDay} from '../src/calendar.js';
import {appFilePath} from './app-files.js';
import {createLog} from './log.js';
import {COMPANION_PARTITION,createCompanions} from './companions.js';
import {STARTUP_ARGUMENT} from './startup.js';
import {createWindowsBridge} from './windows-bridge.js';
import {MAX_TRANSFER_BYTES} from '../src/attachments.js';
import {createReminders,registerNotificationShortcut,APP_ID,TOAST_CLSID} from './reminders.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
app.setName('Crumbs');app.setAppUserModelId(APP_ID);
if(process.platform==='win32')app.setToastActivatorCLSID(TOAST_CLSID);
if (process.env.CRUMBS_TEST_DATA) app.setPath('userData',process.env.CRUMBS_TEST_DATA);
// Local diagnostics only: what failed and why, never workspace contents. See docs/DATA_AND_BACKUPS.md.
const log=createLog(path.join(app.getPath('userData'),'logs'));
process.on('uncaughtException',error=>{
  log.error('Uncaught exception',error);
  // Electron shows this dialog and keeps running when the app has no listener of its own; keep that behaviour.
  try {dialog.showErrorBox('A JavaScript error occurred in Crumbs',`${error?.stack || error}\n\nDetails were saved to ${log.file}`);} catch {}
});
process.on('unhandledRejection',failure=>{log.error('Unhandled promise rejection',failure);console.error('Unhandled promise rejection:',failure);});
app.on('child-process-gone',(_event,details)=>log.warn('Child process stopped',{type:details.type,reason:details.reason,exitCode:details.exitCode,name:details.name,serviceName:details.serviceName}));
protocol.registerSchemesAsPrivileged([{scheme:'crumbs',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const BRIEF_DELAY_MS=10000,PATTERN_GAP_MS=15000;
let window,desktop,reminders,pan,brief,patterns,windows,unlockWindow,createMainWindow,mainLoaded=false,mainReady=false;
// A crashed Crumbs window reloads once; a second crash within 30 seconds is only logged, so a page that keeps crashing cannot loop.
const RELOAD_GAP_MS=30000,reloadedAt=new Map();let quitting=false;
app.on('before-quit',()=>{quitting=true;});
app.on('render-process-gone',(_event,contents,details)=>{
  const win=BrowserWindow.fromWebContents(contents);
  const kind=!win ? null : win===window ? 'Main' : win===unlockWindow ? 'Unlock' : desktop?.ownWindows().includes(win) ? 'Companion' : null;
  if (!kind) return; // PAN logs and replaces its own window.
  log.error(`${kind} window renderer stopped`,{reason:details.reason,exitCode:details.exitCode});
  if (quitting || details.reason==='clean-exit' || win.isDestroyed()) return;
  const now=Date.now();
  if (now-(reloadedAt.get(contents.id) || 0)<RELOAD_GAP_MS) {log.warn(`${kind} window was not reloaded again within 30 seconds`);return;}
  reloadedAt.set(contents.id,now);log.info(`${kind} window reloaded`);contents.reload();
});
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
    log.info(`Crumbs ${app.getVersion()} started`);
    // Windows startup can load the widget while the main window is still absent.
    const companionSession = session.fromPartition(COMPANION_PARTITION);
    for (const contentsSession of [session.defaultSession,companionSession]) {
      contentsSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
      contentsSession.setPermissionCheckHandler(()=>false);
    }
    const serveApp = (request,allowImages)=>{
      const url = new URL(request.url),file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (allowImages && url.host === 'app' && file.startsWith('image/')) {
        const name = file.slice(6),bytes = store.image(name);
        return bytes ? new Response(bytes,{headers:{'Content-Type':name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}}) : new Response('Not found',{status:404});
      }
      const source = url.host === 'app' ? appFilePath(root,file) : null;
      if (!source) return new Response('Not found',{status:404});
      return net.fetch(pathToFileURL(source).toString());
    };
    protocol.handle('crumbs',request=>serveApp(request,true));
    companionSession.protocol.handle('crumbs',request=>serveApp(request,false));
    const activity=createActivityLog(path.join(app.getPath('userData'),'pan-activity.json'),{onStatus:()=>desktop?.broadcastSettings()});
    let openTasks=new Set();const trackOpenTasks=data=>{openTasks=new Set((data?.tasks || []).filter(task=>!task.completed).map(task=>task.id));};
    const store = createStore(path.join(app.getPath('userData'),'workspace.json'),(data,sender)=>{desktop?.broadcast(data,sender);const finished=data.tasks.some(task=>task.completed&&openTasks.has(task.id));trackOpenTasks(data);if(finished)pan?.celebrate();reminders?.refresh();},{activity,log});
    ipcMain.handle('lock:unlock',async(event,passphrase)=>{
      if (!unlockWindow || event.sender !== unlockWindow.webContents || event.senderFrame !== event.sender.mainFrame || !store.locked()) return {error:'Unrecognized window.'};
      try {await store.unlock(passphrase);} catch(error) {return {error:error.message};}
      const opened = unlockWindow;unlockWindow = null;begin();opened.destroy();return {ok:true};
    });
    const packagedChrome = process.platform==='win32' && app.isPackaged;
    let stopCapture, pendingChromeSetup;
    function startCapture() {
      if (stopCapture || quitting) return;
      stopCapture = startChromeCapture({root,packaged:app.isPackaged,store,log,
        openSticky:id=>desktop?.openSticky(id),onFailure:()=>{stopCapture = undefined;}});
    }
    app.once('before-quit',()=>stopCapture?.());
    if (process.platform==='win32' && process.argv.includes('--chrome-capture')) startCapture();
    else if (packagedChrome && !process.env.CRUMBS_TEST_DATA) {
      chromeRegistration().then(code=>{if (code===0) startCapture();});
    }
    async function setupChrome() {
      const {response} = await dialog.showMessageBox(window,{
        type:'question',title:'Set up Chrome capture',message:'Allow Crumbs Companion to connect to this app?',
        detail:'Crumbs will register the bundled helper for your Windows account. The extension can send captures and list eligible note titles while your workspace is unlocked.',
        buttons:['Cancel','Set up Chrome capture'],defaultId:0,cancelId:0
      });
      if (response!==1 || quitting) return {canceled:true};
      const code = await chromeRegistration(true);
      if (code===2) return {error:'A different Chrome capture registration exists. Remove it using its setup guide, then try again.'};
      if (code===3) return {error:'Crumbs found an unexpected helper path or manifest. Check your Crumbs installation before trying again.'};
      if (code!==0) return {error:'Chrome capture setup could not finish. Check that Crumbs is fully extracted and try again.'};
      startCapture();
      return {ok:true};
    }
    if (store.locked()) openUnlockWindow();else begin();
    function openUnlockWindow() {
      unlockWindow = new BrowserWindow({width:400,height:330,resizable:false,maximizable:false,fullscreenable:false,title:'Unlock Crumbs',icon:path.join(root,'assets','crumbs.ico'),show:false,webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      Menu.setApplicationMenu(null);restrict(unlockWindow);unlockWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      const shown = unlockWindow;shown.once('ready-to-show',()=>{if (!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_SHOW==='1') shown.show();});
      shown.on('closed',()=>{if (unlockWindow === shown) app.quit();});shown.loadURL('crumbs://app/unlock.html');
    }
    function restrict(win) {
      win.webContents.on('will-navigate',event=>event.preventDefault());
      win.webContents.on('context-menu',(_event,params)=>{
        if(!params.isEditable)return;
        const entries=params.dictionarySuggestions.map(word=>({label:word,click:()=>win.webContents.replaceMisspelling(word)}));
        if(params.misspelledWord&&!entries.length)entries.push({label:'No spelling suggestions',enabled:false});
        if(params.misspelledWord)entries.push({label:'Add to dictionary',click:()=>win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord)});
        if(entries.length)entries.push({type:'separator'});
        entries.push({role:'cut'},{role:'copy'},{role:'paste'},{type:'separator'},{role:'selectAll'});
        Menu.buildFromTemplate(entries).popup({window:win});
      });
    }
    function begin() {
    desktop = createCompanions({root,store,getMain:()=>window,loadMain,activity,onPreferencesChanged:()=>reminders?.refresh(),onPanChanged:()=>pan?.refresh(),showBrief:()=>brief?.reopen() ?? '',getNotificationStatus:()=>reminders?.status(),testNotification:()=>reminders?.test(),previewVoice:voice=>windows.speak(voice)});
    activity.configure(desktop.settings().panActivityRetentionDays);
    const activityTimer=setInterval(()=>activity.maintain(),3600000);activityTimer.unref();
    app.on('before-quit',()=>clearInterval(activityTimer));
    const mainOnly = event=>desktop.eventRole(event) === 'main';
    const mediaAllowed = event=>['main','widget'].includes(desktop.eventRole(event));
    let pendingImport;
    ipcMain.on('lock:enabled',event=>{event.returnValue = mainOnly(event) && store.encrypted();});
    ipcMain.handle('lock:change',async(event,payload)=>{
      if (!mainOnly(event)) return {error:'Unrecognized window.'};
      try {
        const {action,current,passphrase} = payload || {};
        const result = action === 'enable' ? await store.enableLock(passphrase) : action === 'change' ? await store.changePassphrase(current,passphrase) : action === 'disable' ? await store.disableLock(current) : {error:'Unrecognized request.'};
        return {...result,enabled:store.encrypted()};
      } catch(error) {return {error:error.message,enabled:store.encrypted()};}
    });
    ipcMain.on('app:theme',(event,theme)=>{if (mainOnly(event) && ['light','dark'].includes(theme)) desktop.setTheme(theme);});
    ipcMain.handle('chrome:setup',event=>{
      if (!mainOnly(event) || !packagedChrome) return {error:'Chrome setup is available from the packaged Windows app.'};
      pendingChromeSetup ??= setupChrome().finally(()=>{pendingChromeSetup = undefined;});
      return pendingChromeSetup;
    });
    ipcMain.handle('app:data-folder',event=>{if (mainOnly(event)) return shell.openPath(app.getPath('userData'));});
    ipcMain.on('media:state',event=>{event.returnValue=mediaAllowed(event) ? windows?.snapshot() || {sessions:[]} : {sessions:[]};});
    ipcMain.handle('capture:open-source',async(event,id,index)=>{
      if (typeof id !== 'string' || !desktop.eventRole(event)) return;
      const main = mainOnly(event);
      if (!main && !desktop?.ownsSticky(event.sender,id)) return;
      const {data} = store.read();
      const item = data?.tasks.find(task=>task.id===id) || data?.notes.find(note=>note.id===id) || data?.reminders?.find(reminder=>reminder.id===id);
      const source = index===undefined ? item : Number.isSafeInteger(index) && index>=0 ? item?.captureSources?.[index] : null;
      if (!captureUrl(source?.sourceUrl)) return;
      const field = data.tasks.includes(item) ? 'details' : 'body';
      const originalText = field==='details' || item.plainText || data.reminders?.includes(item) ? item[field] : '';
      const excerpt = source.sourceHighlight ?? (index===undefined && originalText!==source.sourceUrl ? originalText : '');
      const highlight = !item.private && !isSensitive(item,field) && !looksSecret(excerpt);
      await shell.openExternal(highlight ? highlightSourceUrl(source.sourceUrl,excerpt) : source.sourceUrl);
    });
    ipcMain.handle('media:control',async(event,payload)=>{if(!mediaAllowed(event))return {error:'Unrecognized window.'};try{return await windows.control(payload);}catch(error){return {error:error.message};}});
    ipcMain.on('workspace:load',event=>{event.returnValue = desktop.readWorkspace(event);});
    ipcMain.on('workspace:save',(event,data,base,options)=>{
      if (!mainOnly(event)) {event.returnValue = {error:'Unrecognized app window.'};return;}
      try {
        if (options?.restoring === true) {
          if (!pendingImport) throw Error('Choose a JSON backup before restoring the workspace.');
          event.returnValue = store.save(pendingImport,null,event.sender,{restoring:true});
          pendingImport = undefined;
        } else event.returnValue = store.save(data,base,event.sender);
      } catch(error) {event.returnValue = {error:error.message,conflict:/another Crumbs window/.test(error.message)};}
    });
    ipcMain.handle('app:context-menu',(event,item)=>{
      if (!mainOnly(event) || !item || !['tasks','notes','selection'].includes(item.type)) return null;
      return new Promise(resolve=>{
        let action = null;
        const entries = item.type === 'selection' ? [{label:'Create task from selection',click:()=>{action = 'create-task';}},{label:'Create schedule from selection',click:()=>{action='create-schedule';}},{type:'separator'},{role:'copy'},{role:'paste'}] : [{label:'Open',click:()=>{action = 'open';}}];
        if (item.type === 'tasks') entries.push({label:item.completed ? 'Mark incomplete' : 'Complete task',click:()=>{action = 'complete';}});
        if (item.type !== 'selection') entries.push({type:'separator'},{label:item.type === 'tasks' ? 'Delete task' : 'Delete note',click:()=>{action = 'delete';}});
        Menu.buildFromTemplate(entries).popup({window:BrowserWindow.fromWebContents(event.sender),callback:()=>resolve(action)});
      });
    });
    ipcMain.handle('workspace:export',async(event,format,contents)=>{
      if (!mainOnly(event) || !['json','md'].includes(format) || typeof contents !== 'string' || new TextEncoder().encode(contents).byteLength>MAX_TRANSFER_BYTES) throw Error('Invalid or oversized export.');
      let exported;try {exported = store.exportText(format,contents);} catch {return {error:'The export could not be prepared.'};}
      const {filePath,canceled} = await dialog.showSaveDialog(window,{title:'Export Crumbs',defaultPath:`crumbs-${new Date().toISOString().slice(0,10)}.${format}`,filters:[{name:format === 'json' ? 'Crumbs workspace' : 'Markdown',extensions:[format]}]});
      if (canceled || !filePath) return {canceled:true};
      try {writeFileSync(filePath,exported.contents,'utf8');return {ok:true,missing:exported.missing};} catch {return {error:'The export could not be written. Choose another folder.'};}
    });
    ipcMain.handle('workspace:import',async event=>{
      if (!mainOnly(event)) throw Error('Unrecognized app window.');
      pendingImport = undefined;
      const result = await dialog.showOpenDialog(window,{title:'Restore Crumbs workspace',properties:['openFile'],filters:[{name:'Crumbs workspace',extensions:['json']}]});
      if (result.canceled) return {canceled:true};
      try {if (statSync(result.filePaths[0]).size>MAX_TRANSFER_BYTES) throw Error('This export is too large.');const text = readFileSync(result.filePaths[0],'utf8');pendingImport = store.importText(text);return {data:pendingImport};} catch(error) {return {error:error.code ? 'The selected file could not be read.' : error.message || 'Choose a valid Crumbs JSON export.'};}
    });
    function createWindow() {
      window = new BrowserWindow({width:1340,height:860,minWidth:880,minHeight:600,title:'Crumbs',titleBarStyle:'hidden',titleBarOverlay:{color:'#f2eee7',symbolColor:'#342f2a',height:56},icon:path.join(root,'assets','crumbs.ico'),backgroundColor:'#f2eee7',show:false,webPreferences:{additionalArguments:packagedChrome ? ['--crumbs-chrome-setup'] : [],preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      restrict(window);
      window.webContents.setWindowOpenHandler(({url})=>{
        if (/^https?:\/\//.test(url)) dialog.showMessageBox(window,{type:'question',buttons:['Cancel','Open link'],defaultId:0,cancelId:0,message:'Open this link in your browser?',detail:url}).then(({response})=>{if (response === 1) shell.openExternal(url);});
        return {action:'deny'};
      });
      desktop.attachMain(window);
      window.once('ready-to-show',()=>{if ((!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_SHOW==='1') && !process.argv.includes(STARTUP_ARGUMENT)) window.show();});
      if (!process.argv.includes(STARTUP_ARGUMENT)) loadMain();
    }
    createMainWindow=createWindow;
    Menu.setApplicationMenu(null);if (!process.argv.includes(STARTUP_ARGUMENT)) createWindow();desktop.start();
    const registrationError=registerNotificationShortcut();
    windows=createWindowsBridge({root,onMedia:state=>{for(const win of desktop.ownWindows())if(['main','widget'].includes(desktop.senderRole(win.webContents)))win.webContents.send('media:changed',state);}});
    trackOpenTasks(store.read().data);
    const queue=createPanQueue(path.join(app.getPath('userData'),'pan-reminders.json'));
    let fullScreenChecked=false;
    const resolutionDate=process.env.CRUMBS_TEST_DATA && process.env.CRUMBS_TEST_RESOLUTION_DATE;
    const previewDate=resolutionDate ? parseDay(resolutionDate) : null;
    pan=createPan({root,getSettings:desktop.panSettings,savePosition:panPosition=>desktop.setPan({panPosition}),hideWindow:!!process.env.CRUMBS_TEST_DATA&&process.env.CRUMBS_TEST_SHOW!=='1',log,
      ...(previewDate ? {seasonNow:()=>previewDate.getTime()} : {}),
      onAction:(id,action,value)=>{if(!brief.handle(id,action)&&!patterns.handle(id,action)&&!resolution?.handle(id,action))reminders?.handlePan(id,action,value);},onCommand:command=>command==='open'?desktop.showMain():command==='brief'?brief.reopen():desktop.setPan({panVisible:false}),getMenuText:()=>brief.greeting(),onUnavailable:()=>setImmediate(()=>reminders?.refresh())});
    app.on('before-quit',()=>pan.stop());
    const resolution=createResolutionReminder({
      pan,openNote:noteId=>desktop.showMain({noteId}),refresh:()=>reminders?.refresh(),canShow:()=>fullScreenChecked,
      readLastDay:year=>desktop.panSettings().panResolutionDays?.[year],
      saveDay:day=>desktop.setPan({panResolutionDays:{...desktop.panSettings().panResolutionDays,[day.slice(0,4)]:day}}),
      ...(previewDate ? {now:()=>previewDate} : {})
    });
    brief=createBrief({store,activity,pan,getSettings:desktop.panSettings,saveDay:panBriefDay=>{try{desktop.setPan({panBriefDay});}catch{}},openList:()=>desktop.showMain({showBrief:true}),onClose:()=>{if(patternGap)patterns.settle();},refresh:()=>reminders?.refresh()});
    // Automated tests choose both delays themselves, so neither can interrupt unrelated ones.
    const automated=!!process.env.CRUMBS_TEST_DATA&&process.env.CRUMBS_TEST_SHOW!=='1',briefDelay=automated?Number(process.env.CRUMBS_TEST_BRIEF_MS || 0):BRIEF_DELAY_MS,patternGap=automated?Number(process.env.CRUMBS_TEST_PATTERN_MS || 0):PATTERN_GAP_MS;
    patterns=createPatterns({file:path.join(app.getPath('userData'),'pan-patterns.json'),store,activity,pan,gap:patternGap,openTask:(taskId,panAction)=>desktop.showMain({taskId,fromNotification:true,panAction}),refresh:()=>reminders?.refresh()});
    app.on('before-quit',()=>patterns.stop());
    // An unknown answer counts as "not full screen": a visible reminder is better than a lost one.
    let checking=false;
    const checkFullScreen=async()=>{
      if(desktop.panSettings().notificationStyle!=='pan'){fullScreenChecked=false;return;}
      if(checking)return;
      checking=true;
      try{
        const full=process.env.CRUMBS_TEST_DATA&&process.env.CRUMBS_TEST_FULLSCREEN!==undefined?process.env.CRUMBS_TEST_FULLSCREEN==='1':await windows.fullScreen().catch(()=>false);
        const needsRefresh=!fullScreenChecked||full!==pan.isFullScreen();
        fullScreenChecked=true;
        if(full!==pan.isFullScreen())pan.setFullScreen(full);
        if(needsRefresh)reminders?.refresh();
      }finally{checking=false;}
    };
    const fullScreenTimer=setInterval(checkFullScreen,process.env.CRUMBS_TEST_DATA?200:4000);fullScreenTimer.unref();app.on('before-quit',()=>clearInterval(fullScreenTimer));
    reminders=createReminders({activity,pan,queue,brief,patterns,resolution,completeTask:id=>store.mutate(data=>{const task=data.tasks.find(task=>task.id===id);if(!task)throw Error('That task is no longer in Crumbs.');task.completed=true;}),speakReminder:voice=>(!process.env.CRUMBS_TEST_DATA||process.env.CRUMBS_TEST_VOICE==='1'||process.env.CRUMBS_TEST_SHOW==='1')?windows.speak(voice):Promise.resolve(),createNotification:options=>windows.createNotification(options),store,getSettings:desktop.settings,root,registrationError,retryRegistration:registerNotificationShortcut,openTask:(taskId,details)=>desktop.showMain(taskId ? {taskId,fromNotification:true,...details} : details?.showNotifications ? details : undefined),onStatus:()=>desktop.broadcastSettings()});
    desktop.broadcastSettings();checkFullScreen();
    if(process.env.CRUMBS_TEST_DATA&&process.env.CRUMBS_TEST_NEW_DAY==='1'){desktop.setPan({panBriefDay:''});patterns.newDay();}
    if(briefDelay)setTimeout(()=>brief.launch(),briefDelay).unref();
    if(patternGap)patterns.settle(briefDelay+patternGap);
    app.on('activate',()=>desktop.showMain());
    }
  });
}
