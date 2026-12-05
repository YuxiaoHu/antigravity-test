# antigravity-test — World Timepiece & GitHub Actions Demo

A live web clock tool with persistent timezone preferences, paired with automated **GitHub Actions** CI verification and **GitHub Pages** deployment workflows.

## Features

- **Live Running Clock:** Synchronized analog SVG timepiece + tabular-numeral digital clock (`12H` / `24H`) aligned to the exact second boundary.
- **Timezone Selector Below the Clock:** Switch instantaneously across 25 major world timezones (Americas, UTC/Europe/Africa, Asia/Middle East, Oceania).
- **Seattle Default + Persistent Memory:** Defaults to **Seattle (`America/Los_Angeles`)** on first visit and remembers your chosen timezone in `localStorage` (`world_clock_selected_timezone`) so reopening the page later restores your last selected timezone automatically.

## Project Structure

- `index.html` — Semantic HTML5 clock interface and timezone `<select>` control
- `index.css` — Vanilla CSS design system (light & dark color-scheme support)
- `clock.js` — Modular ES module handling live time formatting, hand angles, and `localStorage` persistence
- `tests/clock.test.mjs` — Automated Node test suite (`node:test`) verifying Seattle default, timezone switching, and persistence
- `.github/workflows/clock-ci.yml` — Runs automated tests on every push & PR, generates a Job Summary, and uploads the `world-clock-webpage` build artifact
- `.github/workflows/deploy-pages.yml` — Deploys the static site to **GitHub Pages** on pushes to `main` (when Pages is enabled)

## Local Usage & Testing

Run automated unit and layout tests (Node.js 18+):

```bash
npm test
```

Serve locally with any static server:

```bash
python3 -m http.server 8000
```

## Hosting Live with GitHub Pages

1. *(On GitHub Free)* Make the repository **Public** under **Settings → General** (or keep it private on GitHub Pro/Team).
2. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Merge into `main` (or trigger **Deploy World Clock to GitHub Pages** manually in the **Actions** tab).
