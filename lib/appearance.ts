export type ThemeColors = { primary: string; secondary: string; background: string; orb: string };
export type Appearance = ThemeColors & {
  glow: number;
  speed: number;
  density: number;
  transparency: number;
  fontSize: number;
  sound: boolean;
};

export const themes = [
  { name: "Stark Gold", primary: "#f0b75c", secondary: "#ffce82", background: "#0b0b0d", orb: "#f4a031" },
  { name: "Arc Reactor Blue", primary: "#68caff", secondary: "#9ae9ff", background: "#091320", orb: "#479cff" },
  { name: "Crimson Red", primary: "#ff7c88", secondary: "#ffac82", background: "#170c11", orb: "#ff4b62" },
  { name: "Emerald Green", primary: "#6cdda9", secondary: "#adf6c9", background: "#091611", orb: "#39dd9a" },
  { name: "Amethyst Purple", primary: "#c2a1ff", secondary: "#ebbbfd", background: "#130e22", orb: "#a372ff" },
  { name: "Ghost White", primary: "#53677e", secondary: "#8498af", background: "#ecf1f5", orb: "#e9f5ff" },
] satisfies (ThemeColors & { name: string })[];

export const colorFields: { key: keyof ThemeColors; label: string }[] = [
  { key: "primary", label: "Primary color" },
  { key: "secondary", label: "Secondary color" },
  { key: "background", label: "Background color" },
  { key: "orb", label: "Orb color" },
];

export const appearanceRanges = [
  { key: "glow", label: "Glow intensity", min: 0, max: 150, defaultValue: 100 },
  { key: "speed", label: "Animation speed", min: 0, max: 200, defaultValue: 100 },
  { key: "density", label: "Particle density", min: 0, max: 150, defaultValue: 100 },
  { key: "transparency", label: "Dashboard transparency", min: 0, max: 70, defaultValue: 0 },
  { key: "fontSize", label: "Font size", min: 90, max: 125, defaultValue: 100 },
] as const;

const { primary, secondary, background, orb } = themes[0];
export const defaultAppearance: Appearance = {
  primary, secondary, background, orb,
  glow: 100, speed: 100, density: 100, transparency: 0, fontSize: 100, sound: false,
};

export function parseAppearance(value: unknown): Appearance | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const result = { ...defaultAppearance };
  for (const { key } of colorFields) {
    const color = raw[key];
    if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) result[key] = color.toLowerCase();
  }
  for (const { key, min, max, defaultValue } of appearanceRanges) {
    const number = raw[key];
    result[key] = typeof number === "number" && Number.isFinite(number)
      ? Math.min(max, Math.max(min, Math.round(number))) : defaultValue;
  }
  result.sound = raw.sound === true;
  return result;
}

export function activeTheme(value: ThemeColors) {
  return themes.find((theme) => colorFields.every(({ key }) => theme[key] === value[key]))?.name ?? "Custom";
}

type RGB = [number, number, number];
const white = "#ffffff";
const black = "#000000";

export function rgb(hex: string): RGB {
  return [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16)) as RGB;
}

export function blend(first: string, second: string, amount: number) {
  const next = rgb(second);
  return "#" + rgb(first).map((channel, index) => Math.round(channel * (1 - amount) + next[index] * amount).toString(16).padStart(2, "0")).join("");
}

