export const STARTUP_ARGUMENT = '--startup';

// Only packaged Windows builds register themselves; development/test runs must
// never replace the user's startup entry with an Electron development binary.
export function configureStartup(app,enabled,{platform=process.platform,testMode=!!process.env.CRUMBS_TEST_DATA,executable=process.execPath}={}) {
  if (platform !== 'win32' || !app.isPackaged || testMode) return;
  app.setLoginItemSettings({openAtLogin:enabled,path:executable,args:[STARTUP_ARGUMENT]});
}
