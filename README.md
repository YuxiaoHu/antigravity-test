# antigravity-test — World Timepiece & GitHub Actions Demo

A live web clock tool with persistent timezone preferences, paired with automated **GitHub Actions** CI verification and **GitHub Pages** deployment workflows.

## Features

- **Live Running Clock:** Synchronized analog SVG timepiece + tabular-numeral digital clock (`12H` / `24H`) aligned to the exact second boundary.
- **Timezone Selector Below the Clock:** Switch instantaneously across 25 major world timezones (Americas, UTC/Europe/Africa, Asia/Middle East, Oceania).
- **Seattle Default + Persistent Memory:** Defaults to **Seattle (`America/Los_Angeles`)** on first visit and remembers your chosen timezone in `localStorage` (`world_clock_selected_timezone`) so reopening the page later restores your last selected timezone automatically.
- **Crisp Quartz Tick Sound + Persistent Switch:** Synthesizes a clean quartz watch click via Web Audio on every second-hand tick, controlled by an on-page toggle switch whose on/muted state is persisted in `localStorage` (`world_clock_sound_enabled`).

## Project Structure

- `index.html` — Semantic HTML5 clock interface and timezone `<select>` control
- `index.css` — Vanilla CSS design system (light & dark color-scheme support)
- `clock.js` — Modular ES module handling live time formatting, hand angles, and `localStorage` persistence
- `hello.py` — Environment sanity-check Python script
- `tests/clock.test.mjs` — Automated Node test suite (`node:test`) verifying Seattle default, timezone switching, and persistence
- `.github/workflows/clock-ci.yml` — Runs automated tests on every push & PR, generates a Job Summary, and uploads the `world-clock-webpage` build artifact
- `.github/workflows/deploy-pages.yml` — Deploys the static site to **GitHub Pages** on pushes to `main`

## Local Usage & Testing

Run automated unit and layout tests (Node.js 18+):

```bash
npm test
```

Run the Python test script:

```bash
python3 hello.py
```

Serve locally with any static server:

```bash
python3 -m http.server 8000
```
