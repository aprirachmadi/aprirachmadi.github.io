# aprirachmadi.github.io

Personal portfolio of **Apri Rachmadi** — AI Engineer & Data Scientist.

A single-page portfolio built as a **plain static site** (no framework, no build step):
hand-written HTML, CSS, and vanilla JavaScript. It showcases an about/skills
overview, a filterable single-column projects list with inline expandable details
(accordion), a work-experience and awards timeline, and a contact section, in a
dark, scroll-driven theme (see [Design style](#design-style)).

## Design style

**Signal Edition (working name).** A dark, scroll-driven design where colour
arrives as light, not paint.

- **Base:** near-black (`#07070b`) with layered surfaces; aqua (`#8fe3d6`) and
  violet (`#b7a6ff`) appear as glow, hairlines and gradient number fills.
- **Fields:** a Signal streak field behind the hero and a Tokens field at the
  sign-off in the contact section.
- **Type:** Space Grotesk for display and body; DM Mono for small labels.
- **Motion:** text scramble, scroll-fill text, stacking project cards and a
  velocity-driven marquee, with Lenis smooth scroll. Reduced motion
  (`prefers-reduced-motion`, or `?motion=reduce`) gives still frames and static
  layouts; `?motion=nolenis` turns off smooth scroll only.

What it is not:

- **No paper.** No off-white backgrounds.
- **No black/white/orange.** The old palette is gone.
- **No stickers or neon fills.** No neon-filled headlines either.
- **No loaders.** No percentage counters or progress bars; the tokens opening
  is the only intro.

## Tech stack

- **HTML / CSS / vanilla JS** — zero dependencies, no bundler.
- **Lenis 1.1.13** (smooth scroll, from unpkg; the site works without it).
- **Google Fonts** (Space Grotesk + DM Mono) loaded via CDN.
- **Formspree** for the contact form (`site.js` posts to Formspree).
- Hosted on **GitHub Pages** (served straight from the repo root).

## Project structure

```
index.html          # markup for every section
site.css            # current styles + responsive breakpoints
site-legacy.css     # styles for the case-study pages
site.js             # project data, filtering, accordion details, contact form
js/                 # canvas fields, tokens opening, scroll motion
tools/              # og-card.html, source for assets/og-image.png
assets/             # site icon, CV, project images (assets/project/)
public/             # legacy favicon / images kept from the previous app
.nojekyll           # tells GitHub Pages to serve files as-is (skip Jekyll)
```

To add or edit a project, update the `PROJECTS` array near the top of
`site.js` — each entry controls the card, the filter category, the
`featured` flag, and the expandable detail (overview, methods, outcomes,
links, image).

After editing `PROJECTS`, run `node tests/static-projects-sync.cjs --write` to
refresh the static project cards in `index.html` (what crawlers, link previews,
and no-JS readers see); without `--write` it only checks they are in sync.

## Run locally

Because it's a static site, you only need any local HTTP server. Any port
works — pick one and open that same port in your browser:

```bash
# Python 3 (built in on most systems) — 8765 is used as an example
python -m http.server 8765

# or Node.js
npx serve -l 8765
```

Then open <http://localhost:8765> in your browser. If you use a different
port (e.g. `8123`), open `http://localhost:8123` instead — the number is just
the door you chose.

> Opening `index.html` directly via `file://` mostly works, but using a local
> server avoids path/CORS quirks and matches how GitHub Pages serves the site.
> If you see old content after editing, hard-refresh (`Ctrl+F5` / `Ctrl+Shift+R`)
> — the browser caches each port separately.

### Test it on your phone

With the server running, find your computer's LAN IP (`ipconfig` on Windows,
`ifconfig` / `ip addr` on macOS/Linux) and, from a phone on the **same Wi-Fi**,
visit `http://<your-computer-ip>:8765` (allow the port through your firewall if
prompted). Use whatever port you started the server on.

## Deploy (GitHub Pages)

This repo is a GitHub **user site**, so the `main` branch is published
automatically. To ship changes:

```bash
git add -A
git commit -m "Update portfolio"
git push origin main
```

GitHub Pages rebuilds within ~1 minute. Make sure **Settings → Pages** is set to
**Deploy from a branch → `main` / `/ (root)`**. The live site is then available
at <https://aprirachmadi.github.io/>.
