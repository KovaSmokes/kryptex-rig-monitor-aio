RIG STATS FOR KRYPTEX (unofficial, not made by Kryptex)

WINDOWS APP: RigStats.exe
Double-click it. Windows may say "Windows protected your PC" because the app isn't signed.
Choose "Sign in" and use the Kryptex email and password. Tick "Remember me" to stay signed in.
The sign-in box closes as soon as it works, and the app has no way to open the Kryptex account:
it can only read the rig list and the balance. Settings has "Sign out of Kryptex".
This is not a safe. The sign-in is stored on that PC, so someone skilled with full control of the
PC could still dig it out. Only sign in on PCs of people you trust.
To hand out a preset copy, put a file named rig-stats-config.json next to the exe, for example:
{ "teamName": "My team", "accountView": false,
  "accounts": [ { "name": "Team rigs", "coin": "prl", "address": "krxXXXXXX" } ] }

CHROME, EDGE OR BRAVE: this folder
1. Unzip to a folder that will stay put. Open chrome://extensions (Edge: edge://extensions).
2. Turn on "Developer mode", click "Load unpacked" and choose the folder with manifest.json.
3. Sign in at kryptex.com in the same browser. The Kryptex desktop app's sign-in doesn't count.
To hand out a preset copy, edit config.js first.

STUDIO
- The Studio tab changes the whole look: themes, colors, lighting effects, rig styles, layout and
  your own background picture. Pick a rig in the preview to give just that one its own look.
- Save your own themes there, or copy a theme code to share one.

MARKET
- The Market tab shows live prices for Bitcoin and the other coins Kryptex Pool supports, in US
  dollars: charts for the past day, week, month or year, what your balance is worth, and price alerts.

STREAKS AND DAILY EARNINGS
- Kryptex has no daily history for account rigs, so Rig Stats records its own, starting today.
- It checks every minute while the app is open (or, in Chrome, while Chrome is running).
- A day is kept when the rig was running in at least 80% of that day's checks.
- Each computer keeps its own record, so two people can see different numbers. Use one computer
  that stays on, for example with "Wall display" on a TV, as the record everyone goes by.
- Earnings graphs add up Kryptex's pay estimates from the first check onward. They are not payouts.

GOOD TO KNOW
- It only reads. It never sees your password and cannot mine, change settings or move coins.
- Anyone signed in to your Kryptex account in a browser can do
  what you can do there, which may include payouts. For people who only need to look, use a
  krx Mining Username with accountView set to false. That shows rigs and streaks, not earnings.
- Temperature and power come from your Kryptex Hardware page. Movement on screen is not real fan speed.
- If Kryptex asks to check your browser, open Kryptex once and come back (in the app: sign in again).
