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

interface Building {
  x: number;
  w: number;
  h: number;
  windows: { rx: number; ry: number; phase: number; color: string }[];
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

    // Crisp pixel-art internal resolution (scaled smoothly with pixelated rendering)
    const W = 320;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    const horizonY = Math.floor(H * 0.63);

    // Stars
    const stars: Star[] = Array.from({ length: 68 }, () => ({
      x: Math.floor(Math.random() * W),
      y: Math.floor(Math.random() * (horizonY - 22)),
      size: Math.random() > 0.85 ? 2 : 1,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.4,
      cross: Math.random() > 0.82,
      color:
        Math.random() > 0.65
          ? "#e0f2fe"
          : Math.random() > 0.45
          ? "#f5d0fe"
          : "#fef9c3",
    }));

    // Soft drifting pixel clouds
    const clouds: Cloud[] = [
      { x: 18, y: 42, w: 54, h: 10, speed: 2.2, color: "rgba(139, 92, 166, 0.28)" },
      { x: 112, y: 58, w: 68, h: 12, speed: 1.6, color: "rgba(96, 125, 179, 0.26)" },
      { x: 220, y: 34, w: 60, h: 10, speed: 2.0, color: "rgba(167, 139, 250, 0.22)" },
      { x: 270, y: 68, w: 52, h: 9, speed: 1.4, color: "rgba(125, 211, 252, 0.2)" },
      { x: 64, y: 80, w: 74, h: 11, speed: 1.1, color: "rgba(196, 181, 253, 0.16)" },
      { x: 175, y: 84, w: 80, h: 10, speed: 0.9, color: "rgba(147, 197, 253, 0.18)" },
    ];

    // Distant city skyline
    const buildings: Building[] = [];
    let bx = 0;
    while (bx < W + 16) {
      const bw = 9 + Math.floor(Math.random() * 14);
      const bh = 12 + Math.floor(Math.random() * 34);
      const windows: Building["windows"] = [];
      for (let wy = 4; wy < bh - 4; wy += 5) {
        for (let wx = 2; wx < bw - 3; wx += 4) {
          if (Math.random() > 0.56) {
            windows.push({
              rx: wx,
              ry: wy,
              phase: Math.random() * Math.PI * 2,
              color:
                Math.random() > 0.55
                  ? "#fde68a"
                  : Math.random() > 0.45
                  ? "#bae6fd"
                  : "#f5d0fe",
            });
          }
        }
      }
      buildings.push({ x: bx, w: bw, h: bh, windows });
      bx += bw + (Math.random() > 0.72 ? 2 : 0);
    }

    let shootingStar: ShootingStar | null = null;
    let nextShootTimer = 3.5;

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
      // Gently swaying tail
      const sway = Math.round(Math.sin(time * 2.1) * 2);
      ctx.fillStyle = "#08070d";
      ctx.fillRect(cx + 8, cy - 3, 4, 2);
      ctx.fillRect(cx + 11, cy - 5 + Math.floor(sway * 0.4), 3, 2);
      ctx.fillRect(cx + 13 + sway, cy - 8, 2, 4);
      ctx.fillRect(cx + 13 + sway, cy - 10, 2, 2);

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
        // Tiny icy-blue eye highlight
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
      const pxCity = Math.round(mouseX * -4);
      const pxRoof = Math.round(mouseX * -7);

