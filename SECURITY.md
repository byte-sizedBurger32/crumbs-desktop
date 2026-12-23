# Security policy

Thank you for helping keep Crumbs and its users safe.

## How to report a problem

Please report security problems privately:

1. Go to the [Crumbs repository](https://github.com/byte-sizedBurger32/crumbs-desktop) on GitHub.
2. Open the **Security** tab.
3. Choose **Report a vulnerability**.

**Please don't** report security problems in a public issue, pull request, or discussion. Others could misuse the details before a fix is ready.

In your report, include:

- Your Crumbs version and Windows version.
- The steps to make the problem happen.
- What you saw happen, and why it matters.

Don't attach your real data, such as `workspace.json` or an exported backup. Use a fresh test setup instead.

## Supported version

Only the latest release gets security fixes. Older versions are not patched. Please update to the newest release and check that the problem still happens before you report it.

## What's in scope

- How Crumbs handles your data: workspace files, backups, exports, screenshots, and attachments.
- The passphrase lock: passphrase handling, encryption, and unlocking.
- Communication between the app's background process and its windows (Electron IPC).
- The `crumbs://` link handler and any files it can reach.

## What's out of scope

- Problems that need an attacker who already controls your Windows account.
- The Windows SmartScreen warning that appears because the app is not signed.
- Problems in third-party libraries that are already publicly known and tracked there.

## What to expect

Crumbs is a volunteer project, so replies are best effort, with no guaranteed response time. Confirmed problems are fixed in a new release. You'll be credited in the release notes unless you ask not to be.
