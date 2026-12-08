"use client";

import { useEffect, useRef } from "react";
import type { OrbState } from "../lib/demo";
import { blend, rgb, type Appearance } from "../lib/appearance";

const tau = Math.PI * 2;
const pointCount = 2850;

function tone(state: OrbState, color: string) {
  if (state === "error") return blend(color, "#f26157", 0.8);
  if (state === "completed") return blend(color, "#9bd58f", 0.8);
  if (state === "listening" || state === "speaking") return blend(color, "#ffffff", 0.15);
  return color;
}

function noise(index: number) {
  const value = Math.sin(index * 127.1 + 19.3) * 43758.5453;
  return value - Math.floor(value);
}

const particles = Array.from({ length: pointCount }, (_, index) => {
  const inclination = Math.acos(1 - 2 * (index + 0.5) / pointCount);
  const azimuth = index * Math.PI * (3 - Math.sqrt(5));
  return {
    x: Math.sin(inclination) * Math.cos(azimuth),
    y: Math.cos(inclination),
    z: Math.sin(inclination) * Math.sin(azimuth),
    light: noise(index),
  };
});

export function Orb({ state, reduced, appearance }: { state: OrbState; reduced: boolean; appearance: Appearance }) {
  const { orb, glow, speed, density } = appearance;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let width = 0;
    let height = 0;
    const start = performance.now();
    const [red, green, blue] = rgb(tone(state, orb));
    const highlight = rgb(blend(tone(state, orb), "#ffffff", 0.64)).join(",");
    const glowStrength = glow / 100;
    const externalCount = Math.round((reduced ? 48 : 120) * density / 100);
    const internalCount = Math.round((reduced ? 1050 : 1900) * density / 100);
    const canAnimate = () => !reduced && !motion.matches && speed > 0;
    const color = (alpha: number) => `rgba(${red},${green},${blue},${alpha})`;

    function draw(milliseconds: number) {
      if (!ctx || !width || !height) return;
      const t = canAnimate() ? (milliseconds - start) * speed / 100_000 : 0;
      const active = state !== "standby";
      const beat = state === "speaking" ? 5.2 : 2.1;
      const pulse = 1 + Math.sin(t * beat) * (active ? 0.037 : 0.012);
      const cx = width / 2;
      const cy = height / 2;
      const scale = Math.min(width / 2.55, height / 2.45);
      const radius = scale * 0.62 * pulse;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(cx, cy);

      const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 1.27);
      haze.addColorStop(0, color(0.31 * glowStrength));
      haze.addColorStop(0.42, color(0.16 * glowStrength));
      haze.addColorStop(0.7, color(0.04 * glowStrength));
      haze.addColorStop(1, color(0));
      ctx.fillStyle = haze;
      ctx.fillRect(-scale * 1.3, -scale * 1.3, scale * 2.6, scale * 2.6);

      const circle = (r: number, a: number, line = 0.7) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, tau);
        ctx.lineWidth = line;
        ctx.strokeStyle = color(a);
        ctx.stroke();
      };

      circle(scale * 1.03, 0.16);
      circle(scale * 0.94, 0.26);
      circle(scale * 0.91, 0.09);
      circle(scale * 0.81, 0.16);
      circle(scale * 0.69, 0.20);

      ctx.save();
      ctx.rotate(t * 0.046);
      for (let index = 0; index < 120; index++) {
        const angle = index * tau / 120;
        const major = index % 10 === 0;
        const inner = scale * (major ? 0.966 : 0.986);
        const outer = scale * 1.018;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        ctx.strokeStyle = color(major ? 0.56 : 0.22);
        ctx.lineWidth = major ? 1 : 0.6;
        ctx.stroke();
      }
      for (let index = 0; index < 5; index++) {
        ctx.beginPath();
        ctx.arc(0, 0, scale * (index % 2 ? 0.95 : 0.87), index * 1.24 + 0.12, index * 1.24 + 0.6);
        ctx.strokeStyle = color(index % 2 ? 0.49 : 0.66);
        ctx.lineWidth = index % 2 ? 1.1 : 1.7;
        ctx.stroke();
      }
      ctx.restore();

      for (let index = 0; index < externalCount; index++) {
        const angle = noise(index + 7) * tau + t * (index % 2 ? 0.035 : -0.023);
        const dist = scale * (0.72 + noise(index + 500) * 0.49);
        ctx.fillStyle = color(0.09 + noise(index + 900) * 0.59);
        const size = index % 17 === 0 ? 1.7 : 0.85;
        ctx.fillRect(Math.cos(angle) * dist, Math.sin(angle) * dist, size, size);
      }

      const core = ctx.createRadialGradient(-radius * 0.28, -radius * 0.32, 0, 0, 0, radius);
      core.addColorStop(0, color(0.42));
      core.addColorStop(0.54, color(0.18));
      core.addColorStop(0.93, color(0.03));
      core.addColorStop(1, color(0.49));
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.fill();

      const rotation = t * (active ? 0.52 : 0.20) + 0.7;
      const yawCos = Math.cos(rotation);
      const yawSin = Math.sin(rotation);
      const tilt = -0.46;
      const cosTilt = Math.cos(tilt);
      const sinTilt = Math.sin(tilt);
      for (let index = 0; index < internalCount; index++) {
        const point = particles[Math.floor(index * pointCount / internalCount)];
        const x = point.x * yawCos - point.z * yawSin;
        const depth = point.z * yawCos + point.x * yawSin;
        const y = point.y * cosTilt - depth * sinTilt;
        const z = point.y * sinTilt + depth * cosTilt;
        const wave = 1 + 0.037 * Math.sin(point.x * 12 + point.y * 9 + t * 2) * Math.cos(point.z * 9 - t) + (active ? 0.009 * Math.sin(t * beat * 2 + y * 14) : 0);
        const filament = Math.abs(Math.sin(Math.atan2(point.z, point.x) * 11 + point.y * 12));
        const alpha = (z + 1) * 0.23 + point.light * 0.28 + (filament > 0.89 ? 0.17 : 0);
        const dot = (0.58 + point.light * (z > 0 ? 1.06 : 0.54)) * Math.max(0.75, scale / 140);
        ctx.fillStyle = point.light > 0.92 && z > 0 ? `rgba(${highlight},${alpha})` : color(alpha);
        ctx.fillRect(x * radius * wave, y * radius * wave, dot, dot);
      }

      ctx.globalCompositeOperation = "screen";
      for (let orbit = 0; orbit < 3; orbit++) {
        ctx.save();
        ctx.rotate(-0.63 + orbit * 0.64 + t * 0.018);
        ctx.beginPath();
        ctx.ellipse(0, 0, scale * (0.78 + orbit * 0.049), scale * (0.23 + orbit * 0.071), 0, 0, tau);
        ctx.strokeStyle = color(0.34 - orbit * 0.06);
        ctx.lineWidth = 0.75;
        ctx.stroke();
        const angle = orbit * 2.08 + t * (0.49 + orbit * 0.08);
        const x = Math.cos(angle) * scale * (0.78 + orbit * 0.049);
        const y = Math.sin(angle) * scale * (0.23 + orbit * 0.071);
        ctx.shadowBlur = 11 * glowStrength;
        ctx.shadowColor = color(0.95);
        ctx.fillStyle = `rgb(${highlight})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.9, 0, tau);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    function tick(milliseconds: number) {
      if (document.hidden) return;
      draw(milliseconds);
      if (canAnimate()) frame = requestAnimationFrame(tick);
    }

    function restart() {
      cancelAnimationFrame(frame);
      if (!document.hidden) tick(performance.now());
    }

    const observer = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = reduced ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      restart();
    });
    observer.observe(canvas);
    motion.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
      cancelAnimationFrame(frame);
    };
  }, [state, reduced, orb, glow, speed, density]);

  return <canvas ref={ref} className="orb-canvas" aria-hidden="true" />;
}
