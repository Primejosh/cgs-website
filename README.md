# Century Global Synergy website

Website for Century Global Synergy Pvt Ltd Nigeria (affordable housing, Kaduna).

The site is plain HTML and CSS, deployed on Netlify. Every push to `main` redeploys it.

## How it's built

- `design/` holds the page designs exported from the design canvas (`*.dc.html`), plus `blobs.json`, which maps each design image to a file in `assets/`.
- `pages.json` lists which design file becomes which URL.
- `scripts/build.mjs` turns the designs into finished pages in `dist/` (Netlify runs it on every deploy).
- `static/` is copied as-is (thank-you page, 404 page).

To preview locally:

```sh
node scripts/build.mjs
npx serve dist
```

## Making changes

- Text or layout: update the matching file in `design/` (or re-export it from the canvas) and push.
- New page: add the design file to `design/` and a line to `pages.json`.
- New image: put it in `assets/` and point to it as `/assets/<name>`.

## Contact form

The enquiry form on `/contact/` uses Netlify Forms. Submissions appear in the Netlify dashboard under **Forms** and can be emailed to `info@cgsnigeria.com` from **Forms > Form notifications**.

## Domain and search

- `siteUrl` in `pages.json` (https://cgs.com.ng) is the main address. Every page gets a canonical link, `og:url` and an absolute `og:image` built from it, and the build writes `sitemap.xml` and `robots.txt`.
- Pages with `"index": false` (the editorial set and `/home-original/`) are marked noindex and left out of the sitemap until a design is picked.
- The Netlify address keeps working; canonical links tell search engines to use cgs.com.ng.

## Two design directions

- `/` is the current design (Home refined).
- `/editorial/` is the editorial direction (files `design/*Editorial.dc.html`, `"variant": "editorial"` in `pages.json`).

When one is picked, point its pages at the root URLs in `pages.json` and remove the other.

## Mobile

`static/css/mobile.css` and `static/js/mobile.js` add the phone menu and small-screen layout fixes on top of the designs.

## Not live yet

- The Projects page is hidden until there are projects to show.
- `/home-original/` keeps the first home design for comparison; delete it from `pages.json` when no longer needed.
