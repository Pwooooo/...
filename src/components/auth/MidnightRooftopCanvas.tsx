"use client";

import React, { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  cross: boolean;
  color: string;
}

interface Cloud {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  color: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export default function MidnightRooftopCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 320;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    const horizonY = Math.floor(H * 0.6);

    // Stars
    const stars: Star[] = Array.from({ length: 76 }, () => ({
      x: Math.floor(Math.random() * W),
      y: Math.floor(Math.random() * (horizonY - 18)),
      size: Math.random() > 0.86 ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
      speed: 1.1 + Math.random() * 2.2,
      cross: Math.random() > 0.8,
      color:
        Math.random() > 0.6
          ? "#e0f2fe"
          : Math.random() > 0.42
          ? "#f5d0fe"
          : "#fef9c3",
    }));

    // Soft drifting pixel clouds
    const clouds: Cloud[] = [
      { x: 14, y: 38, w: 56, h: 10, speed: 2.0, color: "rgba(139, 92, 166, 0.28)" },
      { x: 108, y: 54, w: 72, h: 12, speed: 1.5, color: "rgba(96, 125, 179, 0.26)" },
      { x: 214, y: 30, w: 62, h: 10, speed: 1.8, color: "rgba(167, 139, 250, 0.22)" },
      { x: 268, y: 66, w: 54, h: 9, speed: 1.3, color: "rgba(125, 211, 252, 0.2)" },
      { x: 58, y: 78, w: 78, h: 11, speed: 1.0, color: "rgba(196, 181, 253, 0.16)" },
      { x: 172, y: 80, w: 84, h: 10, speed: 0.85, color: "rgba(147, 197, 253, 0.18)" },
    ];

    let shootingStar: ShootingStar | null = null;
    let nextShootTimer = 3.2;

    let mouseX = 0;
    let mouseY = 0;
    const onMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", onMove);

    let rafId = 0;
    let last = performance.now();
    let t = 0;

