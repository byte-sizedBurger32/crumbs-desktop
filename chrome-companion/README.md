# Crumbs Chrome Companion for Windows

The local prototype adds two Chrome actions. Use the toolbar button to create a Crumbs task with a page reminder. Select text on a web page and right-click **Save to Crumbs** to create a plain-text note. Each action opens a preview for confirmation.

## Set up an isolated test

1. Open PowerShell in the Crumbs source folder. Install the project's Node.js dependencies with `npm.cmd ci` if they are missing. The `npm.cmd` launcher works in PowerShell when script execution is disabled.
2. Register the native host for your Windows account. This builds the host with the Windows .NET Framework compiler and writes the per-user Chrome registration. Quit any running prototype before rebuilding.

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\chrome-companion\register-host.ps1
   ```

3. Start the source app with a fresh workspace directory and the capture connection enabled.

   ```powershell
   $env:CRUMBS_TEST_DATA = Join-Path $env:LOCALAPPDATA ("CrumbsChromeTest-" + [guid]::NewGuid())
   $env:CRUMBS_TEST_SHOW = '1'
   $env:CRUMBS_TEST_PAN = '1'
   New-Item -ItemType Directory -Path $env:CRUMBS_TEST_DATA | Out-Null
   npm.cmd start -- --chrome-capture
   ```

   Keep this directory if you want to reuse the test workspace. Quit any other Crumbs instance if it prevents the test app from opening. Use PAN as the reminder style in Crumbs settings.
4. In Chrome open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and select `chrome-companion\extension`. Its ID should be `cpocohnlnikdlpjbfpafideekkmkpdmb`. Pin **Crumbs Companion** from Chrome's Extensions menu if desired.

The public `key` in the extension manifest makes the unpacked ID stable even if the source folder moves. There is no signing private key in the project. If you move the repository, remove the registration from its old location first and register from the new location. Use an extension folder and host executable you trust. In Developer mode, someone who can replace the files can load modified code under the same ID.

## Use the two actions

- **Remind me about this page.** Open an HTTP or HTTPS page and click the Crumbs toolbar button. Check the title and the entire source URL. Edit the URL if you want to remove a query string or fragment. Pick a future date and time on this PC and click **Save reminder**. In Crumbs, the task's **Open source page** button opens the stored URL in your default browser. PAN can show the reminder after Chrome quits while Crumbs is running. Crumbs' reminder settings still apply.
- **Clip selected text.** Select text on an HTTP or HTTPS page, right-click, and choose **Save to Crumbs**. Review the selection and the source URL. A selection inside a frame uses that frame's URL when available. Edit the URL and click **Save note**. The note shows the selection as plain text and lists the source separately. Clips can contain up to 16 KB of text.
- **Retry a save.** Keep the preview open if Crumbs could have saved the capture before the connection dropped. **Retry save** resends the same request ID, so the same workspace can acknowledge it without saving another item, even after a Crumbs restart. Closing the preview discards its in-memory request. Starting a new capture creates a new request ID.
- **If the workspace is locked**, unlock it in Crumbs and retry in the open preview. To test this, set a passphrase in the test workspace and relaunch Crumbs so it opens on the unlock screen.

## What Chrome and Crumbs can access

The toolbar action can read the current tab's title and URL when you click it. The right-click action receives the selection and its source URL from Chrome. Preview and retry data live in memory. The extension has no history or site-wide access and sends only a confirmed capture to the native host. It uses no accounts, telemetry or sync.

Chrome launches a small local program called the native host. Chrome checks the ID in the registration and the host checks Chrome's origin argument. The host passes the request to Crumbs through a Windows named pipe, which restricts access to the current Windows account and denies network logons. Crumbs must be running with the companion connection enabled. It validates the request, saves through the regular workspace store, and sends back a status. The extension receives no workspace contents. This design trusts programs already running under your Windows account and opens no network listener.

The passphrase encrypts the existing workspace data at rest, including capture content and its retry receipt. Crumbs holds the key after unlock, so it can save captures until the workspace is locked again. Chrome and the host never receive the passphrase or key. Check the full URL before saving, since text, query strings and fragments can contain sensitive information. Exported copies follow the normal Crumbs export rules.

## Remove the companion

1. In `chrome://extensions`, click **Remove** on **Crumbs Companion**.
2. Quit the prototype. Run this from the same Crumbs source folder.

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\chrome-companion\register-host.ps1 -Remove
   ```

   This removes the per-user registration and generated host manifest. The built executable stays in `output\native` and can be deleted after Crumbs has quit. Launch Crumbs without `--chrome-capture` to leave the capture connection off. Captures already saved belong to the workspace. You can remove the isolated test directory separately if you no longer need it.
