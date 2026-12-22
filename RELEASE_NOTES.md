# Rig Stats v2.20.3
Streak days now match the green bars, and new versions install inside the app.

### Added
- Automatic updates: Rig Stats downloads the new version, replaces the old one and reopens by itself.
- In a row column on the streak board, showing each rig's current unbroken run.

### Changed
- Days on the streak board counts every lit bar shown, and a red day no longer wipes it.
- A day counts once the rig has run for 40% of it (it was 80%).
- Every bar fills to how much of the day the rig ran, in every bar style.
- The outline around today's streak bar is gone.

### Fixed
- The day count on the streak board didn't match the number of lit bars.
- A day shown as 40% could still be red and not count.
- Streak effects could dim counted days until they looked empty.
- Rigs that were online and earning weren't always counted as running.
- Updating sent people to GitHub instead of updating inside the app.
- Rigs renamed while the app was closed lost their history.
- Rig, graph and sharing windows closed when their border was clicked.
- Wall display and Y70 display drew over the Market, Studio and Mine pages.
- Graphs listed old rig names that are no longer on the account.
- A graph with a single point could draw it outside the chart.
- Graphs could repeat the same time label.
- Pool miners' power and temperature graphs waited forever for a reading they never send.
- New pool miners showed a 24-hour average of zero.
- Pool miners could be missing for up to 30 minutes after opening the app.
- The live price tag on the Market chart covered a price label.
- The phone page showed "NaN" for rigs with no temperature.

### Download
| Platform | File |
| --- | --- |
| Windows | `RigStats.exe` |
| Phones | Share to phones link, updates automatically |

*To update, delete the old version and download the new one. After this version, updates install by themselves. Settings and streaks are kept.*
