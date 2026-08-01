# GitInsight — AI Powered GitHub Portfolio Analyzer

Analyze any public GitHub profile using the official GitHub REST API, render it
as a cinematic dashboard with Chart.js analytics, and optionally generate an
AI portfolio review with Google Gemini.

## Stack
- Frontend: HTML5, CSS3, vanilla JavaScript (ES6) — no frameworks
- Backend: PHP 8 (cURL against the GitHub REST API)
- Database: MySQL
- Charts: Chart.js · Icons: Font Awesome

## Setup (XAMPP / local PHP)

1. Copy the `GitInsight/` folder into your server root, e.g. `htdocs/GitInsight`.
2. Create the database:
   ```
   mysql -u root -p < database.sql
   ```
3. Edit `php/config.php`:
   - `GITHUB_TOKEN` — a personal access token from
     https://github.com/settings/tokens (no scopes required for public data).
     Without a token you're limited to 60 requests/hour from GitHub.
   - `GEMINI_API_KEY` — optional. Leave blank to use the built-in local
     fallback reviewer in `js/app.js` instead of calling Gemini.
   - `DB_HOST` / `DB_NAME` / `DB_USER` / `DB_PASS` — your MySQL credentials.
4. Visit `http://localhost/GitInsight/index.html`.

## Folder structure
```
GitInsight/
  index.html
  css/
    style.css        design tokens, layout, components
    animations.css    reveal/parallax/float keyframes
  js/
    app.js            search flow, rendering, AI review orchestration
    charts.js         Chart.js analytics
    animations.js      sticky-scroll + pointer parallax + reveal engine
  php/
    config.php         tokens & DB credentials (edit this)
    github.php         GitHub REST API proxy (profile/repos/languages/readme/commits)
    gemini.php         optional Gemini AI review endpoint
    functions.php       cURL + JSON + file-cache helpers
    database.php        PDO connection + persistence helpers
  database.sql          MySQL schema
  assets/
```

## Notes
- The GitHub token is only ever read inside `php/config.php` on the server;
  it is never sent to the browser.
- `php/cache/` (auto-created) stores short-lived JSON responses to reduce
  GitHub API calls — safe to delete at any time.
- The animation engine (sticky hero fade, pointer parallax, scroll-reveal,
  floating stat cards, ambient commit-graph canvas) is an original
  implementation; it borrows only the *technique* categories requested
  (sticky scroll, parallax, mouse movement, floating cards, scroll
  storytelling) — no layout, visuals, copy, or assets were copied from any
  reference material.
