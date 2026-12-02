// Key-press tests for the calculator maths: node tests/keys.mjs
// Runs the real <script> from calculator.html against a tiny fake page and presses
// keys by their label, so the tests cover the same path a click takes.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { test } from "node:test";

const html = readFileSync(new URL("../calculator.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Every keypad button: its label (text without tags) and data-* attributes.
const BUTTONS = [...html.matchAll(/<button[^>]*class="key[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map(m => {
  const dataset = {};
  for (const [, k, v] of m[0].matchAll(/data-(\w+)="([^"]*)"/g)) dataset[k] = v;
  return { label: m[1].replace(/<[^>]+>/g, "").trim(), dataset };
});

function fakeElement() {
  const classes = new Set();
  return {
    textContent: "", hidden: false, style: {}, dataset: {},
    classList: {
      add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
      toggle: (c, on = !classes.has(c)) => (on ? classes.add(c) : classes.delete(c), on),
    },
    setAttribute() {}, addEventListener() {}, appendChild() {},
    firstElementChild: { textContent: "" },
  };
}

function calculator() {
  const els = {};
  const byId = id => (els[id] ??= fakeElement());
  const sandbox = {
    document: {
      getElementById: byId,
      querySelector: () => fakeElement(),
      querySelectorAll: () => [],
      addEventListener() {},
      body: fakeElement(),
    },
    window: { matchMedia: () => ({ matches: true }), addEventListener() {} },
    navigator: {},
    location: { protocol: "file:" },
    setTimeout: fn => fn(),
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox);
  const press = (...labels) => {
    for (const label of labels) {
      // Backspace has no on-screen key; the keyboard handler sends this action.
      const btn = label === "⌫" ? { dataset: { action: "backspace" } } : BUTTONS.find(b => b.label === label);
      assert.ok(btn, "no key labelled " + label);
      sandbox.handle({ dataset: btn.dataset });
    }
  };
  return {
    press,
    // type a sum as text, for example "(2+3)*4="
    type: text => press(...[...text].map(ch => ({ "*": "×", "/": "÷", "-": "−" })[ch] ?? ch)),
    get result() { return byId("result").textContent; },
    get expression() { return byId("expression").textContent; },
    get spoken() { return byId("announcer").textContent; },
    get memoryShown() { return !byId("memFlag").hidden; },
  };
}

const calc = sum => { const c = calculator(); c.type(sum); return c.result; };

test("operator order without brackets (unchanged)", () => {
  assert.equal(calc("2+3*4="), "14");
  assert.equal(calc("10-4/2="), "8");
  assert.equal(calc("8/2*4="), "16");
  assert.equal(calc("0.1+0.2="), "0.3");
  assert.equal(calc("5/0="), "Can't divide by 0");
});

test("brackets change the order: (2+3)×4 = 20", () => {
  const c = calculator();
  c.type("(2+3)*4=");
  assert.equal(c.result, "20");
  assert.equal(c.expression, "(2 + 3) × 4 =");
  assert.match(c.spoken, /^open bracket 2 plus 3 close bracket times 4 equals 20$/);
});

test("brackets nest", () => {
  assert.equal(calc("((1+2)*(3+4))/7="), "3");
  assert.equal(calc("2*(3+(4-1)*2)="), "18");
  assert.equal(calc("(((5)))="), "5");
});

test("unbalanced brackets are closed on =", () => {
  const c = calculator();
  c.type("(2+3*(4-1=");
  assert.equal(c.result, "11");
  assert.equal(c.expression, "(2 + 3 × (4 − 1)) =");
  assert.equal(calc("2*(3+4="), "14");
  assert.equal(calc("(6-="), "6", "a dangling operator is dropped");
  assert.equal(calc("3*(="), "3", "an empty bracket is dropped");
});

test("a number next to a bracket multiplies", () => {
  assert.equal(calc("2(3+4)="), "14");
  assert.equal(calc("(3+4)2="), "14");
  assert.equal(calc("(1+1)(2+3)="), "10");
});

test("a close bracket needs an open one and a value", () => {
  assert.equal(calc("2)+3="), "5", "stray ) is ignored");
  assert.equal(calc("(2+)3="), "5", ") after an operator is ignored");
  assert.equal(calc("()2="), "2", "empty () is ignored");
});

test("minus after an open bracket starts a negative number", () => {
  assert.equal(calc("(-3+1)*2="), "-4");
});

test("division by zero inside brackets is caught", () => {
  assert.equal(calc("5/(2-2)="), "Can't divide by 0");
});

test("the display shows the bracket's value once it is closed", () => {
  const c = calculator();
  c.type("(2+3)");
  assert.equal(c.result, "5");
  c.type("*");
  assert.equal(c.result, "5");
  assert.equal(c.expression, "(2 + 3) ×");
});

test("backspace removes brackets and operators one by one", () => {
  const c = calculator();
  c.type("2*(3");
  c.press("⌫");
  assert.equal(c.expression, "2 × (");
  c.press("⌫");
  assert.equal(c.expression, "2 ×");
  c.press("⌫");
  assert.equal(c.result, "2");
  assert.equal(c.expression, "");
  c.type("+4=");
  assert.equal(c.result, "6");
});

test("a result can be carried into brackets", () => {
  const c = calculator();
  c.type("2+3=");
  c.type("*(1+1)=");
  assert.equal(c.result, "10");
  c.type("(4)=");
  assert.equal(c.result, "4", "an open bracket after = starts a new sum");
});

test("M+, M−, MR and MC", () => {
  const c = calculator();
  assert.equal(c.memoryShown, false);
  c.type("5");
  c.press("M+");
  assert.equal(c.memoryShown, true, "M shows while memory holds a value");
  assert.match(c.spoken, /memory 5/i);
  c.type("2");
  assert.equal(c.result, "2", "a digit after M+ starts a new number");
  c.press("M+");                       // memory 7
  c.type("3");
  c.press("M−");                       // memory 4
  c.press("AC");
  assert.equal(c.memoryShown, true, "AC keeps memory");
  c.press("MR");
  assert.equal(c.result, "4");
  c.type("*");
  c.press("MR");
  c.type("=");
  assert.equal(c.result, "16");
  c.press("MC");
  assert.equal(c.memoryShown, false);
  c.press("MR");
  assert.equal(c.result, "0");
});

test("M+ adds the value on the display, including a result", () => {
  const c = calculator();
  c.type("(2+3)*4=");
  c.press("M+");
  c.type("1+");
  c.press("MR");
  c.type("=");
  assert.equal(c.result, "21");
});

test("M shows only while memory is not zero", () => {
  const c = calculator();
  c.type("5");
  c.press("M+");
  c.press("M−");
  assert.equal(c.memoryShown, false);
});

test("MR next to a closed bracket multiplies", () => {
  const c = calculator();
  c.type("3");
  c.press("M+", "AC");
  c.type("(1+1)");
  c.press("MR");
  c.type("=");
  assert.equal(c.result, "6");
});
