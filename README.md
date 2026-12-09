# Resolute (web)

Yearly goal planning and daily execution. Plain HTML, CSS and JavaScript (ES modules). No build step, no dependencies, no backend.

## Run it
- Locally: `python3 -m http.server 8000` in this folder, then open http://localhost:8000 (ES modules don't load from file://).
- GitHub Pages: push the folder to a repo, then Settings > Pages > Deploy from branch > `main` / root.

## Files
- `index.html`, `css/styles.css`, `js/app.js` (UI + actions), `js/logic.js` (pure logic), `js/store.js` (localStorage)
- `share.html` read-only weekly summary for your accountability partner; the data lives in the link's fragment
- `manifest.webmanifest`, `sw.js`, `icon.svg` make it installable as an app and usable offline

## The five modules
1. Plan tab: life areas, goals with baseline/target/unit, chapters (any date range), checkpoints, forced Misogi pick, optional AI milestone ideas
2. Today tab: hour-by-hour timeline, overlapping blocks side by side, priorities, one-tap habits with future start dates, multi-step tasks ("0/3 completed")
3. Onboarding with 4 coaches + none, First 7 Days cards, first-completion celebration, evening nudges for open habits
4. Insights tab: On Track / At Risk / Off Track with a "why", stick figure that levels up per life area, habit contribution grid, SVG charts, share link
5. Daily / weekly / quarterly review flows; the Quick tab is the home-screen "widget" (progress ring, next block, one-tap habits)

## Honest limits of the web version
- No WidgetKit: install as a PWA and use the Quick tab as the nearest equivalent.
- Notifications only fire while the app is open in a tab or installed window. Reliable closed-app alerts need a push server.
- Data lives in this browser's localStorage. Use Settings > Export JSON to back up or move devices.
- The Anthropic API key is stored in the browser and called directly from it. Use a throwaway key with a spend limit, or put a proxy in front.
