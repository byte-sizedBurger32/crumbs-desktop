# Security policy

## Supported versions

Only the latest release receives security fixes. Older versions are not patched; update to the newest release before reporting.

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability** (private vulnerability reporting). Do not open a public issue, pull request, or discussion for a security problem.

Include the Crumbs version, Windows version, steps to reproduce, and the impact you observed. Do not attach a personal `workspace.json` or other real data; use a fresh test profile.

## Scope

In scope:

- Local data handling: workspace files, backups, exports, screenshots, and attachments.
- The optional vault: passphrase handling, encryption, and unlock flow.
- Electron IPC between the main process and app windows.
- The `crumbs://` protocol handler and any file paths it can reach.

Out of scope: problems that require an attacker who already controls your Windows account, unsigned-build SmartScreen warnings, and issues in third-party dependencies that are already publicly tracked upstream.

## Response

Crumbs is a volunteer project. Reports are handled on a best-effort basis, with no guaranteed response time. Confirmed issues are fixed in a new release and credited in the release notes unless you ask otherwise.
