"use client";

import React, { useEffect, useRef } from "react";

interface Cell {
  phase: number;
  speed: number;
  maxAlpha: number;
}

export default function MidnightRooftopCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const HEAD_W = 48;
    const HEAD_H = 39;
    const COL_SPACING = 62;
    const ROW_SPACING = 52;

    let sprite: HTMLImageElement | null = null;
    let cols = 0;
    let rows = 0;
    let cells: Cell[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let disposed = false;

    const buildGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      cols = Math.ceil(w / COL_SPACING) + 2;
      rows = Math.ceil(h / ROW_SPACING) + 2;
      cells = Array.from({ length: cols * rows }, () => ({
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.7,
        maxAlpha: 0.08 + Math.random() * 0.14,
      }));
    };

    buildGrid();
    window.addEventListener("resize", buildGrid);

    const img = new Image();
    img.src = "/entropy-pixel-head.png?v=2";
    img.onload = () => {
      if (disposed) return;
      sprite = img;
    };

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

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#060606";
      ctx.fillRect(0, 0, w, h);

      if (sprite) {
        ctx.imageSmoothingEnabled = false;
        for (let r = 0; r < rows; r++) {
          const cy = r * ROW_SPACING;
          const rowOffset = (r % 2) * (COL_SPACING / 2);
          for (let c = 0; c < cols; c++) {
            const cx = c * COL_SPACING + rowOffset - COL_SPACING / 2;
            const cell = cells[r * cols + c];

            // Gentle shimmering opacity from very faint to softly lit
            const wave = Math.sin(t * cell.speed + cell.phase) * 0.5 + 0.5;
            let alpha = 0.05 + wave * wave * cell.maxAlpha;

            // Subtle wake glow near the cursor
            const dx = cx - mouseX;
            const dy = cy - mouseY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 190) {
              const boost = 1 - dist / 190;
              alpha += boost * boost * 0.3;
            }

            ctx.globalAlpha = Math.min(0.65, alpha);
            ctx.drawImage(
              sprite,
              Math.round(cx - HEAD_W / 2),
              Math.round(cy - HEAD_H / 2),
              HEAD_W,
              HEAD_H
            );
          }
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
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
