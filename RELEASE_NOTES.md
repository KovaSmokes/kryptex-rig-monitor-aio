# Rig Stats 2.14.0: Money animation

## New
**Money animation**
- Every 30 seconds, each running rig shows what it just earned: coins burst out of it and the amount floats up, like "+0.10¢"
- It plays in every theme and every rig style, in the theme's own accent color
- Each rig counts from its own pay per day, second by second, so faster rigs show bigger amounts
- Rigs earning too little to show in 30 seconds keep adding up until there's at least 0.01¢, so you never see "+0.00¢"
- Rigs start at different moments, so they don't all go off at once
- Turn it on or off in Studio, under "For all rigs". It's on by default and saved with each theme

**Kept honest**
- Stopped rigs earn nothing, and time when the PC was asleep or Rig Stats was closed isn't counted
- Once Rig Stats has watched your real balance for 6 hours, it compares the money that actually came in with Kryptex's estimate and scales the amounts to match. Payouts are skipped, and each account gets its own correction
- The amounts are still estimates from Kryptex's pay per day. Your account balance is the exact figure

## Fixes
- **Planet rigs** now have a full ring that passes in front of the planet, like Saturn's. How hard the rig is working shows in the glow around the planet

## What each screen is for
- **Money animation:** coins burst out of a rig in each of the 9 themes, with the amount it earned in the last 30 seconds.
- **Studio, Money animation switch:** turn it on or off under "For all rigs".

Screenshots are on the [download page](https://kovasmokes.github.io/kryptex-rig-monitor-aio/) and in the README.

## How to update
Delete the old version and download the new one below.

- **Windows:** delete your old `RigStats.exe`, then download and open the new one. Your sign-in, streaks and themes stay on your PC.
- **Chrome, Edge or Brave:** delete the old `rig-stats` folder and extract the new one in the same place. Then press the reload arrow on Rig Stats in `chrome://extensions`. Don't press **Remove** there, or your streaks and themes are erased.

Windows may warn you because the app isn't signed with a paid certificate. Only download it from this page.

*Unofficial. Not made by or connected to Kryptex.*
