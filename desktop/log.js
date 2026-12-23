import {appendFileSync,mkdirSync,renameSync,rmSync,statSync} from 'node:fs';
import path from 'node:path';
// A local diagnostic log for the main process. It is never sent anywhere. Callers pass what failed, never
// task titles, note text, or other workspace contents. Logging must never break the app, so nothing here throws.
export const MAX_LOG_BYTES=1024*1024,LOG_FILES=3,MAX_ENTRY_CHARS=8000;
export const logFile=(folder,index=0)=>path.join(folder,index ? `main.${index}.log` : 'main.log');
const describe=detail=>{
  if (detail === undefined) return '';
  if (detail instanceof Error) return detail.stack || `${detail.name}: ${detail.message}`;
  if (typeof detail === 'string') return detail;
  try {return JSON.stringify(detail);} catch {return String(detail);}
};
export function createLog(folder,{maxBytes=MAX_LOG_BYTES,files=LOG_FILES,now=()=>new Date()}={}) {
  // main.log becomes main.1.log, main.1.log becomes main.2.log, and the oldest copy is removed.
  function rotate() {
    rmSync(logFile(folder,files-1),{force:true});
    for (let index=files-1;index>0;index--) try {renameSync(logFile(folder,index-1),logFile(folder,index));} catch {}
  }
  function write(level,message,detail) {
    try {
      const extra=describe(detail);
      let entry=`${now().toISOString()} ${level.toUpperCase()} ${message}${extra ? ' '+extra : ''}`;
      if (entry.length>MAX_ENTRY_CHARS) entry=entry.slice(0,MAX_ENTRY_CHARS)+' [truncated]';
      entry=entry.replace(/\r?\n/g,'\n    ')+'\n';
      mkdirSync(folder,{recursive:true});
      let size=0;try {size=statSync(logFile(folder)).size;} catch {}
      if (size && size+Buffer.byteLength(entry)>maxBytes) rotate();
      appendFileSync(logFile(folder),entry,'utf8');
    } catch {}
  }
  return {folder,file:logFile(folder),info:(message,detail)=>write('info',message,detail),warn:(message,detail)=>write('warn',message,detail),error:(message,detail)=>write('error',message,detail)};
}
// Used where no log was passed in, such as unit tests.
export const silentLog={info(){},warn(){},error(){}};
// An error's kind without its message, which can contain file paths.
export const reason=error=>error?.code || error?.name || 'unknown';
