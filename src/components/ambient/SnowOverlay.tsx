"use client";

import React, { useEffect, useRef } from "react";

type FlakeKind = "dot" | "bokeh" | "crystal";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  baseAlpha: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  twinklePhase: number;
  twinkleSpeed: number;
  rot: number;
  rotSpeed: number;
  depth: number; // 0 = far, 1 = mid, 2 = near
  kind: FlakeKind;
}

interface SnowOverlayProps {
  className?: string;
}

/**
 * Pre-renders a crisp 6-pointed crystalline snowflake to an offscreen canvas
 * so drawing dozens of detailed rotating crystals stays locked at 60fps.
 */
function createCrystalSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const cx = size / 2;
  const cy = size / 2;
  const arm = size * 0.4;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft icy outer glow
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, arm * 1.15);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.55)");
  glow.addColorStop(0.45, "rgba(210, 232, 255, 0.16)");
  glow.addColorStop(1, "rgba(210, 232, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, arm * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(248, 252, 255, 0.92)";
  ctx.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main branch
    ctx.lineWidth = Math.max(1, size * 0.036);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -arm);
    ctx.stroke();

    // Upper chevron
    ctx.lineWidth = Math.max(0.8, size * 0.025);
    const b1 = arm * 0.62;
    const len1 = arm * 0.28;
    ctx.beginPath();
    ctx.moveTo(-len1 * 0.72, -b1 - len1 * 0.58);
    ctx.lineTo(0, -b1);
    ctx.lineTo(len1 * 0.72, -b1 - len1 * 0.58);
    ctx.stroke();

    // Lower chevron
    const b2 = arm * 0.36;
    const len2 = arm * 0.2;
    ctx.beginPath();
    ctx.moveTo(-len2 * 0.72, -b2 - len2 * 0.55);
    ctx.lineTo(0, -b2);
    ctx.lineTo(len2 * 0.72, -b2 - len2 * 0.55);
    ctx.stroke();

    ctx.restore();
  }

  // Bright center jewel
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.045, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

/**
 * Pre-renders a soft radial-gradient bokeh snow orb.
 */
function createBokehSprite(size = 32): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  g.addColorStop(0.32, "rgba(232, 243, 255, 0.55)");
  g.addColorStop(0.68, "rgba(200, 224, 255, 0.16)");
  g.addColorStop(1, "rgba(200, 224, 255, 0)");

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export default function SnowOverlay({
  className = "pointer-events-none absolute inset-0 h-full w-full select-none",
}: SnowOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const crystalSprite = createCrystalSprite(48);
    const bokehSprite = createBokehSprite(32);

    let width = canvas.clientWidth || 240;
    let height = canvas.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const createFlake = (randomY: boolean, w: number, h: number): Flake => {
      const roll = Math.random();
      let depth = 0;
      let kind: FlakeKind = "dot";

      if (roll > 0.84) {
        depth = 2;
        kind = "crystal";
      } else if (roll > 0.44) {
        depth = 1;
        kind = "bokeh";
      } else {
        depth = 0;
        kind = "dot";
      }

      const r =
        kind === "crystal"
          ? 5.5 + Math.random() * 4.5
          : kind === "bokeh"
          ? 2.8 + Math.random() * 3.4
          : 0.9 + Math.random() * 1.15;

      const vy =
        depth === 2
          ? 34 + Math.random() * 24
          : depth === 1
          ? 20 + Math.random() * 18
          : 10 + Math.random() * 12;

      const baseAlpha =
        kind === "crystal"
          ? 0.48 + Math.random() * 0.34
          : kind === "bokeh"
          ? 0.24 + Math.random() * 0.32
          : 0.16 + Math.random() * 0.24;

      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : -14 - Math.random() * 28,
        r,
        vy,
        vx: (Math.random() - 0.5) * (depth === 2 ? 14 : 7),
        alpha: baseAlpha,
        baseAlpha,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 6 + depth * 6 + Math.random() * 8,
        swayFreq: 0.45 + Math.random() * 0.8,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 1.2 + Math.random() * 2.2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * (kind === "crystal" ? 0.9 : 0.2),
        depth,
        kind,
      };
    };

    let flakes: Flake[] = [];

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = Math.max(22, Math.min(68, Math.floor((width * height) / 3600)));
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => createFlake(true, width, height));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          flakes.push(createFlake(true, width, height));
        }
      } else if (flakes.length > targetCount) {
        flakes.length = targetCount;
      }
      // Draw far layers first, near crystals last
      flakes.sort((a, b) => a.depth - b.depth);
    };

    syncSize();

    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    window.addEventListener("resize", syncSize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // Subtle cool frost glow at the top edge
      const topGlow = ctx.createLinearGradient(0, 0, 0, Math.min(180, height * 0.28));
      topGlow.addColorStop(0, "rgba(210, 232, 255, 0.075)");
      topGlow.addColorStop(1, "rgba(210, 232, 255, 0)");
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, width, Math.min(180, height * 0.28));

      // Gentle oscillating wind gust wave
      const wind = Math.sin(elapsed * 0.28) * 14 + Math.sin(elapsed * 0.11 + 1.2) * 8;

      const fadeBand = Math.max(60, height * 0.12);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += f.swayFreq * dt;
        f.twinklePhase += f.twinkleSpeed * dt;
        f.rot += f.rotSpeed * dt;

        const windFactor = f.depth === 2 ? 1.0 : f.depth === 1 ? 0.65 : 0.35;
        f.y += f.vy * dt;
        f.x += (f.vx + wind * windFactor + Math.sin(f.phase) * f.swayAmp) * dt;

        if (f.y > height + 16) {
          const respawn = createFlake(false, width, height);
          respawn.depth = f.depth;
          respawn.kind = f.kind;
          flakes[i] = respawn;
          continue;
        }
        if (f.x < -16) f.x = width + 14;
        else if (f.x > width + 16) f.x = -14;

        // Soft bottom fade + twinkle shimmer
        const bottomFade = f.y > height - fadeBand ? Math.max(0, (height - f.y) / fadeBand) : 1;
        const twinkle = 0.8 + Math.sin(f.twinklePhase) * 0.2;
        const alpha = f.baseAlpha * twinkle * bottomFade;

        ctx.globalAlpha = alpha;

        if (f.kind === "crystal") {
          const s = f.r * 2.2;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(crystalSprite, -s / 2, -s / 2, s, s);
          ctx.restore();
        } else if (f.kind === "bokeh") {
          const s = f.r * 2.5;
          ctx.drawImage(bokehSprite, f.x - s / 2, f.y - s / 2, s, s);
        } else {
          ctx.fillStyle = "rgba(235, 244, 255, 1)";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", syncSize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
