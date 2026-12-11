<p align="center">
  <a href="https://ketchupboi7.github.io/SmashTrack/"><img src="public/og-image.png" alt="SmashTrack: everyone gets a fair go on court" width="760"></a>
</p>

<h1 align="center">SmashTrack</h1>

<p align="center">
  Run badminton, table tennis and squash sessions from one phone or laptop.<br>
  It fills the courts fairly, runs the clock, checks the scores and keeps the standings. Free, offline, no account.
</p>

<p align="center">
  <a href="https://ketchupboi7.github.io/SmashTrack/"><b>Open SmashTrack</b></a> ·
  <a href="#how-to-use-it">How to use it</a> ·
  <a href="CHANGELOG.md">What's new</a>
</p>

<p align="center">
  <a href="https://github.com/ketchupboi7/SmashTrack/actions/workflows/ci.yml"><img src="https://github.com/ketchupboi7/SmashTrack/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/ketchupboi7/SmashTrack/releases/latest"><img src="https://img.shields.io/github/v/release/ketchupboi7/SmashTrack?color=ffc93c&labelColor=12212b" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-17704f?labelColor=12212b" alt="MIT licence"></a>
</p>

---

Club nights go wrong in the same few ways: the same four people end up together all evening, someone sits out three times in a row, nobody remembers who beat whom, and the whiteboard runs out of room. SmashTrack is the person with the clipboard. Type in who turned up and tap **Fill the courts**. It keeps sit-outs even, mixes partners and opponents, and records every result as you go.

Made by Keshav for Albany Senior High School, and free for any club, school or group to use.

<table>
  <tr>
    <td width="25%"><img src="docs/images/phone-courts.png" alt="Courts on a phone: a finished match with a 21–17 score, a new match-up on court 2 and the match clock"></td>
    <td width="25%"><img src="docs/images/phone-score.png" alt="Entering a score: pick the winner, then tap the loser's points"></td>
    <td width="25%"><img src="docs/images/phone-standings.png" alt="Standings: wins, win percentage and points difference for each player"></td>
    <td width="25%"><img src="docs/images/demo.gif" alt="Filling the courts, starting the clock and saving a 21–16 result"></td>
  </tr>
</table>

<img src="docs/images/desktop-courts.png" alt="SmashTrack on a laptop: three courts, the match clock and the waiting list">

## Features

**Courts**

- **Fair rotation.** Whoever has waited longest and played least goes on next. Sit-outs never differ by more than one, and repeat partners, opponents and foursomes are avoided.
- **Even skill (optional).** Give players a skill level from 1 to 5, and the sides come out balanced.
- **Refill one court** when its match ends, without touching matches still in play.
- **Manual control.** Choose who plays next, swap any two players, pair people who must play together, or mark someone away for a bit.
- **Four play styles:** Casual (fair rotation), King of the Court (winners stay on), Tournament (knockout) and League (round robin).

**Scores and standings**

- **Badminton, table tennis and squash**, with the official scoring built in: 21 points capped at 30, 15 capped at 21, or 11 win by 2. Any other target works too.
- **Checked scores.** A score that can't happen under the chosen rules is caught before it's saved. "Time ran out" is allowed, because hall matches often end on the clock.
- **Fix anything.** Edit or delete any result, or undo the last 10 changes.
- **Standings** sortable by wins, win percentage, games, points for and against, and points difference. Ties go to win percentage, then points difference. League tables split ties by head-to-head, then game difference, then points difference.
- **Live scoreboard** with real names, keyboard shortcuts and a full-screen mode.

**Around the hall**

- **Match clock** for all courts or one per court, with a buzzer, vibration and a one-minute warning. It keeps running through a refresh.
- **TV mode** for a projector or second screen: courts, clock and who's next, following the main screen.
- **Share and export:** CSV for spreadsheets, a season file to carry on elsewhere, print or share the standings.

**Built to be trusted**

