<h1 align="center">Kryptex Rig Monitor - AIO</h1>
<p align="center"><b>Every Kryptex rig you run. Live, on one screen.</b><br>Unofficial. The app is called Rig Stats.</p>

<p align="center"><a href="https://kovasmokes.github.io/kryptex-rig-monitor-aio/"><img src="docs/media/teaser.gif" width="720" alt="Rig Stats: the rigs wall spinning live, coins popping out as rigs earn, then the Magma, Night drive, Succubus, Glacier and Orbit themes"></a></p>

<p align="center"><a href="https://kovasmokes.github.io/kryptex-rig-monitor-aio/"><b>Download Rig Stats</b></a> · <a href="https://kovasmokes.github.io/kryptex-rig-monitor-aio/media/trailer.mp4">Watch the 44-second trailer</a> · <a href="../../releases/latest">Latest release</a></p>

A free, read-only wall of every rig on your Kryptex account: live temperature, power and pay, a money animation as rigs earn, nine themes, live coin prices, graphs, streaks and a Mine tab. Not made by or connected to Kryptex.

- `RigStats.exe` is the Windows app. It opens Kryptex's own sign-in page, then only reads the rig list and balance.
- `rig-stats-chrome.zip` is the extension for Chrome, Edge and Brave. Install steps are in its `README.txt`.
- `RigStats-android.apk` is the phone app for Android: a stat viewer with Rigs, Graphs, Market and Studio. Open the release page on your phone, tap it, and allow installing from your browser when Android asks.
- **iPhone, or any phone without installing anything:** in the Windows app, open Settings → **Share to phones**, turn it on and scan the QR code. Your rigs open in the phone's browser, view only. In Safari, Share → Add to Home Screen makes it open like an app.

## Updating

Delete the old version and download the new one from the [download page](https://kovasmokes.github.io/kryptex-rig-monitor-aio/).

- **Windows:** delete your old `RigStats.exe`, then download and open the new one. Your sign-in, streaks and themes stay on your PC.
- **Chrome, Edge or Brave:** delete the old `rig-stats` folder and extract the new one in the same place. Then press the reload arrow on Rig Stats in `chrome://extensions`. Don't press **Remove** there, or your streaks and themes are erased.

## Preview

These use sample rigs. The Mine tab is in the Windows app.

**Rigs**

![The Rigs tab with sample rigs shown as fans, and totals across the top](docs/images/rigs.jpg)

Every rig on your account at a glance. Each fan spins while the rig mines, and its ring and color follow the temperature. The totals across the top add up hashrate, power and pay per day. Click a rig to open its details, or use Wall display to fill a spare screen.

**Mine, before you start (Windows app)**

![The Mine tab before mining, with switches for the CPU and graphics card, the rig's look picker, and the Kryptex app status](docs/images/mine-ready.jpg)

Mine on this PC through the Kryptex app. Turn the CPU or the graphics card on or off with its switch (the same switches Kryptex has), then press Start mining. Rig Stats opens Kryptex for you if it's closed. Integrated graphics are never used and aren't listed. Pick how this rig looks on the right, and change coins, miners or overclocking in Kryptex with Show Kryptex.

**Mine, while mining (Windows app)**

![The Mine tab while mining, with hashrate, power, pay per day, each device's stats and a temperature graph](docs/images/mine.jpg)

Live figures from Kryptex while this PC mines: hashrate, power, pay per day, accepted shares and your streak, then each device's coin, hashrate, temperature, power and fan. Switch a device off here to stop it alone. Stop mining pauses Kryptex until you start again. This PC also shows on the Rigs wall, in Consistency and in Every rig.

**Money animation**

![Coins bursting out of a rig in each of the 9 themes](docs/images/money.gif)

Every 30 seconds, each running rig shows what it just earned, worked out from its own pay per day and checked against your real balance. It plays in every theme in the theme's accent color.

**Turning the money animation on or off**

![The Money animation switch in Studio](docs/images/money-studio.jpg)

In Studio, under "For all rigs", tick or untick "Money animation". It's saved with each theme.

**Succubus theme**

![The Rigs tab in the Succubus theme, with each rig drawn as a winged heart](docs/images/succubus.jpg)

The Succubus theme turns every rig into a heart. The number inside is the temperature, and the glowing outline fills up with how hard the rig is working. Hearts beat while rigs mine and go dim when they stop. Pick it in Studio, under Themes.

**The four succubus hearts**

![The Tribal, Bat, Flame and Tail hearts side by side](docs/images/succubus-hearts.jpg)

Tribal, Bat, Flame and Tail hearts. The wings beat, the flames flicker and the tail circles while the rig mines. Give every rig the same heart or mix them.

**Choosing a heart in Studio**

![The Studio tab with the Succubus theme picked and the heart styles under Rigs](docs/images/succubus-studio.jpg)

In Studio, pick Succubus under Themes, then a heart under Rigs. Leave Change on All rigs for every rig, or pick one rig to give it its own heart. The Preview shows the result straight away.

**Market**

![The Market tab with a 1-minute Bitcoin candle chart and the coin list beside it](docs/images/market.jpg)

Live coin prices. Pick a coin from the list and a time span above the chart, down to 1-minute candles. Drag the time axis to scroll, drag the price axis to stretch prices, and use the mouse wheel to zoom, just like TradingView.

**Customizing the Market chart**

![The Market tab's Customize panel, with layout, chart style and colors](docs/images/market-customize.jpg)

Open Customize on the Market tab to choose one of three layouts, candles or a line, and the chart's colors. Your choices are saved for next time.

**Graphs**

![The Graphs tab with pay per day for everyone and for each rig](docs/images/graphs.jpg)

Pay per day over time, for everyone together and for each rig. Hover a line to read any moment. Graphs start from the first time you open Rig Stats on that PC.

**Studio**

![The Studio tab with themes and rig styles](docs/images/studio.jpg)

Make Rig Stats look how you like. Pick a theme, then a style for each rig (fan, graphics card, gauge, tank and more), and turn on extras like RGB fan blades. Changes show straight away.

**RGB fan blades**

![Rig Stats with RGB fan blades in the Night drive theme](docs/images/rgb-blades.jpg)

An extra you can turn on in Studio. The blades light up and cycle through colors while a rig mines.

**Streak bar**

![The consistency board with a colorful streak bar](docs/images/streak-bar.jpg)

The consistency board counts how many days in a row each rig has mined. The longer the streak, the further the bar fills.

**Themes**

![Six of the built-in themes](docs/images/themes.jpg)

Six of the built-in themes. Choose one in Studio, or make your own from any of them.
