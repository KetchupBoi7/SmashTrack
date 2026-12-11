# Contributing

Thanks for helping make SmashTrack better. Bug reports, ideas and pull requests are all welcome.

## Reporting a bug or asking for a feature

Use the [issue forms](https://github.com/ketchupboi7/SmashTrack/issues/new/choose). For a bug, say what you tapped, what you expected and what happened instead, and which device and browser you used. A season file (from **End session**, or **Save and share** on the Session page) helps a lot, but take out any names you don't want to share first.

## Making a change

1. Fork the repository and create a branch from `main`.
2. Install and start it: `npm install`, then `npm run dev`.
3. Make your change. Rules and logic go in `src/core/`, with a unit test in `tests/unit/`. Screens go in `src/ui/views/`.
4. Run `npm run check`. It runs lint, unit tests, the build and the browser tests, the same as CI. The first time, install the test browser with `npx playwright install chromium`.
5. Open a pull request, and fill in the template.

## Ground rules

- **No tracking, accounts or servers.** SmashTrack works offline and keeps everything on the device. Changes that send data anywhere won't be merged.
- **Never lose saved data.** If you change the shape of saved data, add an upgrade step in `src/core/model.js`, and a test that loads data in the old shape.
- **Accessible by default.** Touch targets of 44px or more, labels on every control, AA contrast in both themes. The browser tests run axe on every screen.
- **Plain words.** Button labels say what happens ("Fill the courts", not "Submit"), in sentence case.
- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org): `feat: ...`, `fix: ...`, `docs: ...`, `test: ...`, `chore: ...`.

By contributing, you agree that your work is released under the [MIT licence](LICENSE).
