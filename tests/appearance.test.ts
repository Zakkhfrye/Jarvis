import assert from "node:assert/strict";
import { test } from "node:test";
import { activeTheme, appearanceTokens, contrastRatio, defaultAppearance, parseAppearance, themes } from "../lib/appearance.ts";

test("appearance preferences validate colors, clamp control ranges, and bound payload shape", () => {
  assert.equal(parseAppearance(null), null);
  const value = parseAppearance({
    primary: "#ABCDEF", background: "url(https://example.org)", orb: "#f0b", speed: -5,
    density: 200, fontSize: 120.25, transparency: Infinity, glow: 0, sound: "yes", unexpected: "private",
  });
  assert.deepEqual(value, { ...defaultAppearance, primary: "#abcdef", speed: 0, density: 150, fontSize: 120, glow: 0 });
  assert.equal(activeTheme(value!), "Custom");
  assert.equal(activeTheme(defaultAppearance), "Stark Gold");
});

test("the six themes and extreme custom colors retain readable text and buttons", () => {
  assert.equal(themes.length, 6);
  for (const value of [
    ...themes.map((theme) => ({ ...defaultAppearance, ...theme })),
    { ...defaultAppearance, primary: "#161616", secondary: "#ffffff", background: "#767676", orb: "#000000" },
    { ...defaultAppearance, primary: "#ffffff", secondary: "#000000", background: "#ffffff" },
  ]) {
    const tokens = appearanceTokens(value);
    assert.ok(contrastRatio(tokens["--primary"], tokens["--on-primary"]) >= 4.5);
    assert.ok(contrastRatio(tokens["--control-surface"], tokens["--text"]) >= 4.5);
    assert.ok(contrastRatio(tokens["--control-surface"], tokens["--gold"]) >= 4.5);
    assert.ok(contrastRatio(tokens["--mic-start"], tokens["--on-mic"]) >= 4.5);
    assert.ok(contrastRatio(tokens["--mic-end"], tokens["--on-mic"]) >= 4.5);
  }
});

test("appearance controls produce paused motion, scaled text, and graduated transparency", () => {
  const custom = appearanceTokens({ ...defaultAppearance, speed: 0, glow: 0, transparency: 60, fontSize: 120 });
  assert.equal(custom["--wave-period"], "0ms");
  assert.equal(custom["--wave-glow"], "0px");
  assert.equal(custom["--font-scale"], "1.2");
  assert.match(custom["--dashboard-panel"], /, 0\.4\)$/);
});
