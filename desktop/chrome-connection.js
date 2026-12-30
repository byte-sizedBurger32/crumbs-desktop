import {execFile,spawn} from 'node:child_process';
import path from 'node:path';
import {captureRequest,MAX_FRAME} from './chrome-capture.js';

function hostPath(folder) {
  return path.join(folder,'Crumbs.ChromeCapture.exe');
}

export function chromeRegistration(install = false) {
  return new Promise(resolve=>{
    execFile(hostPath(process.resourcesPath),[install ? '--register-chrome' : '--check-chrome'],
      {windowsHide:true,timeout:5000,maxBuffer:4096},error=>resolve(error ? error.code : 0));
  });
}

export function startChromeCapture({root,packaged,store,log,openSticky,onFailure}) {
  const folder = packaged ? process.resourcesPath : path.join(root,'output','native');
  const broker = spawn(hostPath(folder),['--serve',String(process.pid)],
    {windowsHide:true,stdio:['pipe','pipe','ignore']});
  let stopping = false, pending = Buffer.alloc(0);
  function stop() {
    stopping = true;
    broker.kill();
  }
  function failed() {
    if (stopping) return;
    log.warn('Chrome companion connection unavailable');
    stop();
    onFailure?.();
  }
  broker.on('error',failed);
  broker.on('exit',failed);
  broker.stdin.on('error',failed);
  broker.stdout.on('data',chunk=>{
    pending = Buffer.concat([pending,chunk]);
    if (pending.length < 4) return;
    const size = pending.readUInt32LE();
    if (!size || size > MAX_FRAME || pending.length > size+4) return failed();
    if (pending.length < size+4) return;
    const reply = captureRequest(pending.subarray(4),store,Date.now(),openSticky);
    pending = Buffer.alloc(0);
    const payload = Buffer.from(JSON.stringify(typeof reply==='string' ? {status:reply} : reply));
    const frame = Buffer.alloc(4+payload.length);
    frame.writeUInt32LE(payload.length);
    payload.copy(frame,4);
    broker.stdin.write(frame);
  });
  return stop;
}
