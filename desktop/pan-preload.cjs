const {contextBridge,ipcRenderer} = require('electron');
// PAN cannot read or save the workspace; it receives finished sentences and returns button presses.
contextBridge.exposeInMainWorld('pan',{
  onState:callback=>ipcRenderer.on('pan:state',(_event,state)=>callback(state)),
  ready:()=>ipcRenderer.send('pan:ready'),
  shown:id=>ipcRenderer.send('pan:shown',id),
  shape:rects=>ipcRenderer.send('pan:shape',rects),
  action:(id,action,value)=>ipcRenderer.send('pan:action',id,action,value),
  command:command=>ipcRenderer.send('pan:command',command),
  menuText:()=>ipcRenderer.invoke('pan:menu'),
  drag:phase=>ipcRenderer.send('pan:drag',phase)
});
