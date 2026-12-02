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

## Brackets and memory

- `(` and `)` (keys or keyboard) group a sum: `(2 + 3) × 4 = 20`. Brackets nest, a
  number or bracket right next to a bracket multiplies (`2(3 + 4)`), and brackets
  still open are closed when you press `=`.
- `M+` and `M−` add the number on the display to memory or take it away, `MR` puts
  it back on the display and `MC` clears it. A small M shows while memory is not 0.
  `AC` keeps the memory.
- The maths is a small recursive-descent parser over the typed tokens, not `eval`.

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
node --test tests/*.mjs
```

`tests/keys.mjs` runs the page's script in Node with a tiny fake page and presses keys
by label: operator order, brackets, memory keys and backspace. `tests/check.mjs`
covers colour contrast for both themes (read from the CSS variables), live region,
button names, focus rings, reduced motion, the manifest and the service worker file
list. Lighthouse scores were measured by hand (accessibility 100; PWA 100 on
Lighthouse 11, the last version with a PWA category).
