"use client";

import { Check, Palette, Volume2 } from "lucide-react";
import { activeTheme, appearanceRanges, colorFields, defaultAppearance, themes } from "../lib/appearance";
import { useAppearance } from "./appearance-provider";
import { Orb } from "./orb";

export function AppearanceSettings({ reduced }: { reduced: boolean }) {
  const { value, status, choose, playSound } = useAppearance();
  const selected = activeTheme(value);
  const syncMessage = {
    local: "Saved on this device",
    syncing: "Syncing appearance…",
    synced: "Appearance sync is active",
    unavailable: "Saved on this device · cloud sync unavailable",
  }[status];

  return <section className="panel-body appearance-settings" aria-labelledby="appearance-heading">
    <div className="appearance-heading">
      <h3 id="appearance-heading"><Palette size={18} /> Appearance and Theme</h3>
      <p role="status">{syncMessage}</p>
    </div>
    <div className="appearance-top">
    <fieldset>
      <legend>Theme presets</legend>
      <div className="theme-presets">
        {themes.map(({ name, primary, secondary, background, orb }) => <button
          className="theme-preset" type="button" key={name} aria-pressed={selected === name}
          onClick={() => choose((current) => ({ ...current, primary, secondary, background, orb }))}
        >
          <span className="theme-swatch" aria-hidden="true" style={{ background: `radial-gradient(circle at 32% 50%, ${orb}, transparent 28%), linear-gradient(140deg, ${background}, ${primary} 70%, ${secondary})` }} />
          <span>{name}</span>
          {selected === name && <Check size={14} aria-hidden="true" />}
        </button>)}
      </div>
    </fieldset>
    <figure className="appearance-preview hero" aria-label="Live orb preview">
      <Orb appearance={value} state="standby" reduced={reduced} />
      <figcaption>Orb preview</figcaption>
    </figure>
    </div>
    <fieldset>
      <legend>Colors <span>· {selected}</span></legend>
      <div className="theme-colors">
        {colorFields.map(({ key, label }) => <label className="theme-color" key={key}>
          <span>{label}<small aria-hidden="true">{value[key].toUpperCase()}</small></span>
          <input type="color" aria-label={label} value={value[key]} onInput={(event) => {
            const color = event.currentTarget.value;
            choose((current) => ({ ...current, [key]: color }));
          }} onChange={(event) => {
            const color = event.currentTarget.value;
            choose((current) => ({ ...current, [key]: color }));
          }} />
        </label>)}
      </div>
    </fieldset>
    <fieldset>
      <legend>Display and motion</legend>
      <div className="theme-sliders">
        {appearanceRanges.map(({ key, label, min, max }) => <label key={key}>
          <span>{label}<output aria-hidden="true">{value[key]}%</output></span>
          <input type="range" min={min} max={max} step={1} aria-label={label} aria-valuetext={`${value[key]} percent`} value={value[key]} onChange={(event) => {
            const amount = event.currentTarget.valueAsNumber;
            choose((current) => ({ ...current, [key]: amount }));
          }} />
        </label>)}
      </div>
      <p className="theme-note">Performance mode and your device’s Reduce Motion setting take priority.</p>
    </fieldset>
    <div className="theme-actions">
      <label className="setting-check"><input type="checkbox" checked={value.sound} onChange={(event) => {
        const sound = event.currentTarget.checked;
        choose((current) => ({ ...current, sound }));
      }} /> Interface sound effects</label>
      <button className="secondary-button" type="button" data-silent onClick={playSound}><Volume2 size={15} /> Preview sound</button>
      <button className="secondary-button theme-reset" type="button" onClick={() => choose(defaultAppearance)}>Reset appearance</button>
    </div>
  </section>;
}
