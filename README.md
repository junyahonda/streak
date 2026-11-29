# Streak

A phone-first habit tracker for New Year’s resolutions. Add a goal, check it in once per local calendar day, and see its current and best streaks. Tap “Checked in today” again to undo a check-in, or use the trash button to delete a goal and its history after confirming. Open a goal’s calendar to browse past check-ins. A current streak can include yesterday until today is over, so it doesn't reset before you have a chance to check in.

No accounts or server-side storage. Check-ins live in this browser’s local storage and aren't synced to other devices. Clearing site data also clears your goals. The production app can be installed through Chrome and can run offline once its files have been saved.

## Run locally

Requires Node.js 22 or later.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://localhost:3000. Use `npm run dev` for a live-reloading development server.

## Deploy

The GitHub Pages workflow in `.github/workflows/deploy.yml` tests and builds the app, then publishes `dist/` on pushes to `main`. The Pages source is GitHub Actions; `public/CNAME` is copied to the build for `streak.junyahonda.com`.
