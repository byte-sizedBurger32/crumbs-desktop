import { app, BrowserWindow, Menu, protocol, net, ipcMain, dialog, shell, nativeTheme } from 'electron';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { emptyData, validateData } from '../model.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.setName('Crumbs');
app.setAppUserModelId('local.crumbs.desktop');
if (process.env.CRUMBS_TEST_DATA) app.setPath('userData', process.env.CRUMBS_TEST_DATA);
protocol.registerSchemesAsPrivileged([{ scheme: 'crumbs', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
const locked = app.requestSingleInstanceLock();
let window;
if (!locked) app.quit();
else {
  app.on('second-instance', () => { if (window?.isMinimized()) window.restore(); window?.show(); window?.focus(); });
  app.whenReady().then(() => {
    const workspace = path.join(app.getPath('userData'), 'workspace.json');
    const allowed = new Set(['index.html','desktop.css','compact.css','app.js','model.js']);
    protocol.handle('crumbs', request => {
      const url = new URL(request.url);
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      if (url.host !== 'app' || !allowed.has(file)) return new Response('Not found', {status:404});
      return net.fetch(pathToFileURL(path.join(root,file)).toString());
    });
    const trusted = sender => sender === window?.webContents && sender.getURL().startsWith('crumbs://app/');
    ipcMain.on('app:theme', (event,theme) => { if (trusted(event.sender) && ['light','dark'].includes(theme)) nativeTheme.themeSource = theme; });
    ipcMain.handle('app:context-menu', (event,item) => {
      if (!trusted(event.sender) || !item || !['tasks','notes'].includes(item.type)) return null;
      return new Promise(resolve => {
        let action = null;
        const entries = [{label:'Open',click:() => { action = 'open'; }}];
        if (item.type === 'tasks') entries.push({label:item.completed ? 'Mark incomplete' : 'Complete task',click:() => { action = 'complete'; }});
        entries.push({type:'separator'},{label:item.type === 'tasks' ? 'Delete task' : 'Delete note',click:() => { action = 'delete'; }});
        Menu.buildFromTemplate(entries).popup({window,callback:() => resolve(action)});
      });
    });
    ipcMain.on('workspace:load', event => {
      if (!trusted(event.sender)) { event.returnValue = {error:'Unrecognized app window.'}; return; }
      try { event.returnValue = {data:existsSync(workspace) ? validateData(JSON.parse(readFileSync(workspace,'utf8'))) : emptyData()}; }
      catch { event.returnValue = {error:'Saved data could not be read. Your workspace file has not been overwritten. Restore a JSON backup to continue.'}; }
    });
    ipcMain.on('workspace:save', (event, data) => {
      if (!trusted(event.sender)) { event.returnValue = {error:'Unrecognized app window.'}; return; }
      try {
        const validated = validateData(data);
        mkdirSync(path.dirname(workspace),{recursive:true});
        writeFileSync(workspace+'.tmp',JSON.stringify(validated,null,2),'utf8');
        renameSync(workspace+'.tmp',workspace);
        event.returnValue = {ok:true};
      } catch { event.returnValue = {error:'Changes could not be saved. Export your workspace before closing Crumbs.'}; }
    });
    ipcMain.handle('workspace:export', async (event,format,contents) => {
      if (!trusted(event.sender) || !['json','md'].includes(format) || typeof contents !== 'string' || contents.length > 40*1024*1024) throw Error('Invalid export.');
      const {filePath,canceled} = await dialog.showSaveDialog(window,{title:'Export Crumbs',defaultPath:`crumbs-${new Date().toISOString().slice(0,10)}.${format}`,filters:[{name:format === 'json' ? 'Crumbs workspace' : 'Markdown',extensions:[format]}]});
      if (canceled || !filePath) return {canceled:true};
      try { writeFileSync(filePath,contents,'utf8'); return {ok:true}; } catch { return {error:'The export could not be written. Choose another folder.'}; }
    });
    ipcMain.handle('workspace:import', async event => {
      if (!trusted(event.sender)) throw Error('Unrecognized app window.');
      const result = await dialog.showOpenDialog(window,{title:'Restore Crumbs workspace',properties:['openFile'],filters:[{name:'Crumbs workspace',extensions:['json']}]});
      if (result.canceled) return {canceled:true};
      try { const text = readFileSync(result.filePaths[0],'utf8'); if (text.length > 20*1024*1024) throw Error(); return {data:validateData(JSON.parse(text))}; } catch { return {error:'Choose a valid Crumbs JSON export smaller than 20 MB.'}; }
    });
    function createWindow() {
      window = new BrowserWindow({width:1280,height:860,minWidth:740,minHeight:560,title:'Crumbs',icon:path.join(root,'assets','crumbs.ico'),backgroundColor:'#f8f5ef',show:false,webPreferences:{preload:path.join(root,'desktop','preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
      window.webContents.session.setPermissionRequestHandler((_wc,_permission,callback) => callback(false));
      window.webContents.session.setPermissionCheckHandler(() => false);
      window.webContents.on('will-navigate', event => event.preventDefault());
      window.webContents.setWindowOpenHandler(({url}) => {
        if (/^https?:\/\//.test(url)) dialog.showMessageBox(window,{type:'question',buttons:['Cancel','Open link'],defaultId:0,cancelId:0,message:'Open this link in your browser?',detail:url}).then(({response}) => { if (response === 1) shell.openExternal(url); });
        return {action:'deny'};
      });
      window.once('ready-to-show', () => { if (!process.env.CRUMBS_TEST_DATA) window.show(); });
      window.loadURL('crumbs://app/');
    }
    const command = name => window?.webContents.send('app:command',name);
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      {label:'File',submenu:[{label:'New task',accelerator:'CmdOrCtrl+N',click:() => command('new-task')},{label:'New note',accelerator:'CmdOrCtrl+Shift+N',click:() => command('new-note')},{type:'separator'},{label:'Export workspace…',click:() => command('export')},{label:'Restore workspace…',click:() => command('restore')},{type:'separator'},{label:'Show data folder',click:() => shell.openPath(app.getPath('userData'))},{type:'separator'},{role:'quit'}]},
      {label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
      {label:'View',submenu:[{label:'Find',accelerator:'CmdOrCtrl+F',click:() => command('find')},{label:'Switch theme',click:() => command('theme')},{type:'separator'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]}
    ]));
    createWindow();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
