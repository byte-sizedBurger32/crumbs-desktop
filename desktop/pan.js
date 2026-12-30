import {BrowserWindow,ipcMain,screen} from 'electron';
import path from 'node:path';
import {GRID,PIXEL_SCALE,CELEBRATE_MS,skinFor} from '../src/pan-skins.js';
import {seasonFor,isNewYearsDay} from '../src/season.js';
import {silentLog} from './log.js';

export const PAN_SIZE={width:GRID.width*PIXEL_SCALE,height:GRID.height*PIXEL_SCALE};
export const WINDOW_SIZE={width:340,height:PAN_SIZE.height+300};
const MARGIN=24,ACK_MS=8000,RETRY_MS=60000;
const overlap=(point,area)=>Math.max(0,Math.min(point.x+PAN_SIZE.width,area.x+area.width)-Math.max(point.x,area.x))*Math.max(0,Math.min(point.y+PAN_SIZE.height,area.y+area.height)-Math.max(point.y,area.y));
/** Where PAN stands. A saved spot on a disconnected monitor falls back to the primary display's corner. */
export function panPosition(saved,displays,primary) {
  const corner={x:primary.workArea.x+primary.workArea.width-PAN_SIZE.width-MARGIN,y:primary.workArea.y+primary.workArea.height-PAN_SIZE.height};
  if(!saved||!Number.isFinite(saved.x)||!Number.isFinite(saved.y))return corner;
  const best=displays.map(display=>({area:display.workArea,size:overlap(saved,display.workArea)})).sort((a,b)=>b.size-a.size)[0];
  if(!best?.size)return corner;
  const clamp=(value,low,high)=>Math.round(Math.max(low,Math.min(Math.max(low,high),value)));
  return {x:clamp(saved.x,best.area.x,best.area.x+best.area.width-PAN_SIZE.width),y:clamp(saved.y,best.area.y,best.area.y+best.area.height-PAN_SIZE.height)};
}
/** The window is larger than PAN; the bubble opens toward whichever side has room. */
export function panLayout(position,area) {
  const bubble=WINDOW_SIZE.height-PAN_SIZE.height,above=position.y-area.y,below=area.y+area.height-position.y-PAN_SIZE.height;
  const vertical=above>=bubble||above>=below?'above':'below',horizontal=position.x+PAN_SIZE.width-WINDOW_SIZE.width>=area.x?'left':'right';
  return {vertical,horizontal,bounds:{...WINDOW_SIZE,x:horizontal==='left'?position.x+PAN_SIZE.width-WINDOW_SIZE.width:position.x,y:vertical==='above'?position.y+PAN_SIZE.height-WINDOW_SIZE.height:position.y}};
}

