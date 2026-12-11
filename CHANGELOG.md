# Changelog

All notable changes to SmashTrack. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org).

## [1.0.0] - 2026-12-12

A rebuild with a new look, fairer courts, scores for three sports, and tests for all of it. Sessions saved by 0.9 carry on as they were.

### Added

- Badminton, table tennis and squash, with their scoring rules built in: 21 capped at 30, 15 capped at 21, 11 win by 2, or any target. One game, or best of 3 or 5.
- Scores on every result, checked against the rules before they're saved. "Time ran out" is allowed for matches ended by the clock.
- A **Next match** button on each finished court, so one court can be refilled while the others play on.
- Optional skill levels from 1 to 5, to balance the sides.
- A clock for each court, as well as one for all courts, with a one-minute warning, buzzer and vibration.
- TV mode for a projector or second screen, following the main screen.
- CSV export, plus sharing and printing of standings.
- Edit or delete any result from History.
- Automatic backups before anything that clears data. The last three can be restored from **Save and share** on the Session page.
- A welcome guide on first visit, and helpful empty and error screens.
- **A new version is ready** message after an update, so the app never changes in the middle of a match.
- A light theme alongside the dark one.
- Unit tests, browser tests on a phone and a desktop, accessibility checks, and CI that deploys only when they all pass.

### Changed

- The Courtside design: courts drawn as real courts, one yellow accent, the Archivo font and Lucide icons.
- Court filling picks who plays by waiting time and games played, then mixes partners and opponents. Sit-outs never differ by more than one.
- Undo covers the last 10 changes, including competition results.
- Standings sort by any column. League ties go to head-to-head, then game difference, then points difference.
- Tie-breaks, walkovers and byes in tournaments and leagues follow clear rules.
- The page shows a layout straight away instead of a loading screen, and opens instantly from the offline copy.
- The code is split into modules and built with Vite.

### Fixed

- The same four players could be put together all evening when every court was full.
- Late arrivals and returning players could jump the queue.
- A wrong tap in a tournament or league could not be undone.
- Tournaments could get stuck after a walkover, and a player could be booked on two courts at once.
- King of the Court could lock up after its cooldown.
- Pool tables in a league could mix players from different pools.
- Unscored matches could be dropped when the next round started automatically.
- Saved data was rewritten every second while the clock ran.

## [0.9.0] - 2026-10-20

The single-file version: casual rotation, King of the Court, tournaments and leagues, with a match clock and season files. Tagged so it can be restored.

[1.0.0]: https://github.com/ketchupboi7/SmashTrack/compare/v0.9.0...v1.0.0
[0.9.0]: https://github.com/ketchupboi7/SmashTrack/releases/tag/v0.9.0
