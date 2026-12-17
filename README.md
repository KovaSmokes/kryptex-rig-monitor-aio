# Rig Stats for Kryptex (unofficial)

A live, read-only view of your Kryptex rigs: temperature, power, pay per day, graphs and streaks. Not made by or connected to Kryptex.

**Download:** use the latest version from the [download page](https://kovasmokes.github.io/rig-stats/) or under [Releases](../../releases/latest).

- `RigStats.exe` is the Windows app. It opens Kryptex's own sign-in page, then only reads the rig list and balance.
- `rig-stats-chrome.zip` is the extension for Chrome, Edge and Brave. Install steps are in its `README.txt`.

## Putting out a new version

1. Replace the changed files in this repo.
2. Raise `version` in `extension/manifest.json`, for example from `2.8.0` to `2.8.1`.
3. Rewrite `RELEASE_NOTES.md`. The first line is the title and must include the new version number.

GitHub builds both downloads and publishes the release in about 5 minutes. Progress is under the **Actions** tab. Everyone's app then shows that an update is out.

## Before you upload anything

This repo is public. Never put a password, a wallet address, a Mining Username or `rig-stats-config.json` in it.
