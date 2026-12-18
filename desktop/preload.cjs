const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('crumbsDesktop', {
  loadWorkspace: () => ipcRenderer.sendSync('workspace:load'),
  saveWorkspace: data => ipcRenderer.sendSync('workspace:save', data),
  exportFile: (format, contents) => ipcRenderer.invoke('workspace:export', format, contents),
  importFile: () => ipcRenderer.invoke('workspace:import'),
  setTheme: theme => ipcRenderer.send('app:theme', theme),
  contextMenu: item => ipcRenderer.invoke('app:context-menu', item),
  showDataFolder: () => ipcRenderer.invoke('app:data-folder')
});
