"use strict";

// Regression test: Claude, Gemini and third-party models must all resolve to the
// same Codex slider theme and color pipeline.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const slider = require(path.join(__dirname, "..", "lib", "client.js"));

let failed = 0;
function check(label, fn) {
  try {
    fn();
    console.log(`ok   ${label}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${label} — ${error.message}`);
  }
}

const base = "Claude Sonnet 4.5";
const singleContext = {
  selectedModel: { label: base },
  effortIndex: new Map(),
};
const effortOptions = new Map([
  ["low", { label: `${base} (Low)` }],
  ["medium", { label: `${base} (Medium)` }],
  ["high", { label: `${base} (High)` }],
]);
const multiContext = {
  selectedModel: { label: `${base} (High)` },
  effortIndex: new Map([[base, effortOptions]]),
};

function assertSharedProfile(profile) {
  assert.equal(profile.isClaude, false);
  assert.equal(profile.theme, "codex");
}

check("single-level Claude profile uses shared theme", () => {
  assertSharedProfile(slider.resolveModelEffortProfile(singleContext, null, new Map()));
});
check("multi-level Claude profile uses shared theme", () => {
  assertSharedProfile(slider.resolveModelEffortProfile(multiContext, null, new Map()));
});
check("legacy Claude flag cannot change fill color", () => {
  assert.equal(
    slider.fillColorFor(0.5, 0, 0.5, true),
    slider.fillColorFor(0.5, 0, 0.5, false),
  );
});
check("legacy Claude flag cannot change fill background", () => {
  assert.equal(
    slider.fillBackgroundFor(0.5, 0, 0.5, true),
    slider.fillBackgroundFor(0.5, 0, 0.5, false),
  );
});
check("legacy Claude flag cannot change label color", () => {
  assert.equal(
    slider.valueColorFor("High", 2, 3, true, false, true),
    slider.valueColorFor("High", 2, 3, true, false, false),
  );
});
check("renderer always writes the shared data-theme", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "client.js"), "utf8");
  assert.match(source, /var theme = "codex";/);
  assert.doesNotMatch(source, /var theme = snap\.theme/);
});

console.log(failed ? `\n${failed} shared-theme check(s) failed` : "\nall shared-theme checks passed");
process.exit(failed ? 1 : 0);
