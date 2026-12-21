# ULANI website

Static site: `index.html` plus the `assets/` folder. No build step.

## Hosting (GitHub Pages)
- `index.html` must sit at the repository root, next to `assets/`.
- If you upload by hand, check the file is still called exactly `index.html`
  (a re-download can become `index (1).html`, and the live site will not change).
- After an update, allow up to about 10 minutes, then check in a private window.

## What is placeholder / to confirm
- Date and venue: shown as "to be announced" in When & Where.
- "Partner with us" links to Instagram for now; swap in an email or form later.
- Font: EB Garamond (free, OFL). Swap to Garamond Premier Pro via Adobe Fonts if wanted.
- Artist posters: replace `assets/img/artist-1.webp` to `artist-6.webp` (1080 x 1350) as artists unlock.

## Where things are
- Colours: top of `assets/css/style.css` (main palette + muse palette for Edition 001).
- Copy: all in `index.html`.
- Interactions: `assets/js/main.js` (hero reveal, muse panel, line-up carousel). GSAP is bundled locally.

## Domain
Served by GitHub Pages at www.ulanifest.com (see `CNAME`; keep that file).
