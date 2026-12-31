# my-demo

Two separate parts. `README.md` describes the layout.

- `website/`: the public website, uploaded to Netlify by `.github/workflows/website-deploy.yml`. **Issues are about this part** unless they say otherwise.
- The GitHub repository may be private; do not add steps that need a public one.
- Everything else: the Control Tower dashboard (React 19 + Vite) and the CI, policy, agent and deployment files.

## Website

- Plain HTML and CSS with no build step. `styles.css` holds all styles.
- The header and footer are repeated in every page. Change them in all pages, including `404.html`.
- Inline scripts, inline styles and files from other sites are blocked. Put scripts in a `.js` file in `website/`.
- `tests/unit/website.test.mjs` checks links, titles and navigation on every page.

## Dashboard

- The **Website**, **Live board** and **History** tabs are real: `src/lib/github.js` reads and changes this repository through the GitHub API, and `src/lib/liveBoard.js` and `src/lib/history.js` turn the answers into what they show. Never show made-up data there. The **Demo** tab is a simulation. Browser tests must fake `api.github.com`.
- The demo's ticket rules live in `src/lib/controlTower.js`, state in `src/lib/towerState.js`, sample data in `src/data/`. Keep logic there and out of the components.
- Colours, fonts and base styles are in `src/index.css`, everything else in `src/App.css`. Amber means "needs you"; do not use it for decoration.
- Add or update a test in `tests/unit/` for every behaviour change, and in `tests/e2e/` for a new user flow.

## Always

- Run `npm run gate:local` before finishing. If something fails and you cannot fix it, say so.
- Text must meet WCAG AA contrast, and every control must work from the keyboard.

## The AI coder

`scripts/ai-coder/` changes the website when an issue or comment starts with `/ai`. It uses only OpenRouter. Its instructions are `RULES` in `run.mjs`; keep them in step with the Website section above.