    const drawCloud = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      const rx = Math.floor(x);
      const ry = Math.floor(y);
      ctx.fillRect(rx + 6, ry, w - 12, h);
      ctx.fillRect(rx, ry + 3, w, h - 3);
      ctx.fillRect(rx + Math.floor(w * 0.2), ry - 3, Math.floor(w * 0.45), 4);
      ctx.fillRect(rx + Math.floor(w * 0.55), ry - 2, Math.floor(w * 0.24), 3);
    };

    const drawCat = (cx: number, cy: number, time: number) => {
      // Gently swaying tail hanging slightly off the dock edge
      const sway = Math.round(Math.sin(time * 2.0) * 1.8);
      ctx.fillStyle = "#09080f";
      ctx.fillRect(cx + 8, cy - 3, 4, 2);
      ctx.fillRect(cx + 11, cy - 5 + Math.floor(sway * 0.4), 3, 2);
      ctx.fillRect(cx + 12 + sway, cy - 8, 2, 4);
      ctx.fillRect(cx + 12 + sway, cy - 10, 2, 2);

      // Seated body
      ctx.fillRect(cx + 1, cy - 10, 8, 10);
      ctx.fillRect(cx, cy - 8, 10, 8);
      ctx.fillRect(cx + 2, cy - 12, 6, 3);

      // Head
      ctx.fillRect(cx, cy - 19, 10, 8);
      ctx.fillRect(cx + 1, cy - 20, 8, 10);

      // Ears (occasional cute twitch)
      const twitch = Math.sin(time * 0.9) > 0.97 ? 1 : 0;
      ctx.fillRect(cx, cy - 23 + twitch, 3, 4);
      ctx.fillRect(cx + 1, cy - 24 + twitch, 1, 2);
      ctx.fillRect(cx + 7, cy - 23, 3, 4);
      ctx.fillRect(cx + 8, cy - 24, 1, 2);

      // Soft blinking white eyes (Entropy mascot vibe)
      const blinking = Math.sin(time * 0.72) > 0.965;
      if (!blinking) {
        ctx.fillStyle = "#f0f9ff";
        ctx.fillRect(cx + 2, cy - 16, 2, 3);
        ctx.fillRect(cx + 6, cy - 16, 2, 3);
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(cx + 2, cy - 16, 1, 1);
        ctx.fillRect(cx + 6, cy - 16, 1, 1);
      } else {
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(cx + 2, cy - 14, 2, 1);
        ctx.fillRect(cx + 6, cy - 14, 2, 1);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      const pxSky = Math.round(mouseX * -2);
      const pySky = Math.round(mouseY * -1);
      const pxDock = Math.round(mouseX * -6);

      // 1. Smooth twilight sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, "#101228");
      skyGrad.addColorStop(0.32, "#1c1a40");
      skyGrad.addColorStop(0.66, "#372b5e");
      skyGrad.addColorStop(0.88, "#5c3f73");
      skyGrad.addColorStop(1, "#7b5387");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, horizonY + 1);

      // 2. Twinkling pixel stars
      for (const s of stars) {
        const a = 0.35 + (Math.sin(t * s.speed + s.phase) * 0.5 + 0.5) * 0.65;
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        const sx = s.x + pxSky;
        const sy = s.y + pySky;
        ctx.fillRect(sx, sy, s.size, s.size);
        if (s.cross && a > 0.72) {
          ctx.fillRect(sx - 1, sy, 1, 1);
          ctx.fillRect(sx + s.size, sy, 1, 1);
          ctx.fillRect(sx, sy - 1, 1, 1);
          ctx.fillRect(sx, sy + s.size, 1, 1);
        }
      }
      ctx.globalAlpha = 1;

      // 3. Occasional shooting star
      nextShootTimer -= dt;
      if (!shootingStar && nextShootTimer <= 0) {
        shootingStar = {
          x: 40 + Math.random() * 190,
          y: 10 + Math.random() * 32,
          vx: 110 + Math.random() * 55,
          vy: 38 + Math.random() * 24,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.35,
        };
        nextShootTimer = 5 + Math.random() * 7;
      }
      if (shootingStar) {
        shootingStar.x += shootingStar.vx * dt;
        shootingStar.y += shootingStar.vy * dt;
        shootingStar.life += dt;
        const fade = Math.max(0, 1 - shootingStar.life / shootingStar.maxLife);
        ctx.fillStyle = "#e0f2fe";
        for (let k = 0; k < 10; k++) {
          ctx.globalAlpha = fade * (1 - k / 10);
          ctx.fillRect(
            Math.floor(shootingStar.x - k * 2.2),
            Math.floor(shootingStar.y - k * 0.8),
            k === 0 ? 2 : 1,
            1
          );
        }
        ctx.globalAlpha = 1;
        if (shootingStar.life >= shootingStar.maxLife) {
          shootingStar = null;
        }
      }

      // 4. Crescent moon with soft pixel halo
      const moonX = 232 + pxSky;
      const moonY = 34 + pySky;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 34);
      moonGlow.addColorStop(0, "rgba(224, 242, 254, 0.32)");
      moonGlow.addColorStop(0.5, "rgba(186, 230, 253, 0.12)");
      moonGlow.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = moonGlow;
      ctx.fillRect(moonX - 36, moonY - 36, 72, 72);

      ctx.fillStyle = "#f0f9ff";
      for (let dy = -9; dy <= 9; dy++) {
        for (let dx = -9; dx <= 9; dx++) {
          if (dx * dx + dy * dy <= 82) {
            const cx = dx - 4;
            const cy = dy + 2;
            if (cx * cx + cy * cy > 62) {
              ctx.fillRect(moonX + dx, moonY + dy, 1, 1);
            }
          }
        }
      }

      // 5. Drifting soft pixel clouds
      for (const c of clouds) {
        c.x += c.speed * dt;
        if (c.x > W + 10) c.x = -c.w - 10;
        drawCloud(c.x + pxSky * 1.3, c.y + pySky, c.w, c.h, c.color);
      }

      // 6. Silky smooth calm water gradient (no chunky steps!)
      const wh = H - horizonY;
      const waterGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      waterGrad.addColorStop(0, "#624878");
      waterGrad.addColorStop(0.16, "#42325f");
      waterGrad.addColorStop(0.42, "#242042");
      waterGrad.addColorStop(0.74, "#151329");
      waterGrad.addColorStop(1, "#0b0b18");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, horizonY, W, wh);

      // Soft ambient moon glow spilled on the water
      const waterMoonGlow = ctx.createRadialGradient(
        moonX,
        horizonY + 8,
        2,
        moonX,
        horizonY + 18,
        70
      );
      waterMoonGlow.addColorStop(0, "rgba(224, 242, 254, 0.24)");
      waterMoonGlow.addColorStop(0.45, "rgba(186, 230, 253, 0.08)");
      waterMoonGlow.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = waterMoonGlow;
      ctx.fillRect(moonX - 80, horizonY, 160, wh);

      // Smooth gently rippling moon reflection lines
      for (let ry = 1; ry < wh - 4; ry += 2) {
        const wave = Math.sin(t * 1.45 + ry * 0.28) * (1.2 + ry * 0.025);
        const rw = Math.max(5, 22 - Math.floor(ry * 0.24) + Math.round(Math.sin(t * 2.1 + ry * 0.5) * 2));
        const alpha = Math.max(0.02, 0.22 - ry * 0.0028);
        ctx.fillStyle = `rgba(232, 246, 255, ${alpha.toFixed(3)})`;
        ctx.fillRect(Math.round(moonX - rw / 2 + wave), horizonY + ry, rw, 1);
      }

      // Soft horizon mist seam
      const mist = ctx.createLinearGradient(0, horizonY - 5, 0, horizonY + 6);
      mist.addColorStop(0, "rgba(216, 180, 254, 0)");
      mist.addColorStop(0.5, "rgba(216, 180, 254, 0.22)");
      mist.addColorStop(1, "rgba(216, 180, 254, 0)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, horizonY - 5, W, 11);

      // 7. Quiet wooden pixel dock extending into the lake
      const dockY = H - 30;
      const dockEndX = 114 + pxDock;

      // Support pilings extending into water + soft reflections
      const pilings = [22 + pxDock, 60 + pxDock, 98 + pxDock];
      for (const p of pilings) {
        ctx.fillStyle = "#120f1c";
        ctx.fillRect(p, dockY + 4, 6, 26);
        // Subtle water shimmer reflection under each piling
        ctx.fillStyle = "rgba(10, 10, 22, 0.4)";
        ctx.fillRect(p + 1, dockY + 26, 4, 8);
      }

      // Dock deck planks
      ctx.fillStyle = "#261d2e";
      ctx.fillRect(0, dockY, dockEndX, 6);
      ctx.fillStyle = "#191321";
      ctx.fillRect(0, dockY + 4, dockEndX, 3);
      // Individual wooden plank highlights
      for (let x = 2 + pxDock % 10; x < dockEndX - 2; x += 10) {
        ctx.fillStyle = "#3b2c42";
        ctx.fillRect(x, dockY, 8, 1);
        ctx.fillStyle = "#140f1b";
        ctx.fillRect(x + 8, dockY, 1, 5);
      }

      // Little warm glowing lantern post on the dock
      const lanX = 46 + pxDock;
      const lanTopY = dockY - 22;
      const lanternPulse = 0.85 + Math.sin(t * 2.6) * 0.15;

      // Warm radial glow around lantern
      const lanGlow = ctx.createRadialGradient(lanX + 1, lanTopY + 3, 1, lanX + 1, lanTopY + 3, 28);
      lanGlow.addColorStop(0, `rgba(253, 230, 138, ${(0.34 * lanternPulse).toFixed(3)})`);
      lanGlow.addColorStop(0.5, `rgba(251, 191, 36, ${(0.1 * lanternPulse).toFixed(3)})`);
      lanGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lanGlow;
      ctx.fillRect(lanX - 28, lanTopY - 26, 58, 58);

      // Soft golden reflection on water below lantern
      for (let ry = 10; ry < 28; ry += 3) {
        const shift = Math.round(Math.sin(t * 1.9 + ry * 0.4) * 1.5);
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.16 * lanternPulse * (1 - ry / 32)).toFixed(3)})`;
        ctx.fillRect(lanX - 5 + shift, dockY + ry, 12, 1);
      }

      // Post & lantern box
      ctx.fillStyle = "#120f1c";
      ctx.fillRect(lanX, lanTopY, 2, 22);
      ctx.fillRect(lanX - 1, lanTopY, 6, 1);
      ctx.fillStyle = "#fde68a";
      ctx.fillRect(lanX + 3, lanTopY + 2, 3, 4);
      ctx.fillStyle = "#fffbeb";
      ctx.fillRect(lanX + 4, lanTopY + 3, 1, 2);

      // Warm edge light on dock planks beneath lantern
      ctx.fillStyle = `rgba(253, 230, 138, ${(0.18 * lanternPulse).toFixed(3)})`;
      ctx.fillRect(lanX - 14, dockY, 32, 1);

      // 8. Entropy Black Cat Mascot sitting peacefully at the end of the dock
      drawCat(90 + pxDock, dockY, t);

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full object-cover"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
