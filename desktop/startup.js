import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {promisify} from 'node:util';

export const STARTUP_ARGUMENT = '--startup';
export const STARTUP_REGISTRATION_VERSION = 2;
const execute = promisify(execFile);

async function registerLogonTask({enabled,executable}) {
  const script=readFileSync(new URL('./startup.ps1',import.meta.url),'utf8');
  const powershell=path.join(process.env.SystemRoot || 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  await execute(powershell,['-NoLogo','-NoProfile','-NonInteractive','-WindowStyle','Hidden','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{
    windowsHide:true,timeout:20000,maxBuffer:128*1024,
    env:{...process.env,CRUMBS_STARTUP_ENABLED:enabled?'1':'0',CRUMBS_STARTUP_EXECUTABLE:executable}
  });
}

// Only packaged Windows builds register themselves; development/test runs must
// never replace the user's startup entry with an Electron development binary.
export async function configureStartup(app,enabled,{platform=process.platform,testMode=!!process.env.CRUMBS_TEST_DATA,executable=process.execPath,runTask=registerLogonTask}={}) {
  if (platform !== 'win32' || !app.isPackaged || testMode) return {method:'none'};
  try {
    await runTask({enabled,executable});
  } catch(error) {
    if (!enabled) throw error;
    app.setLoginItemSettings({openAtLogin:true,path:executable,args:[STARTUP_ARGUMENT]});
    return {method:'run',warning:'Windows could not enable faster startup. Standard startup remains enabled and may be delayed.'};
  }
  // Remove v1.9's delayed Run entry only after the logon task is ready.
  app.setLoginItemSettings({openAtLogin:false,path:executable,args:[STARTUP_ARGUMENT]});
  return {method:enabled ? 'task' : 'off'};
}
