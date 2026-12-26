import {buildWindowsBridge} from './build-windows-bridge.js';
import {buildChromeCapture} from './build-chrome-capture.js';
import { packager } from '@electron/packager';
// Signing is optional: set WINDOWS_CERTIFICATE_FILE (and WINDOWS_CERTIFICATE_PASSWORD) to sign with your own certificate.
const windowsSign = process.env.WINDOWS_CERTIFICATE_FILE ? {certificateFile:process.env.WINDOWS_CERTIFICATE_FILE,certificatePassword:process.env.WINDOWS_CERTIFICATE_PASSWORD} : undefined;
const apps = await packager({dir:'.',name:'Crumbs',platform:'win32',arch:'x64',out:process.argv[2] || 'dist',overwrite:true,asar:true,prune:true,extraResource:[buildWindowsBridge(),buildChromeCapture()],icon:'assets/crumbs.ico',windowsSign,ignore:[/^\/dist(?:\/|$)/,/^\/output(?:\/|$)/,/^\/review(?:\/|$)/,/^\/test(?:\/|$)/,/^\/scripts(?:\/|$)/,/^\/server\.js$/,/^\/PAN(?:\/|$)/,/^\/STATE\.md$/,/^\/TASK_TRACKER_OVERVIEW\.md$/,/^\/(?:AGENTS|CHANGELOG|CONTRIBUTING|CODE_OF_CONDUCT)\.md$/,/^\/\.(?:github|claude)(?:\/|$)/,/^\/docs\/(?!USER_GUIDE\.md$|DATA_AND_BACKUPS\.md$|images(?:\/|$))/],win32metadata:{ProductName:'Crumbs',FileDescription:'Crumbs task tracker'}});
console.log(`Desktop app: ${apps[0]}\\Crumbs.exe${windowsSign ? ' (signed)' : ' (unsigned)'}`);
