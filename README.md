# 旅行账本 · Trip planner + ledger

A small phone-first web app for one family trip: day-by-day itinerary, hotels, transport tickets, a street map, and a shared-expense ledger that shows every amount in EUR/CHF and RMB.

Live site: https://ruoyaoyan.github.io/trip_planning/

## How it works
- **Static site** on GitHub Pages: `index.html`, `app.css`, `app.js`.
- **Data** lives in [`data/trip.json`](data/trip.json). The app reads it through the GitHub API and writes it back with a fine-grained personal access token that you paste into the app's settings (stored only on that device). Every save is a commit, so the history of this file is the backup. Edits made offline are kept on the device and uploaded later.
- **Map**: MapLibre GL with free [OpenFreeMap](https://openfreemap.org) vector tiles (OpenStreetMap data). Place search uses Nominatim, "discover nearby" uses the Overpass API, travel times use the public OSRM demo server.
- **Exchange rates**: ECB reference rates via the Frankfurter API.
- **Receipts**: paste text copied with iPhone Live Text (free), or — if you add your own Claude API key in settings — scan a photo and get every line item translated to Chinese.

## Token setup
GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
Repository access: *Only select repositories* → `trip_planning`. Permissions → Repository permissions → **Contents: Read and write**.

Note: this repository is public, so `data/trip.json` is readable by anyone.
