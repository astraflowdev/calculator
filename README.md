# Calculator

A simple calculator in one HTML file with plain JavaScript, a frosted-glass look,
dark and light themes and keyboard support. It does the maths with its own code,
never `eval`, and keeps normal operator order (× and ÷ before + and −).

## Run it

Open `calculator.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# open http://localhost:8000/
```

## Files

- `calculator.html` – the whole app: markup, styles and script.
- `index.html` – sends `/` to `calculator.html`.

No build step and no dependencies: the files are served as they are.