/** The overlay: one transparent window that never takes focus and only ever receives display-safe text. */
export function createPan({root,getSettings,savePosition,onAction,onCommand=()=>{},getMenuText=()=>'',onUnavailable=()=>{},hideWindow=false,log=silentLog,seasonNow=()=>Date.now()}) {
  let win=null,windowDisplay=null,loaded=false,failedAt=-Infinity,error='',bubble=null,pending=null,resting=false,fullScreen=false,celebrating=false,celebrateTimer,layout=null,drag=null,stopped=false,shape=[],skin='';
  const enabled=()=>getSettings().notificationStyle==='pan',wanted=()=>enabled()&&!fullScreen&&(getSettings().panVisible!==false||!!bubble);
  const available=()=>!stopped&&enabled()&&Date.now()-failedAt>=RETRY_MS;
  function state() {
    const {theme}=getSettings(),now=seasonNow();skin=skinFor(now);
    return {theme,skin,season:seasonFor(now),newYearsDay:isNewYearsDay(now)?new Date(now).getFullYear():0,pose:celebrating?'celebrate':bubble?(bubble.kind==='brief'?'brief':'nudge'):resting?'sleeping':'idle',bubble,vertical:layout?.vertical || 'above',horizontal:layout?.horizontal || 'left'};
  }
  function fail(reason) {
    if(stopped||!win&&!pending)return;
    failedAt=Date.now();error=`PAN could not be shown (${reason}). Reminders use Windows notifications until it recovers.`;
    clearTimeout(pending?.timer);pending=null;bubble=null;loaded=false;drag=null;
    const broken=win;win=null;if(broken&&!broken.isDestroyed())broken.destroy();
    onUnavailable();
  }
  function place() {
    if(!win||drag)return;
    const position=panPosition(getSettings().panPosition,screen.getAllDisplays(),screen.getPrimaryDisplay());
    const display=screen.getDisplayMatching({...position,...PAN_SIZE});windowDisplay??=display.id;
    layout={...panLayout(position,display.workArea),position};
    // Setting the size with every move keeps it stable between monitors with different scaling.
    win.setBounds(layout.bounds);applyShape();
  }
  // The window's outline is PAN's silhouette plus the bubble. Windows sends clicks anywhere else to the app behind,
  // with no switching between modes that could be left in the wrong state.
  function applyShape(){win.setShape(shape.length?shape:[{x:WINDOW_SIZE.width-1,y:WINDOW_SIZE.height-1,width:1,height:1}]);}
  function open() {
    if(win||stopped)return;
    try {
      const created=win=new BrowserWindow({...WINDOW_SIZE,title:'PAN',frame:false,transparent:true,backgroundColor:'#00000000',hasShadow:false,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,show:false,icon:path.join(root,'assets','crumbs.ico'),
        webPreferences:{preload:path.join(root,'desktop','pan-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
      loaded=false;shape=[];created.setAlwaysOnTop(true,'floating');
      const mine=reason=>{if(win===created)fail(reason);};
      created.webContents.on('will-navigate',event=>event.preventDefault());created.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      created.webContents.on('did-fail-load',(_event,_code,message)=>mine(message || 'it did not load'));
      created.webContents.on('preload-error',()=>mine('it did not load'));
      created.webContents.on('render-process-gone',(_event,details)=>{log.error('PAN window renderer stopped',{reason:details?.reason,exitCode:details?.exitCode});mine('it stopped unexpectedly');});
      created.on('unresponsive',()=>mine('it stopped responding'));
      created.on('closed',()=>mine('its window closed'));
      created.loadURL('crumbs://app/pan.html').catch(()=>{});
      place();
    }catch(failure){fail(failure.message);}
  }
  // PAN leaves by closing, never by hiding. Windows discards mouse presses on a no-focus window that was hidden
  // and shown again around another app, so a reused window keeps blinking but cannot be clicked or dragged.
  function close() {
    const old=win;win=null;windowDisplay=null;loaded=false;drag=null;layout=null;shape=[];if(old&&!old.isDestroyed())old.destroy();
  }
  function currentDisplay(){const position=panPosition(getSettings().panPosition,screen.getAllDisplays(),screen.getPrimaryDisplay());return screen.getDisplayMatching({...position,...PAN_SIZE}).id;}
  function render() {
    if(stopped)return;
    // A window moved onto another monitor (often with different scaling) stops receiving mouse presses, like one hidden
    // and shown again, so PAN starts over in a new window on the monitor where it now stands.
    if(win&&!drag&&windowDisplay!==null&&windowDisplay!==currentDisplay())close();
    if(wanted()&&!win&&available())open();
    if(!win)return;
    if(loaded){place();win.webContents.send('pan:state',state());}
    if(!loaded||hideWindow)return;
    if(wanted()||celebrating&&enabled()&&!fullScreen&&win.isVisible()){if(!win.isVisible()){win.showInactive();win.setAlwaysOnTop(true,'floating');}}
    else close();
  }
  /** Shows a bubble. `onShown` runs once the page confirms it drew it; otherwise onUnavailable runs. */
  function present(next,onShown) {
    clearTimeout(pending?.timer);bubble=next;
    pending={id:next.id,onShown,timer:setTimeout(()=>fail('it did not respond'),ACK_MS)};
    render();
  }
  function clear(){if(!bubble&&!pending)return;clearTimeout(pending?.timer);pending=null;bubble=null;render();}
  function celebrate() {
    if(!enabled())return;
    celebrating=true;clearTimeout(celebrateTimer);celebrateTimer=setTimeout(()=>{celebrating=false;render();},CELEBRATE_MS);render();
  }
  // The reminder scheduler calls this at least every 30 seconds, so the outfit also changes at midnight.
  function setResting(value){if(resting!==value||win&&skin!==skinFor(seasonNow())){resting=value;render();}}
  function setFullScreen(value){if(fullScreen!==value){fullScreen=value;render();}}
  const listen=(channel,handler)=>ipcMain.on(channel,(event,...args)=>{if(win&&!win.isDestroyed()&&event.sender===win.webContents)handler(...args);});
  listen('pan:ready',()=>{loaded=true;error='';render();});
  const acknowledge=id=>{if(pending?.id!==id||!hideWindow&&!win.isVisible())return;clearTimeout(pending.timer);const {onShown}=pending;pending=null;onShown?.();};
  listen('pan:shown',acknowledge);
  listen('pan:shape',rects=>{
    if(!Array.isArray(rects)||rects.length>200||rects.some(rect=>!rect||['x','y','width','height'].some(key=>!Number.isInteger(rect[key])||rect[key]<0||rect[key]>1000)))return;
    shape=rects.filter(rect=>rect.width&&rect.height).map(({x,y,width,height})=>({x,y,width,height}));applyShape();
  });
  // Only the bubble on screen can be answered, so a click on one that just changed does nothing.
  listen('pan:action',(id,action,value)=>{if(!bubble||id!==bubble.id||typeof action!=='string')return;acknowledge(id);onAction(id,action,value);});
  listen('pan:command',command=>{if(['open','brief','hide'].includes(command))onCommand(command);});
  // Asked for on every click, so the sentence always matches the tasks at that moment.
  ipcMain.handle('pan:menu',event=>win&&!win.isDestroyed()&&event.sender===win.webContents?getMenuText():'');
  listen('pan:drag',phase=>{
    const cursor=screen.getCursorScreenPoint();
    if(phase==='start'&&layout)drag={cursor,bounds:layout.bounds,position:layout.position};
    else if(phase==='move'&&drag)win.setBounds({...drag.bounds,x:Math.round(drag.bounds.x+cursor.x-drag.cursor.x),y:Math.round(drag.bounds.y+cursor.y-drag.cursor.y)});
    else if(phase==='end'&&drag){
      if(cursor.x===drag.cursor.x&&cursor.y===drag.cursor.y){drag=null;return;}
      const moved={x:drag.position.x+cursor.x-drag.cursor.x,y:drag.position.y+cursor.y-drag.cursor.y};drag=null;
      savePosition(panPosition(moved,screen.getAllDisplays(),screen.getPrimaryDisplay()));render();
    }
  });
  const replace=()=>render();for(const event of ['display-added','display-removed','display-metrics-changed'])screen.on(event,replace);
  function stop() {
    stopped=true;clearTimeout(celebrateTimer);clearTimeout(pending?.timer);for(const event of ['display-added','display-removed','display-metrics-changed'])screen.removeListener(event,replace);
    if(win&&!win.isDestroyed())win.destroy();win=null;
  }
  return {available,present,clear,celebrate,setResting,setFullScreen,refresh:render,stop,isFullScreen:()=>fullScreen,showing:()=>bubble?.id ?? null,error:()=>enabled()&&Date.now()-failedAt<RETRY_MS?error:'',window:()=>win};
}
