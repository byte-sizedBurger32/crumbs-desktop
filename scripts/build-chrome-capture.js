import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export function buildChromeCapture() {
  const root = fileURLToPath(new URL('../',import.meta.url));
  const framework = path.join(process.env.SystemRoot || 'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319');
  const folder = path.join(root,'output','native');
  const target = path.join(folder,'Crumbs.ChromeCapture.exe');
  mkdirSync(folder,{recursive:true});
  const result = spawnSync(path.join(framework,'csc.exe'),
    ['/nologo','/target:exe','/platform:x64',`/out:${target}`,'/reference:System.Web.Extensions.dll',path.join(root,'desktop','native','ChromeCapture.cs'),
      path.join(root,'desktop','native','ChromeRegistration.cs')],
    {encoding:'utf8',windowsHide:true});
  if (result.error || result.status !== 0) throw Error(result.error?.message || result.stdout+result.stderr);
  return target;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(buildChromeCapture());