function luminance(value: string) {
  const [red, green, blue] = rgb(value).map((channel) => {
    const amount = channel / 255;
    return amount <= 0.04045 ? amount / 12.92 : ((amount + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: string, second: string) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function ink(background: string) {
  return contrastRatio(white, background) > contrastRatio(black, background) ? white : black;
}

function accessible(color: string, background: string) {
  const target = ink(background);
  if (contrastRatio(color, background) >= 4.5) return color;
  for (let fraction = 0.05; fraction < 1; fraction += 0.05) {
    const candidate = blend(color, target, fraction);
    if (contrastRatio(candidate, background) >= 4.5) return candidate;
  }
  return target;
}

function alpha(color: string, opacity: number) {
  return `rgba(${rgb(color).join(", ")}, ${opacity})`;
}

export function appearanceTokens(value: Appearance): Record<string, string> {
  const { primary, secondary, background, orb, glow, speed, transparency, fontSize } = value;
  const deskInk = ink(background);
  const light = deskInk === black;
  const panel = blend(background, deskInk, light ? 0.024 : 0.030);
  const raised = blend(background, deskInk, light ? 0.045 : 0.056);
  const surface = blend(background, deskInk, light ? 0.066 : 0.068);
  const nav = blend(background, deskInk, 0.021);
  const tint = (color: string, amount: number) => blend(panel, color, amount);
  const heroBase = light ? blend("#10141d", primary, 0.12) : blend(background, deskInk, 0.03);
  const onHero = ink(heroBase);
  const heroHot = blend(heroBase, orb, 0.10);
  const darkerOrb = blend(orb, black, 0.48);
  const waveTone = accessible(blend(orb, secondary, 0.25), heroHot);
  const heroInk = accessible(blend(heroBase, onHero, 0.90), heroHot);
  const heroFade = light ? 1 - transparency / 1000 : 1 - transparency / 100;
  const micStart = blend(primary, secondary, 0.72);
  const micEnd = blend(primary, background, 0.08);
  const onMic = ink(blend(micStart, micEnd, 0.45));
  // Extreme custom pairs can cross from light to dark over a gradient.
  const micReadable = contrastRatio(micStart, onMic) >= 4.5 && contrastRatio(micEnd, onMic) >= 4.5;
  return {
    "color-scheme": light ? "light" : "dark",
    "--background": background,
    "--primary": primary,
    "--secondary": secondary,
    "--on-primary": ink(primary),
    "--sidebar": nav,
    "--panel": panel,
    "--panel-raised": raised,
    "--control-surface": surface,
    "--line": blend(background, deskInk, light ? 0.16 : 0.11),
    "--soft-line": blend(background, deskInk, 0.09),
    "--text": accessible(blend(background, deskInk, 0.92), surface),
    "--muted": accessible(blend(background, deskInk, 0.65), surface),
    "--dim": accessible(blend(background, deskInk, 0.53), surface),
    "--gold": accessible(primary, surface),
    "--accent-bright": accessible(secondary, surface),
    "--accent-tint": tint(primary, 0.09),
    "--accent-active": tint(primary, 0.14),
    "--amber-line": tint(primary, 0.25),
    "--accent-hover": blend(primary, deskInk, 0.12),
    "--button-hover-ink": ink(blend(primary, deskInk, 0.12)),
    "--dashboard-panel": alpha(panel, 1 - transparency / 100),
    "--workspace-haze": alpha(orb, transparency / 700),
    "--hero-hot": alpha(heroHot, heroFade),
    "--hero-mid": alpha(blend(heroBase, darkerOrb, 0.09), heroFade),
    "--hero-edge": alpha(heroBase, heroFade),
    "--hero-base": alpha(heroBase, light ? 1 : Math.max(0.3, heroFade)),
    "--hero-ink": heroInk,
    "--hero-muted": accessible(blend(heroBase, onHero, 0.67), heroHot),
    "--hero-accent": waveTone,
    "--hero-accent-active": accessible(blend(waveTone, white, 0.18), heroHot),
    "--hero-control": blend(heroBase, onHero, 0.07),
    "--hero-line": blend(heroBase, onHero, 0.18),
    "--hero-grid": alpha(orb, 0.065),
    "--hero-corner": alpha(orb, 0.46),
    "--error-text": accessible("#f58275", surface),
    "--success-text": accessible("#76c59b", surface),
    "--mic-start": micReadable ? micStart : primary,
    "--mic-end": micReadable ? micEnd : primary,
    "--on-mic": micReadable ? onMic : ink(primary),
    "--mic-glow": alpha(orb, 0.24 * glow / 100),
    "--halo": alpha(orb, 0.09 * glow / 100),
    "--wave-glow": `${5 * glow / 100}px`,
    "--wave-period": `${speed === 0 ? 0 : 620 * 100 / speed}ms`,
    "--font-scale": String(fontSize / 100),
  };
}
