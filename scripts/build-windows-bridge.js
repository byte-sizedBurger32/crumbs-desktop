import {spawnSync} from 'node:child_process';
import {mkdirSync,existsSync,statSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function buildWindowsBridge() {
  if(process.platform!=='win32')throw Error('The Windows bridge must be built on Windows.');
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
  const source=path.join(root,'desktop','native','WindowsBridge.cs'),folder=path.join(root,'output','native'),target=path.join(folder,'Crumbs.WindowsBridge.exe');mkdirSync(folder,{recursive:true});
  if(existsSync(target)&&statSync(target).mtimeMs>=statSync(source).mtimeMs)return target;
  const windows=process.env.SystemRoot || 'C:\\Windows',framework=path.join(windows,'Microsoft.NET','Framework64','v4.0.30319'),metadata=path.join(windows,'System32','WinMetadata');
  const speechRoot=path.join(windows,'Microsoft.NET','assembly','GAC_MSIL','System.Speech');
  const speech=readdirSync(speechRoot).map(folder=>path.join(speechRoot,folder,'System.Speech.dll')).find(existsSync);
  if(!speech)throw Error('Windows System.Speech is required to build reminder voices.');
  const references=['Windows.Media.winmd','Windows.Foundation.winmd','Windows.UI.winmd','Windows.Data.winmd'].map(file=>path.join(metadata,file)).concat(['System.Runtime.dll','System.Runtime.InteropServices.WindowsRuntime.dll','System.Web.Extensions.dll'].map(file=>path.join(framework,file)),speech);
  const result=spawnSync(path.join(framework,'csc.exe'),['/nologo','/target:exe','/platform:x64',`/out:${target}`,...references.map(file=>`/r:${file}`),source],{encoding:'utf8',windowsHide:true});
  if(result.error || result.status!==0)throw Error(result.error?.message || result.stdout+result.stderr);
  return target;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(buildWindowsBridge());
