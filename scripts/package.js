import {buildWindowsBridge} from './build-windows-bridge.js';
import { packager } from '@electron/packager';
const apps = await packager({dir:'.',name:'Crumbs',platform:'win32',arch:'x64',out:'dist',overwrite:true,asar:true,prune:true,extraResource:[buildWindowsBridge()],icon:'assets/crumbs.ico',ignore:[/^\/output(?:\/|$)/,/^\/review(?:\/|$)/,/^\/test(?:\/|$)/,/^\/scripts(?:\/|$)/,/^\/server\.js$/,/^\/TASK_TRACKER_OVERVIEW\.md$/],win32metadata:{ProductName:'Crumbs',FileDescription:'Crumbs task tracker'}});
console.log(`Desktop app: ${apps[0]}\\Crumbs.exe`);
