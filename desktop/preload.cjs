const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('crumbsDesktop', {
  unlock: passphrase => ipcRenderer.invoke('lock:unlock',passphrase),
  changeLock: payload => ipcRenderer.invoke('lock:change',payload),
  lockEnabled: () => ipcRenderer.sendSync('lock:enabled'),
  mediaState: () => ipcRenderer.sendSync('media:state'),
  controlMedia: payload => ipcRenderer.invoke('media:control',payload),
  onMediaChanged: callback => ipcRenderer.on('media:changed',(_event,state)=>callback(state)),
  loadWorkspace: () => ipcRenderer.sendSync('workspace:load'),
  saveWorkspace: (data,base,options) => ipcRenderer.sendSync('workspace:save', data,base,options),
  exportFile: (format, contents) => ipcRenderer.invoke('workspace:export', format, contents),
  importFile: () => ipcRenderer.invoke('workspace:import'),
  setTheme: theme => ipcRenderer.send('app:theme', theme),
  contextMenu: item => ipcRenderer.invoke('app:context-menu', item),
  showDataFolder: () => ipcRenderer.invoke('app:data-folder'),
  bootstrap: () => ipcRenderer.sendSync('desktop:bootstrap'),
  configure: settings => ipcRenderer.invoke('desktop:configure',settings),
  action: (action,payload) => ipcRenderer.invoke('desktop:action',action,payload),
  editNote: payload => ipcRenderer.sendSync('companion:edit-note',payload),
  onWorkspaceChanged: callback => ipcRenderer.on('workspace:changed',(_event,message)=>callback(message.data)),
  onSettingsChanged: callback => ipcRenderer.on('desktop:settings',(_event,settings)=>callback(settings)),
  onCommand: callback => ipcRenderer.on('desktop:command',(_event,command)=>callback(command)),
  onFocus: callback => ipcRenderer.on('companion:focus',(_event,payload)=>callback(payload))
});
