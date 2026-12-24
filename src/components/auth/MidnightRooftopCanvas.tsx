"use client";

import React, { useEffect, useRef } from "react";

interface Cell {
  phase: number;
  speed: number;
  maxBoost: number;
}

/**
 * Builds a single Entropy mascot cat-head Path2D centered at (0, 0)
 * scaled to `size` px wide, with the two big tilted eyes punched out
 * (use "evenodd" fill rule when rendering).
 */
function buildMascotHeadPath(size: number): Path2D {
  const s = size / 100;
  const p = new Path2D();

  // Outer silhouette: rounded wide head + two large pointed-rounded ears
  p.moveTo(0 * s, -22 * s);
  // Top forehead to right ear inner base
  p.bezierCurveTo(10 * s, -22 * s, 16 * s, -20 * s, 21 * s, -17 * s);
  // Right ear rising to rounded tip
  p.quadraticCurveTo(34 * s, -31 * s, 39 * s, -32 * s);
  p.quadraticCurveTo(44 * s, -32 * s, 42 * s, -23 * s);
  // Right ear outer edge back to cheek
  p.quadraticCurveTo(39 * s, -12 * s, 36 * s, -4 * s);
  // Right cheek sweeping down to chin
  p.bezierCurveTo(43 * s, 10 * s, 34 * s, 28 * s, 0 * s, 28 * s);
  // Chin sweeping up left cheek
  p.bezierCurveTo(-34 * s, 28 * s, -43 * s, 10 * s, -36 * s, -4 * s);
  // Left ear outer edge rising to tip
  p.quadraticCurveTo(-39 * s, -12 * s, -42 * s, -23 * s);
  p.quadraticCurveTo(-44 * s, -32 * s, -39 * s, -32 * s);
  // Left ear tip back down to forehead
  p.quadraticCurveTo(-34 * s, -31 * s, -21 * s, -17 * s);
  p.bezierCurveTo(-16 * s, -20 * s, -10 * s, -22 * s, 0 * s, -22 * s);
  p.closePath();

  // Left big tilted oval eye (negative cutout)
  p.ellipse(-18 * s, 4 * s, 10.5 * s, 12 * s, -0.22, 0, Math.PI * 2);

  // Right big tilted oval eye (negative cutout)
  p.ellipse(18 * s, 4 * s, 10.5 * s, 12 * s, 0.22, 0, Math.PI * 2);

  return p;
}

export default function MidnightRooftopCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const HEAD_SIZE = 44;
    const COL_SPACING = 48;
    const ROW_SPACING = 38;
    const headPath = buildMascotHeadPath(HEAD_SIZE);

    let cols = 0;
    let rows = 0;
    let cells: Cell[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const buildGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / COL_SPACING) + 2;
      rows = Math.ceil(h / ROW_SPACING) + 2;
      cells = Array.from({ length: cols * rows }, () => ({
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.75,
        maxBoost: 0.045 + Math.random() * 0.09,
      }));
    };

    buildGrid();
    window.addEventListener("resize", buildGrid);

    let mouseX = -9999;
    let mouseY = -9999;
    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onLeave = () => {
      mouseX = -9999;
      mouseY = -9999;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);

    let rafId = 0;
    let last = performance.now();
    let t = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.fillStyle = "#060606";
      ctx.fillRect(0, 0, w, h);

      for (let r = 0; r < rows; r++) {
        const cy = r * ROW_SPACING;
        const rowOffset = (r % 2) * (COL_SPACING / 2);
        for (let c = 0; c < cols; c++) {
          const cx = c * COL_SPACING + rowOffset - COL_SPACING / 2;
          const cell = cells[r * cols + c];

          // Gentle breathing pulse from deep black toward soft white
          const wave = Math.sin(t * cell.speed + cell.phase) * 0.5 + 0.5;
          let lum = 10 + wave * wave * (cell.maxBoost * 255);

          // Subtle luminous wake around the cursor
          const dx = cx - mouseX;
          const dy = cy - mouseY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 180) {
            const boost = 1 - dist / 180;
            lum += boost * boost * 38;
          }

          const v = Math.min(255, Math.round(lum));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.fill(headPath, "evenodd");
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", buildGrid);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
