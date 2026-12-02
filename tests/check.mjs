// Static checks for accessibility and offline support: node tests/check.mjs
// Contrast is worked out from the CSS variables in calculator.html, against the
// worst backgrounds the frosted card can sit on (page gradient and the blobs).
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
const read = f => readFileSync(new URL(f, root), "utf8");
const html = read("calculator.html");

// ---------- colour helpers ----------
function parseColor(str) {
  str = str.trim();
  let m = str.match(/^#([0-9a-f]{6})$/i);
  if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = str.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(",").map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  throw new Error("Unknown colour " + str);
}
const over = (top, bottom) => {
  const [r, g, b, a] = parseColor(top);
  const [R, G, B] = typeof bottom === "string" ? parseColor(bottom) : bottom;
  return [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)];
};
const lum = rgb => {
  const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const rgb = c => (typeof c === "string" ? parseColor(c).slice(0, 3) : c);

function vars(selector) {
  const block = html.match(new RegExp(selector.replace(".", "\\.") + "\\s*\\{([^}]*)\\}"))[1];
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]));
}
const dark = vars(":root");
const light = { ...dark, ...vars("body.light") };

const BLOBS = [...html.matchAll(/\.blob\.(?:one|two)\s*\{[^}]*background:\s*(#[0-9a-f]{6})/gi)].map(m => m[1]);
const BLOB_OPACITY = Number(html.match(/\.blob\s*\{[^}]*opacity:\s*([\d.]+)/)[1]);
assert.equal(BLOBS.length, 2, "found both blobs");

function backgrounds(theme) {
  const page = [theme.bg1, theme.bg2];
  const withBlobs = page.flatMap(p => BLOBS.map(b => over(`rgba(${parseColor(b).slice(0, 3)},${BLOB_OPACITY})`, p)));
  return [...page.map(rgb), ...withBlobs].map(bg => over(theme.card, bg));
}
const stops = g => [...g.matchAll(/#[0-9a-f]{6}/gi)].map(m => m[0]);

const AA_TEXT = 4.5, AA_UI = 3;

for (const [name, theme] of [["dark", dark], ["light", light]]) {
  test(`${name} theme: text meets WCAG AA contrast`, () => {
    const cards = backgrounds(theme);
    const worst = (fg, bgs) => Math.min(...bgs.map(bg => contrast(rgb(fg), bg)));
    const keys = cards.map(c => over(theme.key, c));
    const fnKeys = cards.map(c => over(theme.fn, c));
    const checks = [
      ["text on card (result)", theme.text, cards, AA_TEXT],
      ["muted on card (title, expression, hint)", theme.muted, cards, AA_TEXT],
      ["error on card", theme.error, cards, AA_TEXT],
      ["text on digit key", theme.text, keys, AA_TEXT],
      ["text on function key", theme.text, fnKeys, AA_TEXT],
      ["white on operator key", "#ffffff", stops(theme.op).map(rgb), AA_TEXT],
      ["white on equals key", "#ffffff", stops(theme.eq).map(rgb), AA_TEXT],
      ["focus ring against card", theme.focus, cards, AA_UI],
    ];
    for (const [label, fg, bgs, min] of checks) {
      const ratio = worst(fg, bgs);
      assert.ok(ratio >= min, `${name}: ${label} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  });
}

test("screen readers are told about results", () => {
  assert.match(html, /id="announcer"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /announce\(speak\(list\)/, "announces the sum on =");
  assert.match(html, /announce\("Error: "/, "announces errors");
  assert.doesNotMatch(html, /class="display"[^>]*aria-live/, "the display itself is not a live region (it would read every keystroke)");
});

test("every button has a name a screen reader can read", () => {
  for (const tag of html.match(/<button[^>]*>.*?<\/button>/g)) {
    const named = /aria-label="[^"]+"/.test(tag) || /^[0-9]$/.test(tag.replace(/<[^>]+>/g, ""));
    assert.ok(named, "no accessible name: " + tag);
  }
});

test("focus rings are visible", () => {
  assert.match(html, /\.key:focus-visible,\s*\.theme-toggle:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--focus\)/);
});

test("animations stop for reduced motion", () => {
  const block = html.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n  \}/)[1];
  assert.match(block, /animation: none !important/);
  assert.match(block, /transition: none !important/);
  assert.match(html, /if \(reduceMotion\.matches\) return;/, "ripple skipped in JS");
});

test("manifest makes it installable", () => {
  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<meta name="theme-color"/);
  const m = JSON.parse(read("manifest.webmanifest"));
  for (const k of ["name", "short_name", "start_url", "scope", "theme_color", "background_color"]) assert.ok(m[k], k);
  assert.equal(m.display, "standalone");
  assert.ok(existsSync(new URL(m.start_url, root)), "start_url exists");
  const pngSize = f => { const b = readFileSync(new URL(f, root)); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
  for (const size of ["192x192", "512x512"]) {
    const icon = m.icons.find(i => i.sizes === size && i.type === "image/png");
    assert.ok(icon, "icon " + size);
    assert.equal(pngSize(icon.src), size, icon.src + " real size");
  }
  assert.ok(m.icons.some(i => i.purpose?.includes("maskable")), "maskable icon");
});

test("service worker precaches every file the app needs", () => {
  assert.match(html, /navigator\.serviceWorker\.register\("sw\.js"\)/);
  const sw = read("sw.js");
  const files = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]/, "]"));
  for (const f of files) assert.ok(existsSync(new URL(f === "./" ? "index.html" : f, root)), "missing " + f);
  const linked = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m => "./" + m[1]);
  for (const f of linked) assert.ok(files.includes(f), `sw.js does not precache ${f}`);
});
