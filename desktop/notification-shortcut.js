import path from 'node:path';
import {existsSync,realpathSync} from 'node:fs';

export function ensureNotificationShortcut({file,executable,icon,appId,clsid,shell,exists=existsSync,realpath=realpathSync.native}) {
  const canonical=value=>{try{return realpath(value).toLowerCase();}catch{return path.resolve(value).toLowerCase();}};
  const present=exists(file),previous=present?shell.readShortcutLink(file):null;
  if(previous && previous.appUserModelId!==appId && canonical(previous.target)!==canonical(executable))throw Error('A different app owns the Crumbs Start Menu shortcut. It was left intact.');
  const properties={target:executable,cwd:path.dirname(executable),description:'Crumbs tasks and reminders',appUserModelId:appId,toastActivatorClsid:clsid,icon,iconIndex:0};
  if(!shell.writeShortcutLink(file,present?'update':'create',properties))throw Error('The Crumbs Start Menu shortcut could not be written.');
  const saved=shell.readShortcutLink(file);
  if(canonical(saved.target)!==canonical(executable) || saved.appUserModelId!==appId || saved.toastActivatorClsid?.toLowerCase()!==clsid.toLowerCase())throw Error('The Crumbs notification shortcut could not be verified.');
}
