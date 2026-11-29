# Calculator

A simple calculator in one HTML file with plain JavaScript (no eval), a frosted-glass
look, dark and light themes and keyboard support. It can be installed as an app and
works offline.

## Run it

Serve the folder over http (the service worker does not run from `file://`):

```sh
python3 -m http.server 8000
# open http://localhost:8000/calculator.html
```

## Files

- `calculator.html` – the whole app.
- `index.html` – sends `/` to `calculator.html`.
- `manifest.webmanifest`, `icons/` – what makes it installable.
- `sw.js` – service worker. It caches every file on first visit, then serves from the
  cache and refreshes it in the background, so a new version shows on the next visit.
  Bump `VERSION` and update `FILES` when you add or rename a file.
- `tools/make-icons.mjs` – redraws the PNG icons (`node tools/make-icons.mjs`).

## Accessibility

- Results and errors are read out through a hidden `role="status"` region; single
  keystrokes are not, to keep it quiet.
- Every key has a spoken name (for example "Divide"); the pending operator has
  `aria-pressed`.
- Keys and the theme button get a 3px focus ring (`--focus`) when reached by keyboard.
- Text colours meet WCAG AA (4.5:1) in both themes, checked against the darkest and
  lightest spots the frosted card can sit on.
- With "reduce motion" switched on, the floating blobs, ripples and transitions stop.

## Checks

```sh
node tests/check.mjs
```

Covers colour contrast for both themes (read from the CSS variables), live region,
button names, focus rings, reduced motion, the manifest and the service worker file
list. Lighthouse scores were measured by hand (accessibility 100; PWA 100 on
Lighthouse 11, the last version with a PWA category).