- **Works offline** once opened, and installs like an app on phones, tablets and laptops.
- **Nothing is lost.** Every change is saved as you go, and a backup is kept before anything that clears data.
- **Private.** No accounts, no tracking, no cookies. Names and results never leave the device. See the [privacy page](https://ketchupboi7.github.io/SmashTrack/privacy.html).
- **Accessible.** Keyboard and screen-reader friendly, 44px+ touch targets, light and dark themes, and reduced motion is respected.

## How to use it

1. **Open** [ketchupboi7.github.io/SmashTrack](https://ketchupboi7.github.io/SmashTrack/). To install it, use **Add to Home Screen** on a phone, or the install button in the address bar on a laptop.
2. **Add players.** On **Session**, type or paste names, one per line or separated by commas. Set the sport, the number of courts, singles or doubles, and the match length.
3. **Fill the courts.** On **Courts**, tap **Fill the courts**, then start the clock.
4. **Record results.** When a match ends, tap the side that won, then tap the loser's points, or **Save without a score**. Tap **Next match** to refill just that court.
5. **Show it to everyone.** The TV button opens TV mode for a projector. **Standings** can be shared, printed or downloaded as CSV.
6. **Finish up.** **End session** files the night's results and downloads a season file. Open that file next time to carry on, on any device.

<details>
<summary><b>Keyboard shortcuts</b></summary>

| Key       | Does                        |
| --------- | --------------------------- |
| `Space`   | Start or pause the clock    |
| `G`       | Fill free courts            |
| `U`       | Undo the last change        |
| `T`       | Open TV mode                |
| `D`       | Download the season file    |
| `1` – `6` | Go to each page             |
| `A` / `B` | Scoreboard: point to a side |
| `Z`       | Scoreboard: undo a point    |
| `X`       | Scoreboard: swap sides      |
| `F`       | Scoreboard: full screen     |

Every key can be changed on the **About** page.

</details>

<details>
<summary><b>More screens</b></summary>

<table>
  <tr>
    <td width="30%"><img src="docs/images/phone-light.png" alt="Light theme on a phone"></td>
    <td><img src="docs/images/tv.png" alt="TV mode: large court cards, the clock and the waiting list"></td>
  </tr>
</table>

</details>

## Run it on your own computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/ketchupboi7/SmashTrack.git
cd SmashTrack
npm install
npm run dev
```

Then open the address it prints. Other commands:

| Command                | What it does                                                             |
| ---------------------- | ------------------------------------------------------------------------ |
| `npm run build`        | Builds the site into `dist/`                                             |
| `npm run preview`      | Serves the build at `http://localhost:4173/SmashTrack/`, as on Pages     |
| `npm test`             | Unit tests (Vitest)                                                      |
| `npm run test:e2e`     | Browser tests on a phone and a desktop (Playwright, with axe checks)     |
| `npm run lint`         | ESLint and Prettier                                                      |
| `npm run check`        | All of the above, as CI runs it                                          |
| `npm run build:single` | Builds `dist-single/smashtrack.html`, one file that opens with no server |
| `npm run images`       | Remakes the icons and the social image in `public/`                      |
| `npm run screenshots`  | Remakes the README pictures (needs `npm run preview` running)            |

The first time you run the browser tests, install their browser with `npx playwright install chromium`.

## Deploying

Every push to `main` runs [CI](.github/workflows/ci.yml): lint, unit tests, build and browser tests. If everything passes, the build goes live on GitHub Pages. If anything fails, the live site stays as it was.

For your own copy: fork the repository, then in **Settings > Pages** set **Source** to **GitHub Actions**. The site appears at `https://<your-username>.github.io/SmashTrack/`. If the repository has a different name, change the `/SmashTrack/` paths in `public/404.html`, `vite.config.js` (for the preview server) and `playwright.config.js`. All other paths are relative.

Each build gets a new offline-copy version automatically. Someone with the app open sees **A new version is ready** and chooses when to refresh, so nothing changes in the middle of a match.

## How it's built

Plain JavaScript modules, no framework, built with [Vite](https://vite.dev). The whole app is about 42 KB of JavaScript once compressed.

```
src/
  core/         The rules, with no screen code: court filling (allocate.js), sports and
                scoring, competitions, standings, the clock, saved data and its upgrades
  ui/views/     One file per screen; each returns HTML that patch.js applies to the page
  actions.js    What every button and key does
  main.js       Start-up, drawing, the clock tick and the offline copy
  store.js      Saving to the browser, backups and the undo history
  styles/       The Courtside design: one stylesheet with tokens for both themes
  sw.js         The service worker, finished by the build with a file list and version
public/         Icons, manifest, social image, privacy and 404 pages
tests/unit/     Fair rotation, scoring for each sport, standings, upgrades from 0.9
tests/e2e/      A whole session from set-up to offline, competitions, accessibility
scripts/        Image, screenshot and single-file builders
```

Saved data stays in the browser's `localStorage`. Data saved by older versions is upgraded on first load, and an untouched copy is kept.

## Roadmap

Ideas for after 1.0. [Suggest one](https://github.com/ketchupboi7/SmashTrack/issues/new?template=feature.yml).

- Doubles pairs that rotate partners on purpose (a "mixer" mode)
- Player attendance and stats across a whole season
- Several clubs or groups on one device
- A printable court sheet for halls with no screen
- Translations

## Contributing

Bug reports and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE), © 2026 Keshav. The Archivo font and Lucide icons have their own open licences; see [NOTICE.md](NOTICE.md).
