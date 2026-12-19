import {app} from 'electron';
import {spawn} from 'node:child_process';
import {EventEmitter} from 'node:events';
import {existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

export function createWindowsBridge({root,onMedia=()=>{},notificationOnly=false,volumeOnly=false}) {
  let notificationBridge,volumeBridge,volumeRevision=0;
  const file=app.isPackaged ? path.join(process.resourcesPath,'Crumbs.WindowsBridge.exe') : path.join(root,'output','native','Crumbs.WindowsBridge.exe');
  const enabled=process.platform==='win32'&&existsSync(file)&&(!process.env.CRUMBS_TEST_DATA || process.env.CRUMBS_TEST_WINDOWS_BRIDGE==='1');
  let child,buffer='',sequence=0,stopped=false,polling=false,state={sessions:[],systemVolume:null},pollTimer;
  const requests=new Map(),notifications=new Map();
  function publish(next){
    if(volumeOnly){
      const volume=next.systemVolume || null,old=state.systemVolume;
      const unchanged=volume && old && volume.level===old.level && volume.muted===old.muted && volume.deviceId===old.deviceId;
      next={...next,systemVolume:volume ? {...volume,revision:unchanged?old.revision:++volumeRevision} : null};
    }else if(!notificationOnly)next={...next,systemVolume:volumeBridge?.snapshot().systemVolume || null};
    if(JSON.stringify(next)===JSON.stringify(state))return;
    state=next;onMedia(state);
  }
  function fail(message){for(const item of requests.values()){clearTimeout(item.timer);item.reject(Error(message));}requests.clear();for(const notification of notifications.values()){if(!notification.nativeShown&&!notification.nativeClosed&&!notification.nativeFailed){notification.nativeFailed=true;notification.emit('failed',null,message);}else notification.emit('close');}notifications.clear();publish({sessions:[],error:message});}
  function start(){
    if(child || stopped || !enabled)return;
    const worker=spawn(file,[],{windowsHide:true,stdio:['pipe','pipe','pipe']});child=worker;buffer='';
    worker.stdout.setEncoding('utf8');worker.stdout.on('data',data=>{
      buffer+=data;if(buffer.length>1024*1024){worker.kill();return;}
      let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end).trim();buffer=buffer.slice(end+1);if(!line)continue;
        let response;try{response=JSON.parse(line);}catch{continue;}
        if(response.kind){const notification=notifications.get(response.key);if(!notification)continue;
          if(response.kind==='notificationClick')notification.emit('click');
          if(response.kind==='notificationDismissed')notification.emit('dismissed',response);
          if(response.kind==='notificationClosed'){notification.emit('close',response);notifications.delete(response.key);}
          if(response.kind==='notificationFailed'){notification.nativeFailed=true;notification.emit('failed',null,response.error);notifications.delete(response.key);}
          continue;
        }
        const pending=requests.get(response.id);if(!pending)continue;requests.delete(response.id);clearTimeout(pending.timer);
        response.ok ? pending.resolve(response.result) : pending.reject(Error(response.error || 'Windows could not perform that action.'));
      }
    });
    worker.stderr.on('data',()=>{});
    // Each write reports its own failure; without a listener, a closed pipe would also surface as an uncaught error.
    worker.stdin.on('error',()=>{});
    worker.on('error',error=>{if(child===worker){child=null;fail(error.message);}});
    worker.on('exit',()=>{if(child===worker){child=null;fail('Windows media controls are temporarily unavailable.');}});
  }
  function request(payload){
    if(!enabled || stopped)return Promise.reject(Error('Windows integration is unavailable.'));
    start();if(!child?.stdin.writable)return Promise.reject(Error('Windows integration could not start.'));
    const id=++sequence;return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{requests.delete(id);reject(Error('Windows did not respond in time.'));child?.kill();},12000);timer.unref?.();
      requests.set(id,{resolve,reject,timer});child.stdin.write(JSON.stringify({id,...payload})+'\n',error=>{if(error){clearTimeout(timer);requests.delete(id);reject(error);}});
    });
  }
  async function poll(){if(polling || stopped || !enabled)return;polling=true;try{publish(await request({type:volumeOnly?'volume':'poll'}));}catch{publish(volumeOnly?{systemVolume:null}:{sessions:[]});}finally{polling=false;}}
  function createNotification(options){
    if(notificationBridge)return notificationBridge.createNotification(options);
    if(!enabled)return null;
    const notification=new EventEmitter(),key=randomUUID().replaceAll('-','');notifications.set(key,notification);notification.toastXml=options.toastXml;
    notification.show=()=>request({type:'notify',key,xml:options.toastXml}).then(()=>{if(!notification.nativeFailed&&!notification.nativeClosed){notification.nativeShown=true;notification.emit('show');}}).catch(error=>{if(!notification.nativeClosed&&!notification.nativeFailed){notification.nativeFailed=true;notification.emit('failed',null,error.message);}});
    notification.close=()=>{notification.nativeClosed=true;request({type:'cancel',key}).catch(()=>{}).finally(()=>{notifications.delete(key);notification.emit('close');});};
    return notification;
  }
  async function control(payload){
    if(!payload || !['play','pause','next','previous','volume'].includes(payload.action))throw Error('Invalid media action.');
    if(payload.action==='volume'){
      if(!Number.isInteger(payload.value)||payload.value<0||payload.value>100)throw Error('Choose a volume from 0 to 100.');
      if(volumeBridge){await volumeBridge.control(payload);return state;}
      if(!volumeOnly)throw Error('Windows system volume is unavailable.');
      publish(await request({type:'volume',value:payload.value}));return state;
    }
    if(volumeOnly || typeof payload.sessionId!=='string' || payload.sessionId.length>1000)throw Error('Invalid media action.');
    if(!state.sessions.some(session=>session.id===payload.sessionId))throw Error('That media session is no longer available.');
    const next=await request({type:'media',action:payload.action,sessionId:payload.sessionId});publish(next);return state;
  }
  if(!notificationOnly&&!volumeOnly){
    notificationBridge=createWindowsBridge({root,notificationOnly:true});
    volumeBridge=createWindowsBridge({root,volumeOnly:true,onMedia:()=>publish({...state})});
  }
  if(enabled&&!notificationOnly){poll();pollTimer=setInterval(poll,volumeOnly?100:1500);pollTimer.unref?.();}
  app.on('before-quit',()=>{stopped=true;clearInterval(pollTimer);child?.kill();for(const item of requests.values()){clearTimeout(item.timer);item.reject(Error('Crumbs is closing.'));}requests.clear();});
  function speak(voice){return notificationBridge?notificationBridge.speak(voice):request({type:'speak',voice});}
  async function fullScreen(){const result=notificationBridge?await notificationBridge.fullScreen():(await request({type:'fullscreen'})).fullScreen===true;return result;}
  return {snapshot:()=>state,control,createNotification,speak,fullScreen};
}
