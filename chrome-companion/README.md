# Crumbs Companion for Chrome on Windows

The compact **Crumbs Companion** popup opens beneath the Chrome toolbar icon. Open it from the toolbar to capture the current page, or select text and right-click **Save to Crumbs**. Either entry lets you save a **Task**, **Note**, or **Reminder**.

## Set up with the Windows download

Crumbs v2.1.8 includes the Windows program that connects Chrome to Crumbs. Load the extension from the release’s source archive. Keep the Windows app and the extension source folder somewhere permanent.

1. On the [v2.1.8 release page](https://github.com/byte-sizedBurger32/crumbs-desktop/releases/tag/v2.1.8), download and extract **Crumbs-v2.1.8-win-x64.zip** and **Source code (zip)**.
2. In Chrome, open `chrome://extensions` and turn on **Developer mode**. Click **Load unpacked** and select the source archive’s `chrome-companion\extension` folder. Optionally pin **Crumbs Companion** from Chrome’s Extensions menu.
3. In File Explorer, open the extracted `Crumbs-win32-x64` folder containing `Crumbs.exe`. Type `powershell` in the address bar and press Enter. Run this once to register the bundled host for your Windows account.

   ```powershell
   $hostExe = (Get-Item -LiteralPath '.\resources\Crumbs.ChromeCapture.exe' -ErrorAction Stop).FullName
   $extensionId = 'cpocohnlnikdlpjbfpafideekkmkpdmb'
   $manifest = Join-Path $env:LOCALAPPDATA 'Crumbs\chrome-host.json'
   $registration = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.crumbs.capture'
   if ((Test-Path -LiteralPath $registration) -and
       ((Get-Item -LiteralPath $registration).GetValue('') -ne $manifest)) {
       throw 'A different Crumbs host is already registered. Remove it using its setup guide first.'
   }

   New-Item -ItemType Directory -Path (Split-Path -Parent $manifest) -Force | Out-Null
   $hostConfig = @{
       name = 'com.crumbs.capture'
       description = 'Crumbs local Chrome capture'
       path = $hostExe
       type = 'stdio'
       allowed_origins = @("chrome-extension://$extensionId/")
   }
   [IO.File]::WriteAllText($manifest, ($hostConfig | ConvertTo-Json), [Text.UTF8Encoding]::new($false))
   New-Item -Path $registration -Force | Out-Null
   Set-Item -LiteralPath $registration -Value $manifest
   ```

4. Quit any running Crumbs instance, including the tray app, then launch from the same PowerShell window.

   ```powershell
   .\Crumbs.exe --chrome-capture
   ```

   Use this launch command whenever you want to capture from Chrome. Unlock your workspace if prompted.

## Try your first capture

1. Open a regular web page, highlight a sentence, then right-click and choose **Save to Crumbs**.
2. In the capture popup, choose **Note**, then select **Sticky note** under **Save note to**. Review the selection and source URL, then click **Save note**.
3. Crumbs opens the sticky note on your desktop. To find it later, open **Sticky Notes** in Crumbs. Use **Open source page** to return to the page.

For a whole-page capture, click the pinned **Crumbs Companion** icon. See [all capture options](#use-the-two-actions) for tasks, existing notes, and PAN reminders.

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

- **Capture a page.** Click the toolbar button on an HTTP or HTTPS page. Review the title and editable URL. Choose **Task** for a to-do with an optional due date, **Note** to save the page link, or **Reminder** to schedule a standalone alert. Find alerts under **Reminders** in Crumbs. PAN can deliver them after Chrome quits while Crumbs is running.
- **Capture selected text.** Highlight text, right-click, and choose **Save to Crumbs**. Choose any of the three modes in the same popup. Crumbs keeps the selection in the saved item and stores the source URL. A selection inside a frame uses the frame’s URL when available. Selections can contain up to 16 KB of text.
- **Choose where a note goes.** **New note** creates a regular note. For **Existing note**, click the field to browse recent matches, or type part of a title to narrow the dropdown. Select a result with the mouse or use the arrow keys and Enter. Saving appends the capture and its source to the selected note. **Sticky note** saves it under **Sticky Notes** and opens it on the desktop. You can reopen the same note from Crumbs after closing the floating window.
- **Open the source.** Choose **Open source page** from the captured task, note, or reminder. For highlighted text, a browser that supports text fragments can scroll to the selection if it is still on the page. An existing note shows a separate source link for each appended capture. Delivered reminders can be opened from the calendar.
- **Retry a save.** Reopen the popup on the same tab and page. If Crumbs is locked, unlock it first, then click **Retry save**. The popup uses the same request ID so Crumbs can acknowledge a previous save without creating a duplicate.

## What Chrome and Crumbs can access

The toolbar action can read the current tab's title and URL when you click it. The right-click action receives the selection and its source URL from Chrome. Chrome keeps toolbar drafts and retry IDs in extension session memory so reopening the popup restores them. Chrome clears that session when it exits, and closing a tab clears its draft. The extension has no history or site-wide access and sends only a confirmed capture to the native host. It uses no accounts, telemetry or sync.

Chrome launches a small local program called the native host. Chrome checks the ID in the registration and the host checks Chrome's origin argument. The host passes the request to Crumbs through a Windows named pipe that restricts access to the current Windows account and denies network logons. Crumbs must be running with the companion connection enabled. For **Existing note**, the unlocked workspace returns up to 25 matching note titles and their identifiers. Private and sensitive notes are excluded. Note bodies stay in Crumbs. The host uses the regular workspace store and returns the save status.

The passphrase encrypts the existing workspace data at rest, including capture content and its retry receipt. Crumbs holds the key after unlock, so it can save captures until the workspace is locked again. Chrome and the host never receive the passphrase or key. Check the full URL before saving, since text, query strings and fragments can contain sensitive information. Exported copies follow the normal Crumbs export rules.

## Remove the companion

1. In `chrome://extensions`, click **Remove** on **Crumbs Companion**.
2. Quit Crumbs. If you set up the packaged Windows app, run the following in PowerShell.

   ```powershell
   $manifest = Join-Path $env:LOCALAPPDATA 'Crumbs\chrome-host.json'
   $registration = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.crumbs.capture'
   if ((Test-Path -LiteralPath $registration) -and
       ((Get-Item -LiteralPath $registration).GetValue('') -eq $manifest)) {
       Remove-Item -LiteralPath $registration
   }
   if (Test-Path -LiteralPath $manifest) { Remove-Item -LiteralPath $manifest }
   ```

   If you built the host from source, run this from the same Crumbs source folder.

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\chrome-companion\register-host.ps1 -Remove
   ```

   This removes the per-user registration and generated host manifest. The built executable stays in `output\native` and can be deleted after Crumbs has quit. Launch Crumbs without `--chrome-capture` to leave the capture connection off. Captures already saved belong to the workspace. You can remove the isolated test directory separately if you no longer need it.