      // 1. Twilight sky bands (stepped pixel-art feel)
      const bands = [
        "#121329",
        "#191938",
        "#211e45",
        "#2b2452",
        "#372b5e",
        "#483469",
        "#5d3e73",
        "#6f4e80",
      ];
      const bandH = Math.ceil(horizonY / bands.length);
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bandH, W, bandH + 1);
      });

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
          y: 10 + Math.random() * 35,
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
      const moonX = 236 + pxSky;
      const moonY = 34 + pySky;
      ctx.fillStyle = "rgba(224, 242, 254, 0.08)";
      ctx.fillRect(moonX - 18, moonY - 14, 36, 28);
      ctx.fillRect(moonX - 14, moonY - 18, 28, 36);
      ctx.fillStyle = "rgba(224, 242, 254, 0.14)";
      ctx.fillRect(moonX - 13, moonY - 11, 26, 22);
      ctx.fillRect(moonX - 11, moonY - 13, 22, 26);

      ctx.fillStyle = "#f0f9ff";
      for (let dy = -9; dy <= 9; dy++) {
        for (let dx = -9; dx <= 9; dx++) {
          if (dx * dx + dy * dy <= 82) {
            // Carve crescent shadow
            const cx = dx - 4;
            const cy = dy + 2;
            if (cx * cx + cy * cy > 62) {
              ctx.fillRect(moonX + dx, moonY + dy, 1, 1);
            }
          }
        }
      }

      // 5. Drifting pixel clouds
      for (const c of clouds) {
        c.x += c.speed * dt;
        if (c.x > W + 10) c.x = -c.w - 10;
        drawCloud(c.x + pxSky * 1.3, c.y + pySky, c.w, c.h, c.color);
      }

      // 6. Distant city skyline
      for (const b of buildings) {
        const x = b.x + pxCity;
        const y = horizonY - b.h;
        ctx.fillStyle = "#17142b";
        ctx.fillRect(x, y, b.w, b.h);
        for (const win of b.windows) {
          const on = Math.sin(t * 0.45 + win.phase) > -0.6;
          if (on) {
            ctx.fillStyle = win.color;
            ctx.globalAlpha = 0.55 + (Math.sin(t * 1.3 + win.phase) * 0.5 + 0.5) * 0.35;
            ctx.fillRect(x + win.rx, y + win.ry, 2, 2);
          }
        }
        ctx.globalAlpha = 1;
      }

      // 7. Calm water reflection with gentle horizontal ripple
      const waterBands = ["#2a2346", "#221d3b", "#1c1831", "#161327", "#110f20", "#0c0b16"];
      const wh = H - horizonY;
      const wBandH = Math.ceil(wh / waterBands.length);
      waterBands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, horizonY + i * wBandH, W, wBandH + 1);
      });

      // Shimmering moon reflection column
      for (let ry = 2; ry < wh - 10; ry += 3) {
        const shift = Math.round(Math.sin(t * 1.8 + ry * 0.35) * 3);
        const rw = Math.max(4, 18 - Math.floor(ry * 0.2));
        ctx.fillStyle = "rgba(224, 242, 254, 0.16)";
        ctx.fillRect(moonX - Math.floor(rw / 2) + shift, horizonY + ry, rw, 1);
      }

      // Subtle reflected city window glints
      for (const b of buildings) {
        const x = b.x + pxCity;
        for (const win of b.windows) {
          if (win.ry % 10 !== 4) continue;
          const ry = Math.floor(win.ry * 0.7) + 3;
          if (horizonY + ry >= H - 2) continue;
          const ripple = Math.round(Math.sin(t * 2.1 + win.phase + ry * 0.4) * 1.5);
          ctx.fillStyle = win.color;
          ctx.globalAlpha = 0.22;
          ctx.fillRect(x + win.rx + ripple, horizonY + ry, 3, 1);
        }
      }
      ctx.globalAlpha = 1;

      // Horizon highlight line
      ctx.fillStyle = "rgba(216, 180, 254, 0.24)";
      ctx.fillRect(0, horizonY, W, 1);

      // 8. Foreground quiet rooftop silhouette + Entropy black cat mascot
      const roofY = H - 22;
      ctx.fillStyle = "#08070d";
      ctx.fillRect(0, roofY, 128 + pxRoof, 24);
      ctx.fillRect(108 + pxRoof, roofY + 6, 36, 18);
      // Small rooftop railing / antenna
      ctx.fillStyle = "#141122";
      ctx.fillRect(0, roofY - 1, 128 + pxRoof, 1);
      ctx.fillStyle = "#08070d";
      ctx.fillRect(18 + pxRoof, roofY - 18, 2, 18);
      ctx.fillRect(14 + pxRoof, roofY - 14, 10, 1);
      // Blinking antenna light
      ctx.fillStyle = Math.sin(t * 2.2) > 0 ? "#f87171" : "#7f1d1d";
      ctx.fillRect(18 + pxRoof, roofY - 19, 2, 2);

      // Entropy Black Cat Mascot watching the city
      drawCat(78 + pxRoof, roofY, t);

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
